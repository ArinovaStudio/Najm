"use client";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowDownWideNarrow, ArrowUpNarrowWide, SlidersHorizontal, X } from "lucide-react";
import { BUDGETS } from "@/data/properties";
import type { HomeSearchOptions } from "@/lib/home-search-options";
import { CATEGORY_GROUPS } from "@/lib/home-search-options";
import type { Property } from "@/data/properties";
import { PropertyCard } from "@/components/site/PropertyCard";
import { MobilePropertyCard } from "@/components/site/MobilePropertyCard";
import { useReveal } from "@/components/site/motion";
import {
  AreaRangeFilter,
  OptionSelectDropdown,
  OptionSegment,
  PropertyTypeFilter,
} from "@/components/site/PropertyFilterControls";
import { PAGE_SIZE, normalizeQuery, toListingApiParams } from "@/lib/listing-search-params";

// type Search = { city?: string; type?: string; budget?: string; beds?: string; status?: string; sort?: string };
// type Search = { city?: string; type?: string; budget?: string; beds?: string; status?: string; sort?: string; transaction?: string; furnishing?: string; areaOp?: string; area?: string };
type Search = {
  country?: string;
  city?: string;
  type?: string;
  refinement?: string;
  budget?: string;
  beds?: string;
  baths?: string;
  status?: string;
  sort?: string;
  transaction?: string;
  furnishing?: string;
  category?: string;
  areaMin?: string;
  areaMax?: string;
  dir?: string;
};
type ListingPage = { items: Property[]; total: number; hasMore: boolean; types: string[] };
// const PAGE_SIZE = 15;

