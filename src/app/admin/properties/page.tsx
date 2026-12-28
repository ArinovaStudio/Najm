"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  Eye,
  LoaderCircle,
  Pencil,
  PhoneCall,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { TYPES, formatCurrency, getPriceOnCallLabel, isPriceOnCall } from "@/data/properties";
import { useAdmin, type AdminProperty } from "@/lib/admin-store";
import { PageHeader, Panel } from "@/components/admin/AdminShell";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";

type WorkflowStatus = NonNullable<AdminProperty["workflow"]>;
type StatusFilter = "ALL" | WorkflowStatus;
type EditableStatus = "LIVE" | "DRAFT" | "PAUSED";
type SortOption = "default" | "price-asc" | "price-desc" | "views-desc" | "title-asc";

type CountryRow = {
  id: string;
  name: string;
  countryCode: string;
  currencyCode: string;
};

type LocationRow = {
  id: string;
  name: string;
  countryId: string | null;
  city: { id: string; name: string } | null;
  country: { id: string; name: string } | null;
};

const PRICE_PRESETS = [
  { label: "Any price", value: "" },
  { label: "Get price on call (0)", value: "0-0" },
  { label: "Under 1M", value: "1-999999" },
  { label: "1M – 3M", value: "1000000-3000000" },
  { label: "3M – 5M", value: "3000000-5000000" },
  { label: "5M – 10M", value: "5000000-10000000" },
  { label: "10M – 25M", value: "10000000-25000000" },
  { label: "25M+", value: "25000000-" },
] as const;

function getWorkflowStatus(property: AdminProperty): WorkflowStatus {
  return property.workflow ?? (property.published ? "LIVE" : "DRAFT");
}

function getPropertyCountryName(property: AdminProperty, countryMap: Map<string, CountryRow>) {
  if (property.country) return property.country;
  if (property.countryId) return countryMap.get(property.countryId)?.name ?? "";
  return "";
}

const STATUS_BADGE: Record<string, { label: string; className: string }> = {
  LIVE: { label: "Published", className: "bg-emerald-600 text-white" },
  DRAFT: { label: "Draft", className: "bg-amber-100 text-amber-900" },
  PAUSED: { label: "Paused", className: "bg-slate-200 text-slate-800" },
  PENDING_REVIEW: { label: "In review", className: "bg-blue-100 text-blue-900" },
  REJECTED: { label: "Rejected", className: "bg-red-100 text-red-900" },
  EXPIRED: { label: "Expired", className: "bg-muted text-muted-foreground" },
  SOLD_OR_RENTED: { label: "Sold / rented", className: "bg-ink text-ink-foreground" },
  ARCHIVED: { label: "Archived", className: "bg-muted text-muted-foreground" },
};

const ALL_STATUS_OPTIONS: Array<{ value: StatusFilter; label: string }> = [
  { value: "ALL", label: "All statuses" },
  { value: "LIVE", label: "Published" },
  { value: "DRAFT", label: "Draft" },
  { value: "PAUSED", label: "Paused" },
  { value: "PENDING_REVIEW", label: "In review" },
  { value: "SOLD_OR_RENTED", label: "Sold / rented" },
  { value: "REJECTED", label: "Rejected" },
  { value: "EXPIRED", label: "Expired" },
  { value: "ARCHIVED", label: "Archived" },
];