function PropertiesPage({ initial }: { initial?: { query: string; data: ListingPage } }) {
  const searchParams = useSearchParams();
  // const router = useRouter();
  // const search: Search = Object.fromEntries(["city", "type", "budget", "beds", "status", "sort"].map((key) => [key, searchParams.get(key) || undefined]));
  // const search: Search = Object.fromEntries(["city", "type", "budget", "beds", "status", "sort", "transaction", "furnishing", "areaOp", "area"].map((key) => [key, searchParams.get(key) || undefined]));
  const search: Search = Object.fromEntries(
    [
      "country",
      "city",
      "type",
      "refinement",
      "budget",
      "beds",
      "baths",
      "status",
      "sort",
      "transaction",
      "furnishing",
      "category",
      "areaMin",
      "areaMax",
      "dir",
    ].map((key) => [key, searchParams.get(key) || undefined]),
  );
  const queryKey = searchParams.toString();
  // const [items, setItems] = useState<Property[]>([]);
  const [items, setItems] = useState<Property[]>(initial?.data.items ?? []);
  // const [total, setTotal] = useState(0);
  const [total, setTotal] = useState(initial?.data.total ?? 0);
  const [homeOptions, setHomeOptions] = useState<HomeSearchOptions | null>(null);
  // const [types, setTypes] = useState<string[]>([]);
  // const [hasMore, setHasMore] = useState(false);
  const [hasMore, setHasMore] = useState(initial?.data.hasMore ?? false);
  // const [loading, setLoading] = useState(true);
  const [loading, setLoading] = useState(!initial);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [filterSheetHeight, setFilterSheetHeight] = useState(72);
  const beginSheetResize = (startY: number, input: "pointer" | "touch") => {
    const startHeight = filterSheetHeight;
    const move = (clientY: number) => {
      if (!window.innerHeight) return;
      const deltaPercent = ((startY - clientY) / window.innerHeight) * 100;
      setFilterSheetHeight(Math.max(40, Math.min(86, Math.round(startHeight + deltaPercent))));
    };
    const onPointerMove = (event: PointerEvent) => move(event.clientY);
    const onTouchMove = (event: TouchEvent) => {
      const touch = event.touches[0];
      if (!touch) return;
      event.preventDefault();
      move(touch.clientY);
    };
    const stop = () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", stop);
      window.removeEventListener("touchcancel", stop);
    };
    if (input === "pointer") {
      window.addEventListener("pointermove", onPointerMove, { passive: true });
      window.addEventListener("pointerup", stop, { once: true });
      window.addEventListener("pointercancel", stop, { once: true });
    } else {
      window.addEventListener("touchmove", onTouchMove, { passive: false });
      window.addEventListener("touchend", stop, { once: true });
      window.addEventListener("touchcancel", stop, { once: true });
    }
  };
  const [recommended, setRecommended] = useState<Property[]>([]);
  const sentinel = useRef<HTMLDivElement>(null);
  const pageRef = useRef(1);
  const requestRef = useRef(0);
  const lastFetchedKey = useRef<string | null>(initial ? initial.query : null);

  const set = (k: keyof Search, v: string | undefined) => {
    const params = new URLSearchParams(searchParams.toString());
    if (search[k] === v || !v) params.delete(k);
    else params.set(k, v);
    // router.replace(`/properties${params.size ? `?${params}` : ""}`, { scroll: false });
    window.history.replaceState(null, "", `/properties${params.size ? `?${params}` : ""}`);
  };

  // Set several URL params at once; an array value becomes repeated params (?city=A&city=B).
  const update = (changes: Record<string, string | string[] | undefined>) => {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(changes)) {
      params.delete(key);
      for (const item of Array.isArray(value) ? value : value ? [value] : [])
        params.append(key, item);
    }
    // router.replace(`/properties${params.size ? `?${params}` : ""}`, { scroll: false });
    window.history.replaceState(null, "", `/properties${params.size ? `?${params}` : ""}`);
  };

  const fetchPage = useCallback(
    async (page: number, append: boolean, requestId: number) => {
      // const params = new URLSearchParams(queryKey);
      // params.set("paginated", "1");
      // params.set("page", String(page));
      // params.set("pageSize", String(PAGE_SIZE));
      // if (search.budget) {
      //   const [min, max] = search.budget.split("-").map(Number);
      //   if (min && min > 0) params.set("minPrice", String(min));
      //   if (max && max < 999999999) params.set("maxPrice", String(max));
      //   params.delete("budget");
      // }
      // if (search.beds) {
      //   if (search.beds === "0") params.set("studio", "1");
      //   else params.set("minBeds", search.beds);
      //   params.delete("beds");
      // }
      // if (search.baths) {
      //   params.set("minBaths", search.baths);
      //   params.delete("baths");
      // }
      // // if (search.status) { params.set("readiness", search.status === "Off-plan" ? "off-plan" : "ready"); params.delete("status"); }
      // if (search.status) { params.set("readiness", search.status.toLowerCase() === "off-plan" ? "off-plan" : "ready"); params.delete("status"); }
      // if (search.sort) {
      //   params.set("sort", search.sort === "low" ? "price-low" : search.sort === "high" ? "price-high" : search.sort === "area" ? "size-large" : search.sort);
      // }
      const params = toListingApiParams(queryKey, page);
      // const response = await fetch(`/api/listings?${params.toString()}`, { cache: "no-store" });
      const response = await fetch(`/api/listings?${params.toString()}`);
      if (!response.ok) throw new Error("Properties could not be loaded. Please try again.");
      const data = (await response.json()) as ListingPage;
      if (requestId !== requestRef.current) return;
      setItems((current) => (append ? [...current, ...data.items] : data.items));
      setTotal(data.total);
      setHasMore(data.hasMore);
      // setTypes(data.types);
      pageRef.current = page;
    },
    [queryKey],
  );

  useEffect(() => {
    const key = normalizeQuery(queryKey);
    if (lastFetchedKey.current === key) return; // server already rendered this exact result
    lastFetchedKey.current = key;
    const requestId = ++requestRef.current;
    pageRef.current = 1;
    setLoading(true);
    setLoadingMore(false);
    setError("");
    void fetchPage(1, false, requestId)
      .catch((cause: unknown) => {
        if (requestId === requestRef.current)
          setError(cause instanceof Error ? cause.message : "Properties could not be loaded.");
      })
      .finally(() => {
        if (requestId === requestRef.current) setLoading(false);
      });
  }, [fetchPage, queryKey]);

  // Property filters use the same managed locations and search options as the homepage hero.
  useEffect(() => {
    let cancelled = false;
    fetch("/api/home-search-options", { cache: "no-store" })
      .then((response) =>
        response.ok
          ? (response.json() as Promise<HomeSearchOptions>)
          : Promise.reject(new Error("Could not load filter options.")),
      )
      .then((options) => {
        if (!cancelled) setHomeOptions(options);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);
  const showEmpty = !loading && !error && items.length === 0;
  useEffect(() => {
    if (!showEmpty || recommended.length) return;
    let cancelled = false;
    (async () => {
      try {
        let list: Property[] = [];
        const featured = await fetch("/api/listings/featured");
        if (featured.ok) list = (await featured.json()) as Property[];
        if (!list.length) {
          const latest = await fetch("/api/listings?paginated=1&page=1&pageSize=6");
          if (latest.ok) list = ((await latest.json()) as ListingPage).items;
        }
        if (!cancelled) setRecommended(list);
      } catch {
        /* recommendations are optional */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [showEmpty, recommended.length]);

  const loadMore = useCallback(async () => {
    if (loading || loadingMore || !hasMore) return;
    setLoadingMore(true);
    const requestId = requestRef.current;
    try {
      await fetchPage(pageRef.current + 1, true, requestId);
    } catch (cause) {
      if (requestId === requestRef.current)
        setError(cause instanceof Error ? cause.message : "More properties could not be loaded.");
    } finally {
      if (requestId === requestRef.current) setLoadingMore(false);
    }
  }, [fetchPage, hasMore, loading, loadingMore]);

  useEffect(() => {
    const target = sentinel.current;
    if (!target || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) void loadMore();
      },
      { rootMargin: "600px 0px" },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [loadMore, items.length]);

  useReveal([items.length, queryKey]);
  const hasFilters = Object.values(search).some(Boolean);
  const sortField =
    search.sort === "low" || search.sort === "high"
      ? "price"
      : search.sort === "price" || search.sort === "area"
        ? search.sort
        : "";
  const sortDir =
    search.dir === "asc" || search.dir === "desc"
      ? search.dir
      : search.sort === "high"
        ? "desc"
        : sortField === "price"
          ? "asc"
          : "desc";
  const SortIcon = sortDir === "asc" ? ArrowUpNarrowWide : ArrowDownWideNarrow;
  const sortTitle =
    sortField === ""
      ? sortDir === "asc"
        ? "Oldest first"
        : "Newest first"
      : sortDir === "asc"
        ? "Ascending"
        : "Descending";
  const typesByCategory = useMemo(
    () =>
      homeOptions
        ? {
            residential: homeOptions[CATEGORY_GROUPS.residential].map((option) => option.value),
            commercial: homeOptions[CATEGORY_GROUPS.commercial].map((option) => option.value),
          }
        : undefined,
    [homeOptions],
  );
  const budgetOptions: { value: string; label: string }[] = homeOptions?.budgets ?? [...BUDGETS];
  const bedroomOptions: { value: string; label: string }[] =
    homeOptions?.bedrooms ??
    ["1", "2", "3", "4", "5"].map((value) => ({ value, label: `${value}+` }));
  const bathroomOptions = ["1", "2", "3", "4", "5"].map((value) => ({ value, label: `${value}+` }));
  const statusOptions: { value: string; label: string }[] = homeOptions?.statuses ?? [
    { value: "Ready", label: "Ready" },
    { value: "Off-plan", label: "Off-plan" },
  ];
  const selectedCountry =
    search.country && search.country.toLowerCase() !== "all" ? search.country : "";
  const quickFilters = homeOptions?.quickFilters;
  const countries = quickFilters?.countries ?? [];
  const countryCities = selectedCountry
    ? (quickFilters?.citiesByCountry[selectedCountry] ?? [])
    : [];
  const quickTypes = quickFilters?.propertyTypes ?? [];
  const selectedQuickType =
    quickTypes.find((type) => type.value.toLowerCase() === search.type?.toLowerCase())?.value ??
    (search.type && search.type.toLowerCase() !== "all" ? search.type : "");
  const quickTypeOptions =
    selectedQuickType && !quickTypes.some((type) => type.value === selectedQuickType)
      ? [{ value: selectedQuickType, label: selectedQuickType }, ...quickTypes]
      : quickTypes;
  const refinementsByType = Object.fromEntries(
    [
      ...(homeOptions?.[CATEGORY_GROUPS.residential] ?? []),
      ...(homeOptions?.[CATEGORY_GROUPS.commercial] ?? []),
    ].map((option) => [option.value.toLowerCase(), option.refinements ?? []]),
  );
  const countryCurrency = selectedCountry
    ? (quickFilters?.budgetCurrencyByCountry[selectedCountry] ?? "")
    : "";
  const countryBudgetOptions = countryCurrency
    ? budgetOptions.map((option) => ({
        ...option,
        label: option.label.replace(/\bSAR\b/gi, countryCurrency),
      }))
    : budgetOptions;

  return (
    <main className="px-3 pb-16 pt-28 sm:px-6 sm:pb-20">
      <div className="mx-auto w-full lg:px-6 xl:px-12">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <h1 className="display-xl">
              <span className="fancy">Properties</span>
            </h1>
            <p className="mt-2 text-sm text-muted-foreground sm:mt-3 sm:text-base">
              {loading
                ? "Loading properties…"
                : `${total} curated ${total === 1 ? "residence" : "residences"} across the Kingdom`}
            </p>
          </div>
        </div>

        <div className="mt-5 rounded-2xl bg-cream p-2.5 sm:mt-6 sm:rounded-[1.5rem] sm:p-3 md:p-4">
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4 md:items-center">
            <OptionSelectDropdown
              label="Country"
              mobileSheet
              options={countries}
              value={selectedCountry}
              placeholder="All Countries"
              onChange={(event) =>
                update({
                  country: event || undefined,
                  city: undefined,
                  budget: undefined,
                })
              }
            />
            <OptionSelectDropdown
              label="City"
              mobileSheet
              options={countryCities}
              value={search.city ?? ""}
              placeholder="All Cities"
              disabled={!selectedCountry}
              onChange={(value) => set("city", value || undefined)}
            />
            <OptionSelectDropdown
              label="Property Type"
              mobileSheet
              options={quickTypeOptions}
              value={selectedQuickType}
              placeholder="All Property Types"
              onChange={(value) =>
                update({
                  type: value || undefined,
                  category: undefined,
                })
              }
            />
            <OptionSelectDropdown
              label="Budget"
              mobileSheet
              options={countryBudgetOptions}
              value={search.budget ?? ""}
              placeholder={`All Budgets${countryCurrency ? ` (${countryCurrency})` : ""}`}
              onChange={(value) => set("budget", value || undefined)}
            />
          </div>
        </div>
        <div className="mt-3 flex items-center justify-between gap-2.5 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="flex min-h-10 items-center gap-2 rounded-full bg-cream px-4 py-2 text-[13px] font-medium"
          >
            <SlidersHorizontal className="h-4 w-4" /> All Filters
          </button>
          <select
            aria-label="Sort by"
            value={sortField}
            onChange={(event) => update({ sort: event.target.value || undefined, dir: undefined })}
            className="field min-h-10 w-auto shrink-0 bg-cream px-4 py-2 text-[13px]"
          >
            <option value="">Recommended</option>
            <option value="price">Price</option>
            <option value="area">Area</option>
          </select>
        </div>
        <div className="mt-8 hidden justify-end lg:flex">
          <select
            aria-label="Sort by"
            value={sortField}
            onChange={(event) => update({ sort: event.target.value || undefined, dir: undefined })}
            className="field w-auto bg-cream pr-10 text-sm"
          >
            <option value="">Recommended</option>
            <option value="price">Price</option>
            <option value="area">Area</option>
          </select>
        </div>

        <div className="mt-4 grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)] lg:gap-10">
          <button
            type="button"
            aria-label="Close filters"
            aria-hidden={!mobileOpen}
            tabIndex={mobileOpen ? 0 : -1}
            onClick={() => setMobileOpen(false)}
            className={`fixed inset-0 z-[90] bg-black/55 transition-opacity duration-400 ease-out motion-reduce:transition-none lg:hidden ${mobileOpen ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"}`}
          />
          <aside
            style={{ height: mobileOpen ? `${filterSheetHeight}dvh` : undefined }}
            className={`fixed inset-x-0 bottom-0 z-[100] max-h-[86dvh] overflow-y-auto rounded-t-[1.75rem] bg-cream shadow-2xl transform-gpu transition-transform duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${mobileOpen ? "translate-y-0" : "pointer-events-none translate-y-full"} min-w-0 lg:sticky lg:top-28 lg:inset-auto lg:z-auto lg:max-h-none lg:translate-y-0 lg:transform-none lg:pointer-events-auto lg:overflow-visible lg:rounded-none lg:shadow-none lg:transition-none lg:col-span-1 lg:self-start`}
          >
            <div className="rounded-[1.75rem] bg-cream p-2 text-foreground">
              {/* <div className="flex items-center justify-between px-3 pb-1 pt-3"><p className="font-sans text-lg font-semibold tracking-tight">Filters</p><div className="flex items-center gap-3">{hasFilters && <button onClick={() => router.replace("/properties", { scroll: false })} className="text-xs text-primary hover:underline">Clear all</button>}<button onClick={() => setMobileOpen(false)} className="lg:hidden" aria-label="Close filters"><X className="h-5 w-5" /></button></div></div> */}
              <div className="sticky top-0 z-10 bg-cream">
                <div
                  role="slider"
                  aria-label="Adjust filter panel height"
                  aria-orientation="vertical"
                  aria-valuemin={40}
                  aria-valuemax={86}
                  aria-valuenow={filterSheetHeight}
                  tabIndex={0}
                  onPointerDown={(event) => {
                    if (event.pointerType === "touch") return;
                    beginSheetResize(event.clientY, "pointer");
                    event.preventDefault();
                  }}
                  onTouchStart={(event) => {
                    const touch = event.touches[0];
                    if (!touch) return;
                    beginSheetResize(touch.clientY, "touch");
                    event.preventDefault();
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "ArrowUp")
                      setFilterSheetHeight((height) => Math.min(86, height + 4));
                    if (event.key === "ArrowDown")
                      setFilterSheetHeight((height) => Math.max(40, height - 4));
                  }}
                  className="flex h-7 cursor-ns-resize touch-none items-center justify-center lg:hidden"
                >
                  <span className="h-1.5 w-14 rounded-full bg-border" />
                </div>
                <div className="flex items-center justify-between px-3 pb-2 pt-1">
                  <p className="font-sans text-lg font-semibold tracking-tight">Filters</p>
                  <div className="flex items-center gap-3">
                    {hasFilters && (
                      <button
                        onClick={() => window.history.replaceState(null, "", "/properties")}
                        className="text-xs text-primary hover:underline"
                      >
                        Clear all
                      </button>
                    )}
                    <button
                      onClick={() => setMobileOpen(false)}
                      className="lg:hidden"
                      aria-label="Close filters"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>
                </div>
              </div>
              <Panel title="Location">
                <div className="space-y-2 px-1 pb-1">
                  <label className="block text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
                    Country
                    <OptionSelectDropdown
                      label="Country"
                      options={countries}
                      value={selectedCountry}
                      placeholder="All countries"
                      inlineOnMobile
                      onChange={(value) =>
                        update({
                          country: value || undefined,
                          city: undefined,
                          budget: undefined,
                        })
                      }
                    />
                  </label>
                  <label className="block text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
                    City
                    <OptionSelectDropdown
                      label="City"
                      options={countryCities}
                      value={search.city ?? ""}
                      placeholder={selectedCountry ? "All cities" : "Choose a country first"}
                      onChange={(value) => set("city", value || undefined)}
                      disabled={!selectedCountry}
                      inlineOnMobile
                    />
                  </label>
                </div>
              </Panel>
              {/* <Panel title="Property type"><div className="grid grid-cols-2 gap-2">{typeOptions.map((type) => <Chip key={type} active={search.type?.toLowerCase() === type.toLowerCase()} onClick={() => set("type", type)}>{type}</Chip>)}</div></Panel> */}
              {/* <Panel title="Property type"><div className="px-1 pb-1"><SingleSelectDropdown label="Property type" options={typeOptions} value={typeOptions.find((type) => type.toLowerCase() === search.type?.toLowerCase()) ?? search.type ?? ""} onChange={(value) => set("type", value)} placeholder="All property types" /></div></Panel> */}
              {/* <Panel title="Property type"><PropertyTypeFilter category={search.category} type={search.type} onChange={(category, type) => update({ category, type })} /></Panel> */}
              <Panel title="Property type">
                <PropertyTypeFilter
                  category={search.category}
                  type={search.type}
                  refinement={search.refinement}
                  typesByCategory={typesByCategory}
                  refinementsByType={refinementsByType}
                  inlineOnMobile
                  onChange={(category, type, refinement) => update({ category, type, refinement })}
                />
              </Panel>
              <Panel title="Budget">
                <div className="px-1 pb-1">
                  <OptionSelectDropdown
                    label="Budget"
                    options={countryBudgetOptions}
                    value={search.budget ?? ""}
                    placeholder="All budgets"
                    inlineOnMobile
                    onChange={(value) => set("budget", value || undefined)}
                  />
                </div>
              </Panel>
              <Panel title="Area (m²)">
                <AreaRangeFilter
                  min={search.areaMin}
                  max={search.areaMax}
                  onChange={(areaMin, areaMax) =>
                    update({ areaMin: areaMin || undefined, areaMax: areaMax || undefined })
                  }
                />
              </Panel>
              {/* <Panel title="Bedrooms"><Segment options={["1", "2", "3", "4", "5"]} value={search.beds} onPick={(value) => set("beds", value)} suffix="+" /></Panel> */}
              <Panel title="Bedrooms">
                <div className="px-1 pb-1">
                  <OptionSelectDropdown
                    label="Bedrooms"
                    options={bedroomOptions}
                    value={search.beds}
                    placeholder="Any number of bedrooms"
                    inlineOnMobile
                    onChange={(value) => set("beds", value)}
                  />
                </div>
              </Panel>
              <Panel title="Bathrooms">
                <div className="px-1 pb-1">
                  <OptionSelectDropdown
                    label="Bathrooms"
                    options={bathroomOptions}
                    value={search.baths}
                    placeholder="Any number of bathrooms"
                    inlineOnMobile
                    onChange={(value) => set("baths", value)}
                  />
                </div>
              </Panel>
              {/* <Panel title="Status"><Segment options={["Ready", "Off-plan"]} value={search.status} onPick={(value) => set("status", value)} /></Panel> */}
              <Panel title="Status">
                <div className="flex flex-col gap-2">
                  {/* <Segment options={["Ready", "Off-plan"]} value={search.status} onPick={(value) => set("status", value)} /> */}
                  <OptionSegment
                    options={statusOptions}
                    value={search.status}
                    onPick={(value) => set("status", value)}
                  />
                  <OptionSegment
                    options={[
                      { value: "buy", label: "For Sale" },
                      { value: "rent", label: "For Rent" },
                    ]}
                    value={search.transaction}
                    onPick={(value) => set("transaction", value)}
                  />
                </div>
              </Panel>
              <Panel title="Furnishing">
                <OptionSegment
                  options={[
                    { value: "furnished", label: "Furnished" },
                    { value: "semi", label: "Semi furnished" },
                  ]}
                  value={search.furnishing}
                  onPick={(value) => set("furnishing", value)}
                />
              </Panel>
              <button
                onClick={() => setMobileOpen(false)}
                className="mt-2 w-full rounded-full bg-primary py-3.5 text-sm text-primary-foreground lg:hidden"
              >
                Show {total} results
              </button>
            </div>
          </aside>

          <section className="min-w-0">
            {error && (
              <div
                role="alert"
                className="mb-6 rounded-2xl bg-destructive/10 p-5 text-sm text-destructive"
              >
                {error}
                <button
                  onClick={() => {
                    const requestId = ++requestRef.current;
                    setError("");
                    setLoading(true);
                    void fetchPage(1, false, requestId)
                      .catch((cause) =>
                        setError(
                          cause instanceof Error
                            ? cause.message
                            : "Properties could not be loaded.",
                        ),
                      )
                      .finally(() => setLoading(false));
                  }}
                  className="ml-3 underline"
                >
                  Retry
                </button>
              </div>
            )}
            {items.length ? (
              <div className="grid gap-4 sm:grid-cols-2 sm:gap-x-7 sm:gap-y-12 xl:grid-cols-3">
                {items.map((property) => (
                  <div key={property.id} className="min-w-0">
                    <div className="sm:hidden">
                      <MobilePropertyCard p={property} locationBadge />
                    </div>
                    <div className="hidden h-full sm:block">
                      <PropertyCard p={property} locationBadge />
                    </div>
                  </div>
                ))}
              </div>
            ) : !loading && !error ? (
              <div className="rounded-[1.5rem] bg-cream p-8 text-center sm:p-12">
                <p className="display-md">No matches — yet.</p>
                <p className="mt-3 text-base text-muted-foreground">
                  Try widening your filters, or ask us about off-market homes.
                </p>
              </div>
            ) : (
              loading && (
                <div className="grid gap-4 sm:grid-cols-2 sm:gap-x-7 sm:gap-y-12 xl:grid-cols-3">
                  {Array.from({ length: 6 }, (_, index) => (
                    <div
                      key={index}
                      className="h-72 animate-pulse rounded-[1.5rem] bg-cream sm:h-auto sm:aspect-[4/3.4] sm:rounded-[1.75rem]"
                    />
                  ))}
                </div>
              )
            )}
            {showEmpty && recommended.length > 0 && (
              <div className="mt-10 sm:mt-14">
                <h2 className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
                  Recommended Properties
                </h2>
                <div className="mt-4 grid gap-4 sm:mt-6 sm:grid-cols-2 sm:gap-x-7 sm:gap-y-12 xl:grid-cols-3">
                  {recommended.map((property) => (
                    <div key={property.id} className="min-w-0">
                      <div className="sm:hidden">
                        <MobilePropertyCard p={property} locationBadge />
                      </div>
                      <div className="hidden h-full sm:block">
                        <PropertyCard p={property} locationBadge />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {items.length > 0 && (
              <div
                ref={sentinel}
                className="flex min-h-24 items-center justify-center text-sm text-muted-foreground"
                aria-live="polite"
              >
                {loadingMore
                  ? "Loading more properties…"
                  : hasMore
                    ? "Scroll to discover more"
                    : `Showing all ${total} properties`}
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mt-1 rounded-[1.25rem] bg-background p-2 text-foreground">
      <p className="mb-1 px-2 pt-0.5 text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
        {title}
      </p>
      {children}
    </div>
  );
}
function Segment({
  options,
  value,
  onPick,
  suffix = "",
}: {
  options: string[];
  value: string | undefined;
  onPick: (v: string) => void;
  suffix?: string;
}) {
  return (
    <div className="flex gap-1 rounded-full bg-cream p-1">
      {options.map((option) => (
        <button
          key={option}
          onClick={() => onPick(option)}
          className={`flex-1 rounded-full py-1.5 text-[13px] transition-colors ${value === option ? "bg-primary text-primary-foreground" : "hover:bg-background"}`}
        >
          {option}
          {suffix}
        </button>
      ))}
    </div>
  );
}
// function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) { return <button onClick={onClick} className={`rounded-lg px-2 py-2 text-[13px] transition-colors ${active ? "bg-primary text-primary-foreground" : "bg-cream hover:bg-cream"}`}>{children}</button>; }

export { PropertiesPage };