function PropertiesAdmin() {
  const { properties, replaceProperties, saveProperty, deleteProperty, can } = useAdmin();
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [countryFilter, setCountryFilter] = useState("");
  const [city, setCity] = useState("");
  const [type, setType] = useState("");
  const [readiness, setReadiness] = useState<"" | "Ready" | "Off-plan">("");
  const [transaction, setTransaction] = useState<"" | "Sale" | "Rent">("");
  const [pricePreset, setPricePreset] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [sortBy, setSortBy] = useState<SortOption>("default");

  const [countries, setCountries] = useState<CountryRow[]>([]);
  const [locations, setLocations] = useState<LocationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<AdminProperty | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/listings", { credentials: "include" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load listings.");
        return response.json();
      })
      .then((listings) => {
        if (!cancelled && Array.isArray(listings)) replaceProperties(listings);
      })
      .catch(() => toast.error("Could not load saved listings."))
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [replaceProperties]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch("/api/admin/countries", { cache: "no-store" }).then((r) => (r.ok ? r.json() : [])),
      fetch("/api/admin/locations", { cache: "no-store" }).then((r) => (r.ok ? r.json() : [])),
    ])
      .then(([countryRows, locationRows]) => {
        if (cancelled) return;
        if (Array.isArray(countryRows)) setCountries(countryRows as CountryRow[]);
        if (Array.isArray(locationRows)) setLocations(locationRows as LocationRow[]);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const countryMap = useMemo(() => {
    const map = new Map<string, CountryRow>();
    for (const c of countries) map.set(c.id, c);
    return map;
  }, [countries]);

  // Combine saved countries and any country names present on loaded properties
  const countryOptions = useMemo(() => {
    const names = new Set<string>();
    for (const c of countries) names.add(c.name);
    for (const p of properties) {
      const name = getPropertyCountryName(p, countryMap);
      if (name) names.add(name);
    }
    return [...names].sort((a, b) => a.localeCompare(b));
  }, [countries, properties, countryMap]);

  const selectedCountryCurrency = useMemo(() => {
    if (!countryFilter) return "";
    return (
      countries.find((c) => c.name.toLowerCase() === countryFilter.toLowerCase())?.currencyCode ??
      ""
    );
  }, [countries, countryFilter]);

  // Scope city/location options to selected country when set
  const cityOptions = useMemo(() => {
    const names = new Set<string>();
    for (const loc of locations) {
      if (countryFilter && loc.country?.name?.toLowerCase() !== countryFilter.toLowerCase()) {
        continue;
      }
      if (loc.city?.name) names.add(loc.city.name);
      else if (loc.name) names.add(loc.name);
    }
    for (const p of properties) {
      const pCountry = getPropertyCountryName(p, countryMap);
      if (countryFilter && pCountry.toLowerCase() !== countryFilter.toLowerCase()) continue;
      if (p.city) names.add(p.city);
    }
    return [...names].sort((a, b) => a.localeCompare(b));
  }, [locations, properties, countryFilter, countryMap]);

  // Include default TYPES plus any custom types present on loaded listings
  const typeOptions = useMemo(() => {
    const set = new Set<string>(TYPES);
    for (const p of properties) {
      if (p.type) set.add(p.type);
    }
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [properties]);

  const counts = useMemo(() => {
    let live = 0;
    let draft = 0;
    let paused = 0;
    for (const p of properties) {
      const s = getWorkflowStatus(p);
      if (s === "LIVE") live++;
      else if (s === "DRAFT") draft++;
      else if (s === "PAUSED") paused++;
    }
    return { all: properties.length, live, draft, paused };
  }, [properties]);

  const list = useMemo(() => {
    const search = q.trim().toLowerCase();
    const minVal = minPrice.trim() !== "" ? Number(minPrice) : null;
    const maxVal = maxPrice.trim() !== "" ? Number(maxPrice) : null;

    const filtered = properties.filter((p) => {
      const workflow = getWorkflowStatus(p);
      if (statusFilter !== "ALL" && workflow !== statusFilter) return false;

      const pCountry = getPropertyCountryName(p, countryMap);
      if (countryFilter && pCountry.toLowerCase() !== countryFilter.toLowerCase()) return false;

      if (city && p.city.toLowerCase() !== city.toLowerCase()) return false;
      if (type && p.type.toLowerCase() !== type.toLowerCase()) return false;
      if (readiness && p.status !== readiness) return false;

      const dealState = p.details?.state ?? "Sale";
      if (transaction && dealState !== transaction) return false;

      if (minVal !== null && Number.isFinite(minVal) && p.price < minVal) return false;
      if (maxVal !== null && Number.isFinite(maxVal) && p.price > maxVal) return false;

      if (search) {
        const haystack =
          `${p.title} ${p.district} ${p.city} ${pCountry} ${p.type} ${p.currencyCode ?? ""}`.toLowerCase();
        if (!haystack.includes(search)) return false;
      }

      return true;
    });

    if (sortBy === "price-asc") return [...filtered].sort((a, b) => a.price - b.price);
    if (sortBy === "price-desc") return [...filtered].sort((a, b) => b.price - a.price);
    if (sortBy === "views-desc") return [...filtered].sort((a, b) => b.views - a.views);
    if (sortBy === "title-asc") return [...filtered].sort((a, b) => a.title.localeCompare(b.title));
    return filtered;
  }, [
    properties,
    statusFilter,
    countryFilter,
    countryMap,
    city,
    type,
    readiness,
    transaction,
    minPrice,
    maxPrice,
    q,
    sortBy,
  ]);

  const activeFilters = useMemo(() => {
    const chips: Array<{ key: string; label: string; clear: () => void }> = [];
    if (q.trim()) chips.push({ key: "q", label: `Search: "${q.trim()}"`, clear: () => setQ("") });
    if (statusFilter !== "ALL") {
      const label = ALL_STATUS_OPTIONS.find((o) => o.value === statusFilter)?.label ?? statusFilter;
      chips.push({ key: "status", label: `Status: ${label}`, clear: () => setStatusFilter("ALL") });
    }
    if (countryFilter) {
      chips.push({
        key: "country",
        label: `Country: ${countryFilter}`,
        clear: () => {
          setCountryFilter("");
          setCity("");
        },
      });
    }
    if (city) chips.push({ key: "city", label: `City: ${city}`, clear: () => setCity("") });
    if (type) chips.push({ key: "type", label: `Type: ${type}`, clear: () => setType("") });
    if (readiness)
      chips.push({ key: "readiness", label: readiness, clear: () => setReadiness("") });
    if (transaction)
      chips.push({
        key: "transaction",
        label: `For ${transaction}`,
        clear: () => setTransaction(""),
      });
    if (minPrice.trim() !== "" || maxPrice.trim() !== "") {
      const unit = selectedCountryCurrency ? ` ${selectedCountryCurrency}` : "";
      const minLabel = minPrice.trim() !== "" ? Number(minPrice).toLocaleString("en") : "0";
      const maxLabel = maxPrice.trim() !== "" ? Number(maxPrice).toLocaleString("en") : "Any";
      chips.push({
        key: "price",
        label: `Price: ${minLabel} – ${maxLabel}${unit}`,
        clear: () => {
          setPricePreset("");
          setMinPrice("");
          setMaxPrice("");
        },
      });
    }
    if (sortBy !== "default") {
      chips.push({ key: "sort", label: `Sorted`, clear: () => setSortBy("default") });
    }
    return chips;
  }, [
    q,
    statusFilter,
    countryFilter,
    city,
    type,
    readiness,
    transaction,
    minPrice,
    maxPrice,
    selectedCountryCurrency,
    sortBy,
  ]);

  function clearAllFilters() {
    setQ("");
    setStatusFilter("ALL");
    setCountryFilter("");
    setCity("");
    setType("");
    setReadiness("");
    setTransaction("");
    setPricePreset("");
    setMinPrice("");
    setMaxPrice("");
    setSortBy("default");
  }

  function handlePresetChange(value: string) {
    setPricePreset(value);
    if (!value) {
      setMinPrice("");
      setMaxPrice("");
      return;
    }
    const [minPart = "", maxPart = ""] = value.split("-");
    setMinPrice(minPart);
    setMaxPrice(maxPart);
  }

  async function updateListingStatus(p: AdminProperty, nextStatus: EditableStatus) {
    setUpdatingId(p.id);
    try {
      const response = await fetch(`/api/admin/listings/${encodeURIComponent(p.id)}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Update failed.");
      saveProperty(result);
      toast.success(
        nextStatus === "LIVE"
          ? "Listing published"
          : nextStatus === "PAUSED"
            ? "Listing paused"
            : "Listing moved to draft",
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Update failed.");
    } finally {
      setUpdatingId(null);
    }
  }

  const tabs: Array<{ value: StatusFilter; label: string; count: number }> = [
    { value: "ALL", label: "All", count: counts.all },
    { value: "LIVE", label: "Published", count: counts.live },
    { value: "DRAFT", label: "Draft", count: counts.draft },
    { value: "PAUSED", label: "Paused", count: counts.paused },
  ];

  const emptyMessage =
    properties.length === 0
      ? "No properties have been added yet."
      : "No properties match your active filters.";

  return (
    <div>
      <PageHeader
        title="Properties"
        sub={`${counts.all} listings · ${counts.live} published · ${counts.draft} draft · ${counts.paused} paused`}
        action={
          can.edit && (
            <Link
              href="/admin/properties/new"
              className="flex items-center gap-2 rounded-full bg-primary px-5 py-3 text-primary-foreground hover:bg-ink"
            >
              <Plus className="h-4 w-4" />
              Add property
            </Link>
          )
        }
      />

      {/* Status quick tabs */}
      <div
        role="tablist"
        aria-label="Filter listings by status"
        className="mb-4 flex flex-wrap items-center gap-2"
      >
        {tabs.map((tab) => {
          const active = statusFilter === tab.value;
          return (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setStatusFilter(tab.value)}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition ${
                active
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "bg-background text-muted-foreground hover:bg-cream hover:text-foreground"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-xs tabular-nums ${
                  active ? "bg-white/20 text-primary-foreground" : "bg-cream text-foreground"
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Full Filter Panel */}
      <Panel className="mb-5 space-y-4 !p-4 md:!p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-medium text-foreground">
            <SlidersHorizontal className="h-4 w-4 text-primary" />
            <span>Filters</span>
            {activeFilters.length > 0 && (
              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
                {activeFilters.length} active
              </span>
            )}
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs text-muted-foreground">
              Showing <strong className="text-foreground">{list.length}</strong> of{" "}
              {properties.length} properties
            </span>
            {activeFilters.length > 0 && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="inline-flex items-center gap-1.5 rounded-full bg-cream px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted"
              >
                <RotateCcw className="h-3 w-3" />
                Reset all
              </button>
            )}
          </div>
        </div>

        {/* Row 1: Search, Country, City, Type, Status */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <label className="text-xs font-medium text-muted-foreground sm:col-span-2 lg:col-span-1">
            Search
            <div className="relative mt-1">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Title, district, city…"
                className="field !h-10 !bg-cream pl-9 text-sm font-normal text-foreground"
              />
            </div>
          </label>

          <label className="text-xs font-medium text-muted-foreground">
            Country
            <select
              value={countryFilter}
              onChange={(e) => {
                setCountryFilter(e.target.value);
                setCity("");
              }}
              className="field mt-1 !h-10 !bg-cream text-sm font-normal text-foreground"
            >
              <option value="">All countries</option>
              {countryOptions.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>

          <label className="text-xs font-medium text-muted-foreground">
            City / Location
            <select
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="field mt-1 !h-10 !bg-cream text-sm font-normal text-foreground"
            >
              <option value="">{countryFilter ? `All in ${countryFilter}` : "All cities"}</option>
              {cityOptions.map((locName) => (
                <option key={locName} value={locName}>
                  {locName}
                </option>
              ))}
            </select>
          </label>

          <label className="text-xs font-medium text-muted-foreground">
            Property Type
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="field mt-1 !h-10 !bg-cream text-sm font-normal text-foreground"
            >
              <option value="">All types</option>
              {typeOptions.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>

          <label className="text-xs font-medium text-muted-foreground">
            Listing Status
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              className="field mt-1 !h-10 !bg-cream text-sm font-normal text-foreground"
            >
              {ALL_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Row 2: Price Preset, Min Price, Max Price, Readiness, Transaction, Sort */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <label className="text-xs font-medium text-muted-foreground">
            Price Range{selectedCountryCurrency ? ` (${selectedCountryCurrency})` : ""}
            <select
              value={pricePreset}
              onChange={(e) => handlePresetChange(e.target.value)}
              className="field mt-1 !h-10 !bg-cream text-sm font-normal text-foreground"
            >
              {PRICE_PRESETS.map((preset) => (
                <option key={preset.label} value={preset.value}>
                  {preset.label}
                </option>
              ))}
            </select>
          </label>

          <label className="text-xs font-medium text-muted-foreground">
            Min Price{selectedCountryCurrency ? ` (${selectedCountryCurrency})` : ""}
            <input
              type="number"
              min={0}
              inputMode="numeric"
              value={minPrice}
              onChange={(e) => {
                setPricePreset("");
                setMinPrice(e.target.value);
              }}
              placeholder="0"
              className="field mt-1 !h-10 !bg-cream text-sm font-normal text-foreground"
            />
          </label>

          <label className="text-xs font-medium text-muted-foreground">
            Max Price{selectedCountryCurrency ? ` (${selectedCountryCurrency})` : ""}
            <input
              type="number"
              min={0}
              inputMode="numeric"
              value={maxPrice}
              onChange={(e) => {
                setPricePreset("");
                setMaxPrice(e.target.value);
              }}
              placeholder="No limit"
              className="field mt-1 !h-10 !bg-cream text-sm font-normal text-foreground"
            />
          </label>

          <label className="text-xs font-medium text-muted-foreground">
            Readiness
            <select
              value={readiness}
              onChange={(e) => setReadiness(e.target.value as "" | "Ready" | "Off-plan")}
              className="field mt-1 !h-10 !bg-cream text-sm font-normal text-foreground"
            >
              <option value="">All</option>
              <option value="Ready">Ready</option>
              <option value="Off-plan">Off-plan</option>
            </select>
          </label>

          <label className="text-xs font-medium text-muted-foreground">
            Sale / Rent
            <select
              value={transaction}
              onChange={(e) => setTransaction(e.target.value as "" | "Sale" | "Rent")}
              className="field mt-1 !h-10 !bg-cream text-sm font-normal text-foreground"
            >
              <option value="">All</option>
              <option value="Sale">For Sale</option>
              <option value="Rent">For Rent</option>
            </select>
          </label>

          <label className="text-xs font-medium text-muted-foreground">
            Sort By
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="field mt-1 !h-10 !bg-cream text-sm font-normal text-foreground"
            >
              <option value="default">Recently updated</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="views-desc">Most viewed</option>
              <option value="title-asc">Title: A to Z</option>
            </select>
          </label>
        </div>

        {/* Active filter chips */}
        {activeFilters.length > 0 && (
          <div className="flex flex-wrap gap-2 border-t border-border/60 pt-3">
            {activeFilters.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={chip.clear}
                className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary transition hover:bg-primary/20"
              >
                <span>{chip.label}</span>
                <X className="h-3 w-3" />
              </button>
            ))}
          </div>
        )}
      </Panel>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {!loading &&
          list.map((p) => {
            const workflow = getWorkflowStatus(p);
            const badge = STATUS_BADGE[workflow] ?? {
              label: workflow,
              className: "bg-muted text-muted-foreground",
            };
            const isLive = workflow === "LIVE";
            const selectValue: EditableStatus =
              workflow === "LIVE" || workflow === "PAUSED" ? workflow : "DRAFT";
            const countryName = getPropertyCountryName(p, countryMap);

            return (
              <Panel key={p.id} className="!p-3">
                <div className="relative aspect-[4/3] overflow-hidden rounded-[1.25rem]">
                  <img
                    src={p.images[0]}
                    alt={p.title}
                    className={`h-full w-full object-cover ${isLive ? "" : "opacity-60 grayscale-[40%]"}`}
                  />
                  {p.featured && (
                    <span className="absolute left-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-background text-primary">
                      <Star className="h-4 w-4 fill-current" />
                    </span>
                  )}
                  <span
                    className={`absolute right-3 top-3 rounded-full px-2.5 py-1 text-xs font-medium shadow-sm ${badge.className}`}
                  >
                    {badge.label}
                  </span>
                </div>
                <div className="p-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    {isPriceOnCall(p) ? (
                      <p className="inline-flex items-center gap-1.5 text-base font-medium text-primary">
                        <PhoneCall className="h-4 w-4 shrink-0" />
                        {getPriceOnCallLabel(p)}
                      </p>
                    ) : (
                      <p className="text-xl font-medium">
                        {formatCurrency(p.price, p.currencyCode)}
                      </p>
                    )}
                    {p.details?.state && (
                      <span className="rounded-full bg-cream px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                        {p.details.state}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 truncate font-medium">{p.title}</p>
                  <p className="truncate text-sm text-muted-foreground">
                    {[p.district, p.city, countryName].filter(Boolean).join(", ")} · {p.type} ·{" "}
                    {p.status}
                  </p>
                  <div className="mt-4 flex items-center gap-2">
                    <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
                      <Eye className="h-4 w-4" />
                      {p.views.toLocaleString("en")}
                    </span>
                    <select
                      aria-label={`Change status for ${p.title}`}
                      value={selectValue}
                      disabled={!can.edit || updatingId === p.id}
                      onChange={(e) =>
                        void updateListingStatus(p, e.target.value as EditableStatus)
                      }
                      className="ml-auto h-9 rounded-full border border-border bg-cream px-3 text-xs font-medium outline-none transition hover:border-primary/40 disabled:opacity-60"
                    >
                      <option value="LIVE">Published</option>
                      <option value="DRAFT">Draft</option>
                      <option value="PAUSED">Paused</option>
                    </select>
                    {can.edit && (
                      <Link
                        href={`/admin/properties/${p.id}`}
                        aria-label="Edit"
                        className="rounded-full bg-cream p-2.5 hover:bg-primary hover:text-primary-foreground"
                      >
                        <Pencil className="h-4 w-4" />
                      </Link>
                    )}
                    {can.delete && (
                      <button
                        aria-label="Delete"
                        onClick={() => setPendingDelete(p)}
                        className="rounded-full bg-cream p-2.5 text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              </Panel>
            );
          })}
      </div>
      {loading ? (
        <Panel className="!p-10">
          <div
            className="flex items-center justify-center gap-3 text-muted-foreground"
            role="status"
            aria-live="polite"
          >
            <LoaderCircle className="h-5 w-5 animate-spin text-primary" />
            <span>Loading properties…</span>
          </div>
        </Panel>
      ) : list.length === 0 ? (
        <Panel className="flex flex-wrap items-center justify-between gap-3">
          <span>{emptyMessage}</span>
          {activeFilters.length > 0 && (
            <button
              type="button"
              onClick={clearAllFilters}
              className="rounded-full bg-cream px-4 py-2 text-sm font-medium hover:bg-muted"
            >
              Reset filters
            </button>
          )}
        </Panel>
      ) : null}

      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => (!open ? setPendingDelete(null) : undefined)}
        title="Delete property?"
        description={
          pendingDelete
            ? `Are you sure you want to permanently delete "${pendingDelete.title}"? This action cannot be undone.`
            : ""
        }
        confirmLabel="Delete property"
        loading={deleting}
        onConfirm={async () => {
          if (!pendingDelete) return;
          setDeleting(true);
          try {
            const response = await fetch(
              `/api/admin/listings/${encodeURIComponent(pendingDelete.id)}`,
              { method: "DELETE", credentials: "include" },
            );
            if (!response.ok) throw new Error("Could not delete property.");
            deleteProperty(pendingDelete.id);
            toast.success("Property deleted");
            setPendingDelete(null);
          } catch (error) {
            toast.error(error instanceof Error ? error.message : "Could not delete property.");
          } finally {
            setDeleting(false);
          }
        }}
      />
    </div>
  );
}

export default PropertiesAdmin;
