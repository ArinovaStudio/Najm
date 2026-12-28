"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Bath,
  BedDouble,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Code2,
  Download,
  ExternalLink,
  Eye,
  FileJson,
  Globe2,
  Image as ImageIcon,
  LoaderCircle,
  MapPin,
  Maximize2,
  PhoneCall,
  Search,
  Settings2,
  Trash2,
  UploadCloud,
  Video,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { getCountryDataList, getEmojiFlag, type TCurrencyCode } from "countries-list";
import { currencies } from "countries-list/currencies";
import { PageHeader, Panel } from "@/components/admin/AdminShell";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { Switch } from "@/components/ui/switch";
import { formatCurrency } from "@/data/properties";
import { useAdmin } from "@/lib/admin-store";
import type {
  CrawlMode,
  ImportSummary,
  ScrapedProperty,
  ScrapeJob,
  ScrapeJobSummary,
} from "@/lib/scraper/types";

type SavedCountry = {
  id: string;
  name: string;
  countryCode: string;
  currencyCode: string;
};

type CountryOption = {
  code: string;
  code3: string;
  name: string;
  currencyCode: string;
  currencyName: string;
  currencySymbol: string;
  flag: string;
};

const COUNTRY_OPTIONS: CountryOption[] = getCountryDataList()
  .map((country) => {
    const currencyCode = country.currency[0] ?? "USD";
    const currency = currencies[currencyCode as TCurrencyCode];
    return {
      code: country.iso2,
      code3: country.iso3,
      name: country.name,
      currencyCode,
      currencyName: currency?.name ?? currencyCode,
      currencySymbol: currency?.symbol ?? currencyCode,
      flag: getEmojiFlag(country.iso2),
    };
  })
  .sort((a, b) => a.name.localeCompare(b.name));

const SOURCE_LABELS: Record<ScrapedProperty["extractionSource"], string> = {
  "json-ld": "JSON-LD",
  "embedded-json": "Embedded JSON",
  "html-detail": "HTML Detail",
  "html-card": "HTML Card",
};

export default function ScrapDataPage() {
  const { can } = useAdmin();

  const [savedCountries, setSavedCountries] = useState<SavedCountry[]>([]);
  const [jobs, setJobs] = useState<ScrapeJobSummary[]>([]);
  const [activeJob, setActiveJob] = useState<ScrapeJob | null>(null);
  const [loadingInitial, setLoadingInitial] = useState(true);

  // Scrape form state
  const [url, setUrl] = useState("");
  const [selectedCountryCode, setSelectedCountryCode] = useState("SA");
  const [countryOpen, setCountryOpen] = useState(false);
  const [countryQuery, setCountryQuery] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [crawlMode, setCrawlMode] = useState<CrawlMode>("exact");
  const [maxPages, setMaxPages] = useState(25);
  const [downloadMedia, setDownloadMedia] = useState(true);
  const [followSitemap, setFollowSitemap] = useState(false);
  const [scraping, setScraping] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [pendingDeleteJob, setPendingDeleteJob] = useState<ScrapeJobSummary | null>(null);
  const [deletingJob, setDeletingJob] = useState(false);

  // Results & import state
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [filterQuery, setFilterQuery] = useState("");
  const [viewMode, setViewMode] = useState<"cards" | "json">("cards");
  const [publishStatus, setPublishStatus] = useState<"DRAFT" | "LIVE">("DRAFT");
  const [convertCurrency, setConvertCurrency] = useState(true);
  const [updateExisting, setUpdateExisting] = useState(true);
  const [importing, setImporting] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState<string | null>(null);
  const [updatingPriceId, setUpdatingPriceId] = useState<string | null>(null);
  const [manualPrices, setManualPrices] = useState<Record<string, string>>({});
  const [importSummary, setImportSummary] = useState<ImportSummary | null>(null);
  const [detailProperty, setDetailProperty] = useState<ScrapedProperty | null>(null);

  const selectedCountry = COUNTRY_OPTIONS.find((c) => c.code === selectedCountryCode);
  const savedCountryCodes = useMemo(
    () => new Set(savedCountries.map((c) => c.countryCode.toUpperCase())),
    [savedCountries],
  );
  const selectedCountrySaved = selectedCountry
    ? savedCountryCodes.has(selectedCountry.code)
    : false;

  const filteredCountries = useMemo(() => {
    const q = countryQuery.trim().toLowerCase();
    if (!q) return COUNTRY_OPTIONS;
    return COUNTRY_OPTIONS.filter((c) =>
      `${c.name} ${c.code} ${c.code3} ${c.currencyCode} ${c.currencyName}`
        .toLowerCase()
        .includes(q),
    );
  }, [countryQuery]);

  async function refreshCountries() {
    try {
      const res = await fetch("/api/admin/countries", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as SavedCountry[];
        setSavedCountries(data);
      }
    } catch {
      // Ignore silent refresh error
    }
  }

  async function refreshJobs() {
    try {
      const res = await fetch("/api/admin/scrape", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { jobs?: ScrapeJobSummary[] };
        setJobs(data.jobs ?? []);
      }
    } catch {
      // Ignore silent refresh error
    }
  }

  useEffect(() => {
    Promise.all([refreshCountries(), refreshJobs()]).finally(() => setLoadingInitial(false));
  }, []);

  useEffect(() => {
    if (!scraping) {
      setElapsedSeconds(0);
      return;
    }
    const timer = window.setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [scraping]);

  function activateJob(job: ScrapeJob) {
    setActiveJob(job);
    setSelectedIds(new Set(job.properties.map((p) => p.tempId)));
    setImportSummary(job.importSummary ?? null);
    setViewMode("cards");
    setFilterQuery("");
  }

  async function loadJobById(id: string) {
    try {
      const res = await fetch(`/api/admin/scrape?id=${encodeURIComponent(id)}`, {
        cache: "no-store",
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Could not load scraped JSON.");
      const job = body as ScrapeJob;
      activateJob(job);
      setSelectedCountryCode(job.countryCode);
      setUrl(job.sourceUrl);
      toast.success(`Loaded ${job.stats.propertiesFound} properties from ${job.jsonFile}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not load saved scrape.");
    }
  }

  async function confirmDeleteJob() {
    if (!pendingDeleteJob) return;
    const id = pendingDeleteJob.id;
    setDeletingJob(true);
    try {
      const res = await fetch(`/api/admin/scrape?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error((body as { error?: string }).error ?? "Could not delete scrape.");
      }
      setJobs((prev) => prev.filter((j) => j.id !== id));
      if (activeJob?.id === id) {
        setActiveJob(null);
        setSelectedIds(new Set());
        setImportSummary(null);
      }
      setPendingDeleteJob(null);
      toast.success("Scraped JSON deleted.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not delete scrape.");
    } finally {
      setDeletingJob(false);
    }
  }

  async function handleScrape(event: React.FormEvent) {
    event.preventDefault();
    if (!url.trim()) {
      toast.error("Enter a website URL to crawl.");
      return;
    }
    if (!selectedCountry) {
      toast.error("Select a country for pricing.");
      return;
    }

    setScraping(true);
    setImportSummary(null);
    try {
      const res = await fetch("/api/admin/scrape", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: url.trim(),
          countryCode: selectedCountry.code,
          mode: crawlMode,
          maxPages,
          downloadMedia,
          followSitemap: crawlMode === "site" ? followSitemap : false,
        }),
      });
      const body = await res.json();
      if (!res.ok) {
        throw new Error(body.error ?? "Scraping failed.");
      }
      const job = body as ScrapeJob;
      activateJob(job);
      await refreshJobs();
      toast.success(
        job.stats.propertiesFound > 0
          ? `Scraped ${job.stats.propertiesFound} properties and saved JSON.`
          : "Crawl finished, but no structured properties were detected.",
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not scrape this website.");
    } finally {
      setScraping(false);
    }
  }

  async function handleImport() {
    if (!activeJob) return;
    const ids = [...selectedIds];
    if (ids.length === 0) {
      toast.error("Select at least one property to import.");
      return;
    }
    const targetCountryCode = selectedCountry?.code ?? activeJob.countryCode;

    setImporting(true);
    try {
      const res = await fetch("/api/admin/scrape/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jobId: activeJob.id,
          countryCode: targetCountryCode,
          selectedIds: ids,
          publishStatus,
          convertCurrency,
          updateExisting,
          downloadMissingMedia: true,
        }),
      });
      const body = await res.json();
      if (!res.ok) {
        throw new Error(body.error ?? "Import failed.");
      }
      const summary = body as ImportSummary;
      setImportSummary(summary);
      setActiveJob((prev) =>
        prev ? { ...prev, importedAt: summary.importedAt, importSummary: summary } : prev,
      );
      await Promise.all([refreshCountries(), refreshJobs()]);
      toast.success(
        `Imported ${summary.createdCount} new & updated ${summary.updatedCount} properties into ${summary.country.name}${summary.country.created ? " (new country created)" : ""}.`,
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not import properties.");
    } finally {
      setImporting(false);
    }
  }

  async function updateImportedStatus(
    slugs: string[],
    nextStatus: "LIVE" | "DRAFT" | "PAUSED",
    label?: string,
  ) {
    if (!activeJob || slugs.length === 0) return;
    setUpdatingStatus(label ?? nextStatus);
    try {
      const res = await fetch("/api/admin/scrape/status", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId: activeJob.id, slugs, status: nextStatus }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Could not update status.");

      const slugSet = new Set(slugs);
      setImportSummary((prev) => {
        if (!prev) return prev;
        const results = prev.results.map((item) =>
          item.listingSlug && slugSet.has(item.listingSlug)
            ? { ...item, listingStatus: nextStatus }
            : item,
        );
        const statuses = results
          .filter((item) => item.status === "created" || item.status === "updated")
          .map((item) => item.listingStatus ?? prev.publishStatus);
        const allSame = statuses.length > 0 && statuses.every((s) => s === statuses[0]);
        const updatedSummary: ImportSummary = {
          ...prev,
          publishStatus:
            allSame && (statuses[0] === "LIVE" || statuses[0] === "DRAFT")
              ? statuses[0]
              : prev.publishStatus,
          results,
        };
        setActiveJob((job) => (job ? { ...job, importSummary: updatedSummary } : job));
        return updatedSummary;
      });
      toast.success(
        `Updated ${body.updatedCount} listing${body.updatedCount === 1 ? "" : "s"} to ${
          nextStatus === "LIVE" ? "Published" : nextStatus === "PAUSED" ? "Paused" : "Draft"
        }.`,
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update status.");
    } finally {
      setUpdatingStatus(null);
    }
  }

  async function updateScrapedPrice(
    tempIds: string[],
    payload: { price?: number; priceOnCall?: boolean; priceLabel?: string },
    busyKey: string,
  ) {
    if (!activeJob || tempIds.length === 0) return;
    setUpdatingPriceId(busyKey);
    try {
      const res = await fetch("/api/admin/scrape", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId: activeJob.id, tempIds, ...payload }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Could not update price.");
      setActiveJob((prev) =>
        prev ? { ...prev, properties: body.properties as ScrapedProperty[] } : prev,
      );
      if (!payload.priceOnCall && tempIds.length === 1 && tempIds[0]) {
        const key = tempIds[0];
        setManualPrices((prev) => {
          const next = { ...prev };
          delete next[key];
          return next;
        });
      }
      toast.success(
        payload.priceOnCall
          ? `Set ${body.updatedCount} ${body.updatedCount === 1 ? "property" : "properties"} to "${payload.priceLabel || "Get best price on call"}".`
          : "Price updated and saved to JSON.",
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update price.");
    } finally {
      setUpdatingPriceId(null);
    }
  }

  const zeroPriceTempIds = useMemo(() => {
    if (!activeJob) return [];
    return activeJob.properties
      .filter((p) => !p.priceOnCall && !(p.price != null && p.price > 0))
      .map((p) => p.tempId);
  }, [activeJob]);

  const importedByTempId = useMemo(() => {
    const map = new Map<string, { slug: string; status: "LIVE" | "DRAFT" | "PAUSED" }>();
    if (!importSummary) return map;
    for (const item of importSummary.results) {
      if ((item.status === "created" || item.status === "updated") && item.listingSlug) {
        map.set(item.tempId, {
          slug: item.listingSlug,
          status: item.listingStatus ?? importSummary.publishStatus,
        });
      }
    }
    return map;
  }, [importSummary]);

  const importedSlugs = useMemo(
    () => [...new Set([...importedByTempId.values()].map((item) => item.slug))],
    [importedByTempId],
  );

  const visibleProperties = useMemo(() => {
    if (!activeJob) return [];
    const q = filterQuery.trim().toLowerCase();
    if (!q) return activeJob.properties;
    return activeJob.properties.filter((p) =>
      `${p.title} ${p.city} ${p.district} ${p.propertyType} ${p.listingType} ${p.description}`
        .toLowerCase()
        .includes(q),
    );
  }, [activeJob, filterQuery]);

  const allVisibleSelected =
    visibleProperties.length > 0 && visibleProperties.every((p) => selectedIds.has(p.tempId));

  const targetCurrency = selectedCountry?.currencyCode ?? activeJob?.currencyCode ?? "SAR";
  const hasCurrencyMismatch = useMemo(() => {
    if (!activeJob) return false;
    return activeJob.properties.some(
      (p) => selectedIds.has(p.tempId) && p.currency && p.currency !== targetCurrency,
    );
  }, [activeJob, selectedIds, targetCurrency]);

  function toggleOne(tempId: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(tempId)) next.delete(tempId);
      else next.add(tempId);
      return next;
    });
  }

  function toggleAllVisible() {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) {
        for (const p of visibleProperties) next.delete(p.tempId);
      } else {
        for (const p of visibleProperties) next.add(p.tempId);
      }
      return next;
    });
  }

  if (!can.edit) {
    return (
      <p className="p-8 text-muted-foreground">
        You do not have permission to scrape or import properties.
      </p>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader
        title="Scrap Data"
        sub="Crawl a real estate website into a JSON file with media, review the extracted listings, and import them into your database by country."
      />

      {/* Scraper Form */}
      <Panel>
        <form onSubmit={handleScrape} className="space-y-5">
          <div className="grid gap-4 lg:grid-cols-[1fr_340px_auto] lg:items-end">
            <label className="block text-sm text-muted-foreground">
              Website URL
              <input
                type="text"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://example.com/properties"
                disabled={scraping}
                className="field mt-1.5"
              />
            </label>

            {/* Searchable Country Picker */}
            <div className="relative">
              <div className="flex items-center justify-between text-sm text-muted-foreground">
                <span>Country (for pricing)</span>
                {selectedCountry && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                      selectedCountrySaved
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {selectedCountrySaved ? "In database" : "Will auto-create"}
                  </span>
                )}
              </div>
              <button
                type="button"
                disabled={scraping}
                aria-haspopup="listbox"
                aria-expanded={countryOpen}
                onClick={() => {
                  setCountryOpen((open) => !open);
                  setCountryQuery("");
                }}
                className="mt-1.5 flex h-12 w-full items-center gap-3 rounded-full border border-border bg-cream px-4 text-left transition hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
              >
                <span className="text-xl" aria-hidden="true">
                  {selectedCountry?.flag ?? <Globe2 className="h-5 w-5" />}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm text-foreground">
                  {selectedCountry
                    ? `${selectedCountry.name} (${selectedCountry.currencyCode})`
                    : "Select country"}
                </span>
                <ChevronDown
                  className={`h-4 w-4 text-muted-foreground transition-transform ${
                    countryOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {countryOpen && (
                <>
                  <button
                    type="button"
                    aria-label="Close country list"
                    className="fixed inset-0 z-30 cursor-default"
                    onClick={() => setCountryOpen(false)}
                  />
                  <div className="absolute left-0 right-0 z-40 mt-2 overflow-hidden rounded-2xl border border-border bg-background shadow-xl ring-1 ring-black/5">
                    <div className="border-b border-border p-3">
                      <div className="flex h-10 items-center gap-2 rounded-xl bg-cream px-3">
                        <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
                        <input
                          autoFocus
                          value={countryQuery}
                          onChange={(e) => setCountryQuery(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Escape") setCountryOpen(false);
                            if (e.key === "Enter" && filteredCountries[0]) {
                              e.preventDefault();
                              setSelectedCountryCode(filteredCountries[0].code);
                              setCountryOpen(false);
                            }
                          }}
                          placeholder="Search country or currency…"
                          className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                        />
                        <span className="text-xs tabular-nums text-muted-foreground">
                          {filteredCountries.length}
                        </span>
                      </div>
                    </div>
                    <div role="listbox" className="max-h-64 overflow-y-auto p-1.5">
                      {filteredCountries.length > 0 ? (
                        filteredCountries.map((country) => {
                          const exists = savedCountryCodes.has(country.code);
                          return (
                            <button
                              key={country.code}
                              type="button"
                              role="option"
                              aria-selected={selectedCountryCode === country.code}
                              onClick={() => {
                                setSelectedCountryCode(country.code);
                                setCountryOpen(false);
                              }}
                              className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-cream ${
                                selectedCountryCode === country.code ? "bg-primary/5" : ""
                              }`}
                            >
                              <span className="text-xl" aria-hidden="true">
                                {country.flag}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="flex items-center gap-2">
                                  <span className="truncate text-sm font-medium text-foreground">
                                    {country.name}
                                  </span>
                                  <span
                                    className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-medium ${
                                      exists
                                        ? "bg-emerald-100 text-emerald-800"
                                        : "bg-cream text-muted-foreground"
                                    }`}
                                  >
                                    {exists ? "Saved" : "New"}
                                  </span>
                                </span>
                                <span className="block truncate text-xs text-muted-foreground">
                                  {country.code} · {country.currencyCode} ({country.currencySymbol})
                                </span>
                              </span>
                              {selectedCountryCode === country.code && (
                                <Check className="h-4 w-4 shrink-0 text-primary" />
                              )}
                            </button>
                          );
                        })
                      ) : (
                        <p className="px-4 py-6 text-center text-sm text-muted-foreground">
                          No countries match &ldquo;{countryQuery}&rdquo;.
                        </p>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            <button
              type="submit"
              disabled={scraping}
              className="flex h-12 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-primary px-6 font-medium text-primary-foreground transition hover:bg-ink disabled:opacity-60"
            >
              {scraping ? (
                <>
                  <LoaderCircle className="h-4 w-4 animate-spin" />
                  Crawling… ({elapsedSeconds}s)
                </>
              ) : (
                <>
                  <Download className="h-4 w-4" />
                  Scrap Data
                </>
              )}
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <div
                role="group"
                aria-label="Crawl scope"
                className="inline-flex rounded-full bg-cream p-1"
              >
                {(
                  [
                    { value: "exact", label: "Exact URL results" },
                    { value: "single", label: "Single page" },
                    { value: "site", label: "Full website" },
                  ] as const
                ).map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    disabled={scraping}
                    onClick={() => setCrawlMode(option.value)}
                    className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                      crawlMode === option.value
                        ? "bg-background text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">
                {crawlMode === "exact"
                  ? "Only crawls listings matching this exact URL & its filtered pages."
                  : crawlMode === "single"
                    ? "Only reads this exact page without following links."
                    : "Crawls the entire domain and optional sitemap."}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-full bg-cream px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted"
            >
              <Settings2 className="h-3.5 w-3.5" />
              Crawl options
              {showAdvanced ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          </div>

          {showAdvanced && (
            <div className="grid gap-4 rounded-2xl bg-cream/70 p-4 md:grid-cols-3">
              <label className="text-sm">
                <span className="font-medium">Max pages to crawl</span>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={maxPages}
                  onChange={(e) =>
                    setMaxPages(Math.min(100, Math.max(1, Number(e.target.value) || 1)))
                  }
                  className="field mt-1.5 !bg-background"
                />
                <span className="mt-1 block text-xs text-muted-foreground">
                  Between 1 and 100 pages per run.
                </span>
              </label>

              <div className="flex items-center justify-between rounded-2xl bg-background p-4">
                <div>
                  <p className="text-sm font-medium">Download media locally</p>
                  <p className="text-xs text-muted-foreground">
                    Save optimized WebP images to uploads folder.
                  </p>
                </div>
                <Switch checked={downloadMedia} onCheckedChange={setDownloadMedia} />
              </div>

              <div className="flex items-center justify-between rounded-2xl bg-background p-4">
                <div>
                  <p className="text-sm font-medium">Follow sitemap.xml</p>
                  <p className="text-xs text-muted-foreground">
                    {crawlMode === "site"
                      ? "Auto-discover listing URLs from robots/sitemap."
                      : "Only active in Full website mode."}
                  </p>
                </div>
                <Switch
                  checked={crawlMode === "site" && followSitemap}
                  disabled={crawlMode !== "site"}
                  onCheckedChange={setFollowSitemap}
                />
              </div>
            </div>
          )}
        </form>
      </Panel>

      {/* Previous Scraped JSON Files */}
      {!loadingInitial && jobs.length > 0 && (
        <Panel className="!p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.06em] text-muted-foreground">
              <FileJson className="h-4 w-4 text-primary" />
              Saved JSON Scrapes ({jobs.length})
            </h2>
          </div>
          <div className="flex gap-3 overflow-x-auto pb-1">
            {jobs.map((job) => {
              const isActive = activeJob?.id === job.id;
              return (
                <div
                  key={job.id}
                  className={`flex min-w-[270px] shrink-0 items-start justify-between gap-2 rounded-2xl border p-3 transition ${
                    isActive
                      ? "border-primary bg-primary/5"
                      : "border-border bg-cream/40 hover:bg-cream"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => void loadJobById(job.id)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="truncate text-sm font-medium text-foreground">
                      {job.label || job.id}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {job.countryName} ({job.currencyCode}) · {job.propertiesFound} props
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="rounded-full bg-background px-2 py-0.5 font-mono text-muted-foreground">
                        {job.id}.json
                      </span>
                      {job.filtered && (
                        <span className="rounded-full bg-primary/10 px-2 py-0.5 font-medium text-primary">
                          Filtered
                        </span>
                      )}
                      {job.importedAt && (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-medium text-emerald-800">
                          Imported ({job.importedCount})
                        </span>
                      )}
                    </div>
                  </button>
                  <div className="flex flex-col gap-1">
                    <a
                      href={`/api/admin/scrape?id=${encodeURIComponent(job.id)}&download=1`}
                      aria-label="Download JSON"
                      className="rounded-full p-1.5 text-muted-foreground hover:bg-background hover:text-foreground"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </a>
                    {can.delete && (
                      <button
                        type="button"
                        onClick={() => setPendingDeleteJob(job)}
                        aria-label="Delete scrape"
                        className="rounded-full p-1.5 text-muted-foreground hover:bg-background hover:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </Panel>
      )}

      {/* Active Scraped Results */}
      {activeJob && (
        <div className="space-y-5">
          {/* Stats & File Bar */}
          <Panel className="!p-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
                <div>
                  <span className="text-muted-foreground">Properties found: </span>
                  <span className="font-semibold">{activeJob.stats.propertiesFound}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Pages crawled: </span>
                  <span className="font-semibold">
                    {activeJob.stats.pagesCrawled}/{activeJob.stats.pagesAttempted}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">Images saved: </span>
                  <span className="font-semibold">{activeJob.stats.imagesDownloaded}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Pricing country: </span>
                  <span className="font-semibold">
                    {selectedCountry?.name ?? activeJob.countryName} ({targetCurrency})
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">Duration: </span>
                  <span className="font-semibold">
                    {(activeJob.stats.durationMs / 1000).toFixed(1)}s
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <code className="hidden rounded-full bg-cream px-3 py-1.5 text-xs text-muted-foreground sm:inline-block">
                  {activeJob.jsonFile}
                </code>
                <a
                  href={`/api/admin/scrape?id=${encodeURIComponent(activeJob.id)}&download=1`}
                  className="inline-flex items-center gap-1.5 rounded-full bg-cream px-4 py-2 text-sm font-medium hover:bg-muted"
                >
                  <Download className="h-4 w-4" />
                  Download JSON
                </a>
              </div>
            </div>

            {activeJob.stats.warnings.length > 0 && (
              <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                <p className="flex items-center gap-2 font-medium">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  Crawl notes ({activeJob.stats.warnings.length})
                </p>
                <ul className="mt-1 list-disc space-y-0.5 pl-6 text-xs">
                  {activeJob.stats.warnings.map((w, idx) => (
                    <li key={idx}>{w}</li>
                  ))}
                </ul>
              </div>
            )}
          </Panel>

          {/* Import Result Banner */}
          {importSummary && (
            <Panel className="border border-emerald-200 !bg-emerald-50/70 !p-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1">
                  <p className="flex flex-wrap items-center gap-2 font-medium text-emerald-950">
                    <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                    Import completed into {importSummary.country.name} (
                    {importSummary.country.currencyCode})
                    {importSummary.country.created && (
                      <span className="rounded-full bg-emerald-200 px-2 py-0.5 text-xs font-semibold text-emerald-900">
                        New country created
                      </span>
                    )}
                  </p>
                  <p className="text-sm text-emerald-900">
                    {importSummary.createdCount} created · {importSummary.updatedCount} updated ·{" "}
                    {importSummary.skippedCount} skipped · {importSummary.failedCount} failed ·
                    Current default status:{" "}
                    <strong>
                      {importSummary.publishStatus === "LIVE" ? "Published" : "Draft"}
                    </strong>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {importedSlugs.length > 0 && (
                    <>
                      <button
                        type="button"
                        disabled={updatingStatus !== null}
                        onClick={() => void updateImportedStatus(importedSlugs, "LIVE", "ALL_LIVE")}
                        className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-ink disabled:opacity-60"
                      >
                        {updatingStatus === "ALL_LIVE" && (
                          <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                        )}
                        Make all Published
                      </button>
                      <button
                        type="button"
                        disabled={updatingStatus !== null}
                        onClick={() =>
                          void updateImportedStatus(importedSlugs, "DRAFT", "ALL_DRAFT")
                        }
                        className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-100 px-4 py-2 text-sm font-medium text-amber-950 hover:bg-amber-200 disabled:opacity-60"
                      >
                        {updatingStatus === "ALL_DRAFT" && (
                          <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                        )}
                        Make all Draft
                      </button>
                    </>
                  )}
                  <Link
                    href="/admin/properties"
                    className="inline-flex items-center gap-2 rounded-full bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800"
                  >
                    View in Properties
                    <ExternalLink className="h-4 w-4" />
                  </Link>
                </div>
              </div>
              {importSummary.failedCount > 0 && (
                <div className="mt-3 rounded-xl bg-white/80 p-3 text-xs text-destructive">
                  {importSummary.results
                    .filter((r) => r.status === "failed")
                    .map((r) => (
                      <p key={r.tempId}>
                        <strong>{r.title}:</strong> {r.error}
                      </p>
                    ))}
                </div>
              )}
            </Panel>
          )}

          {/* Zero-price bulk helper banner */}
          {zeroPriceTempIds.length > 0 && (
            <Panel className="border border-amber-200 !bg-amber-50/80 !p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="flex items-center gap-2 text-sm text-amber-950">
                  <PhoneCall className="h-4 w-4 shrink-0 text-amber-700" />
                  <span>
                    <strong>{zeroPriceTempIds.length}</strong>{" "}
                    {zeroPriceTempIds.length === 1 ? "property has" : "properties have"} price{" "}
                    <strong>0</strong>. Enter a price manually on each card or set them to call for
                    price.
                  </span>
                </p>
                <button
                  type="button"
                  disabled={updatingPriceId !== null}
                  onClick={() =>
                    void updateScrapedPrice(
                      zeroPriceTempIds,
                      { priceOnCall: true, priceLabel: "Get best price on call" },
                      "ALL_ON_CALL",
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-full bg-amber-700 px-4 py-2 text-xs font-medium text-white hover:bg-amber-800 disabled:opacity-60"
                >
                  {updatingPriceId === "ALL_ON_CALL" ? (
                    <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <PhoneCall className="h-3.5 w-3.5" />
                  )}
                  Set all to &ldquo;Get best price on call&rdquo;
                </button>
              </div>
            </Panel>
          )}

          {/* Action Toolbar */}
          <Panel className="!p-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="inline-flex rounded-full bg-cream p-1">
                  <button
                    type="button"
                    onClick={() => setViewMode("cards")}
                    className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
                      viewMode === "cards"
                        ? "bg-background text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Properties ({activeJob.properties.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("json")}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
                      viewMode === "json"
                        ? "bg-background text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <Code2 className="h-3.5 w-3.5" />
                    Raw JSON
                  </button>
                </div>

                {viewMode === "cards" && activeJob.properties.length > 0 && (
                  <>
                    <label className="relative w-56">
                      <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <input
                        value={filterQuery}
                        onChange={(e) => setFilterQuery(e.target.value)}
                        placeholder="Filter scraped…"
                        className="field !h-10 !bg-cream pl-9 text-sm"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={toggleAllVisible}
                      className="rounded-full bg-cream px-3.5 py-2 text-xs font-medium hover:bg-muted"
                    >
                      {allVisibleSelected ? "Deselect all" : "Select all"} ({selectedIds.size})
                    </button>
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div
                  role="group"
                  aria-label="Import status"
                  className="inline-flex rounded-full bg-cream p-1"
                >
                  <button
                    type="button"
                    onClick={() => setPublishStatus("LIVE")}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                      publishStatus === "LIVE"
                        ? "bg-emerald-600 text-white shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Published
                  </button>
                  <button
                    type="button"
                    onClick={() => setPublishStatus("DRAFT")}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                      publishStatus === "DRAFT"
                        ? "bg-amber-200 text-amber-950 shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Draft
                  </button>
                </div>

                {hasCurrencyMismatch && (
                  <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                    <input
                      type="checkbox"
                      checked={convertCurrency}
                      onChange={(e) => setConvertCurrency(e.target.checked)}
                      className="h-4 w-4 accent-primary"
                    />
                    Convert to {targetCurrency}
                  </label>
                )}

                <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={updateExisting}
                    onChange={(e) => setUpdateExisting(e.target.checked)}
                    className="h-4 w-4 accent-primary"
                  />
                  Update duplicates
                </label>

                <button
                  type="button"
                  onClick={() => void handleImport()}
                  disabled={importing || selectedIds.size === 0}
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-primary px-6 text-sm font-medium text-primary-foreground transition hover:bg-ink disabled:opacity-60"
                >
                  {importing ? (
                    <>
                      <LoaderCircle className="h-4 w-4 animate-spin" />
                      Importing…
                    </>
                  ) : (
                    <>
                      <UploadCloud className="h-4 w-4" />
                      Import to our website ({selectedIds.size})
                    </>
                  )}
                </button>
              </div>
            </div>
          </Panel>

          {/* Cards or Raw JSON */}
          {viewMode === "json" ? (
            <Panel className="!p-0 overflow-hidden">
              <pre className="max-h-[650px] overflow-auto bg-ink p-5 text-xs leading-relaxed text-ink-foreground">
                {JSON.stringify(activeJob, null, 2)}
              </pre>
            </Panel>
          ) : visibleProperties.length === 0 ? (
            <Panel className="py-12 text-center text-muted-foreground">
              {activeJob.properties.length === 0
                ? "No properties were extracted from this website. Check the crawl notes above or try a direct listings page URL."
                : "No scraped properties match your filter."}
            </Panel>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {visibleProperties.map((prop) => {
                const isSelected = selectedIds.has(prop.tempId);
                const cover = prop.images[0] ?? prop.remoteImages[0];
                const displayCurrency = prop.currency ?? targetCurrency;
                const differsCurrency =
                  prop.price != null &&
                  prop.price > 0 &&
                  prop.currency != null &&
                  prop.currency !== targetCurrency;

                return (
                  <Panel
                    key={prop.tempId}
                    className={`flex flex-col !p-3 transition ${
                      isSelected ? "ring-2 ring-primary" : "opacity-80"
                    }`}
                  >
                    <div className="relative aspect-[4/3] overflow-hidden rounded-[1.25rem] bg-cream">
                      {cover ? (
                        <img src={cover} alt={prop.title} className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full items-center justify-center text-muted-foreground">
                          <ImageIcon className="h-8 w-8" />
                        </div>
                      )}

                      <label className="absolute left-3 top-3 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-background/95 shadow">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleOne(prop.tempId)}
                          className="h-4 w-4 accent-primary"
                          aria-label={`Select ${prop.title}`}
                        />
                      </label>

                      <span className="absolute right-3 top-3 rounded-full bg-ink/85 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur">
                        {SOURCE_LABELS[prop.extractionSource]}
                      </span>

                      <div className="absolute bottom-3 left-3 flex items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 rounded-full bg-background/90 px-2.5 py-1 text-[11px] font-medium backdrop-blur">
                          <ImageIcon className="h-3 w-3" />
                          {prop.images.length}
                        </span>
                        {prop.videos.length > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-background/90 px-2.5 py-1 text-[11px] font-medium backdrop-blur">
                            <Video className="h-3 w-3" />
                            {prop.videos.length}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-1 flex-col p-3">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        {prop.priceOnCall ? (
                          <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
                            <PhoneCall className="h-4 w-4 shrink-0" />
                            {prop.priceLabel?.trim() || "Get best price on call"}
                          </p>
                        ) : prop.price != null && prop.price > 0 ? (
                          <p className="text-lg font-semibold">
                            {formatCurrency(prop.price, displayCurrency)}
                          </p>
                        ) : (
                          <p className="text-base font-semibold text-amber-700">Price: 0</p>
                        )}
                        <div className="flex gap-1.5 text-[11px] font-medium">
                          <span className="rounded-full bg-cream px-2 py-0.5">
                            {prop.listingType}
                          </span>
                          <span className="rounded-full bg-cream px-2 py-0.5">{prop.status}</span>
                        </div>
                      </div>

                      {prop.priceOnCall ? (
                        <div className="mt-2 flex items-center gap-2 rounded-xl bg-primary/5 p-2">
                          <input
                            type="number"
                            min={1}
                            inputMode="numeric"
                            value={manualPrices[prop.tempId] ?? ""}
                            onChange={(e) =>
                              setManualPrices((prev) => ({
                                ...prev,
                                [prop.tempId]: e.target.value,
                              }))
                            }
                            placeholder={`Set price (${displayCurrency})`}
                            className="h-8 min-w-0 flex-1 rounded-full border border-border bg-background px-3 text-xs outline-none focus:border-primary"
                          />
                          <button
                            type="button"
                            disabled={
                              updatingPriceId !== null || !(Number(manualPrices[prop.tempId]) > 0)
                            }
                            onClick={() =>
                              void updateScrapedPrice(
                                [prop.tempId],
                                { price: Number(manualPrices[prop.tempId]), priceOnCall: false },
                                prop.tempId,
                              )
                            }
                            className="h-8 shrink-0 rounded-full bg-background px-3 text-xs font-medium text-foreground ring-1 ring-border hover:bg-cream disabled:opacity-50"
                          >
                            Save
                          </button>
                        </div>
                      ) : !(prop.price != null && prop.price > 0) ? (
                        <div className="mt-2 space-y-2 rounded-xl border border-amber-200 bg-amber-50/80 p-2.5">
                          <p className="text-[11px] font-medium text-amber-900">
                            No price found — choose an option:
                          </p>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              min={1}
                              inputMode="numeric"
                              value={manualPrices[prop.tempId] ?? ""}
                              onChange={(e) =>
                                setManualPrices((prev) => ({
                                  ...prev,
                                  [prop.tempId]: e.target.value,
                                }))
                              }
                              placeholder={`Price (${displayCurrency})`}
                              className="h-8 min-w-0 flex-1 rounded-full border border-amber-300 bg-background px-3 text-xs outline-none focus:border-primary"
                            />
                            <button
                              type="button"
                              disabled={
                                updatingPriceId !== null || !(Number(manualPrices[prop.tempId]) > 0)
                              }
                              onClick={() =>
                                void updateScrapedPrice(
                                  [prop.tempId],
                                  { price: Number(manualPrices[prop.tempId]), priceOnCall: false },
                                  prop.tempId,
                                )
                              }
                              className="h-8 shrink-0 rounded-full bg-background px-3 text-xs font-medium text-foreground ring-1 ring-amber-300 hover:bg-cream disabled:opacity-50"
                            >
                              Save
                            </button>
                          </div>
                          <button
                            type="button"
                            disabled={updatingPriceId !== null}
                            onClick={() =>
                              void updateScrapedPrice(
                                [prop.tempId],
                                { priceOnCall: true, priceLabel: "Get best price on call" },
                                prop.tempId,
                              )
                            }
                            className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-full bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-ink disabled:opacity-60"
                          >
                            {updatingPriceId === prop.tempId ? (
                              <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <PhoneCall className="h-3.5 w-3.5" />
                            )}
                            Get best price on call
                          </button>
                        </div>
                      ) : null}

                      {differsCurrency && convertCurrency && (
                        <p className="mt-0.5 text-[11px] text-amber-700">
                          Will auto-convert from {prop.currency} to {targetCurrency} on import
                        </p>
                      )}

                      <h3 className="mt-2 line-clamp-1 font-medium text-foreground">
                        {prop.title}
                      </h3>

                      <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                        <MapPin className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">
                          {[prop.district, prop.city].filter(Boolean).join(", ") ||
                            "Location unknown"}{" "}
                          · {prop.propertyType}
                        </span>
                      </p>

                      <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                        {prop.beds != null && (
                          <span className="inline-flex items-center gap-1">
                            <BedDouble className="h-3.5 w-3.5" />
                            {prop.beds} beds
                          </span>
                        )}
                        {prop.baths != null && (
                          <span className="inline-flex items-center gap-1">
                            <Bath className="h-3.5 w-3.5" />
                            {prop.baths} baths
                          </span>
                        )}
                        {prop.areaSqm != null && (
                          <span className="inline-flex items-center gap-1">
                            <Maximize2 className="h-3.5 w-3.5" />
                            {prop.areaSqm.toLocaleString("en")} m²
                          </span>
                        )}
                      </div>

                      {prop.amenities.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-1">
                          {prop.amenities.slice(0, 3).map((amenity) => (
                            <span
                              key={amenity}
                              className="rounded-full bg-cream px-2 py-0.5 text-[11px] text-muted-foreground"
                            >
                              {amenity}
                            </span>
                          ))}
                          {prop.amenities.length > 3 && (
                            <span className="rounded-full bg-cream px-2 py-0.5 text-[11px] text-muted-foreground">
                              +{prop.amenities.length - 3}
                            </span>
                          )}
                        </div>
                      )}

                      {prop.description && (
                        <p className="mt-3 line-clamp-2 text-xs text-muted-foreground">
                          {prop.description}
                        </p>
                      )}

                      {(() => {
                        const imported = importedByTempId.get(prop.tempId);
                        if (!imported) return null;
                        return (
                          <div className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-cream/70 px-3 py-2">
                            <span className="text-[11px] font-medium text-muted-foreground">
                              Imported status
                            </span>
                            <select
                              aria-label={`Change imported status for ${prop.title}`}
                              value={imported.status}
                              disabled={updatingStatus !== null}
                              onChange={(e) =>
                                void updateImportedStatus(
                                  [imported.slug],
                                  e.target.value as "LIVE" | "DRAFT" | "PAUSED",
                                  imported.slug,
                                )
                              }
                              className="h-7 rounded-full border border-border bg-background px-2.5 text-[11px] font-medium outline-none disabled:opacity-60"
                            >
                              <option value="LIVE">Published</option>
                              <option value="DRAFT">Draft</option>
                              <option value="PAUSED">Paused</option>
                            </select>
                          </div>
                        );
                      })()}

                      <div className="mt-auto flex items-center gap-2 pt-4">
                        <button
                          type="button"
                          onClick={() => setDetailProperty(prop)}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-cream px-3 py-2 text-xs font-medium hover:bg-primary hover:text-primary-foreground"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Inspect data &amp; media
                        </button>
                        <a
                          href={prop.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          aria-label="Open source page"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-cream hover:bg-muted"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      </div>
                    </div>
                  </Panel>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Detail / Gallery Modal */}
      {detailProperty && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-[2rem] bg-background p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-2xl font-medium">{detailProperty.title}</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {[detailProperty.address || detailProperty.district, detailProperty.city]
                    .filter(Boolean)
                    .join(", ")}{" "}
                  · {detailProperty.propertyType} · {detailProperty.listingType} ·{" "}
                  {detailProperty.status}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailProperty(null)}
                aria-label="Close modal"
                className="rounded-full bg-cream p-2 hover:bg-muted"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {detailProperty.images.length > 0 && (
              <div className="mt-5 grid gap-2 sm:grid-cols-3">
                {detailProperty.images.map((src, idx) => (
                  <div
                    key={`${src}-${idx}`}
                    className="aspect-[4/3] overflow-hidden rounded-2xl bg-cream"
                  >
                    <img
                      src={src}
                      alt={`${detailProperty.title} ${idx + 1}`}
                      className="h-full w-full object-cover"
                    />
                  </div>
                ))}
              </div>
            )}

            <div className="mt-5 grid gap-4 rounded-2xl bg-cream/60 p-4 sm:grid-cols-4">
              <div>
                <p className="text-xs text-muted-foreground">Price</p>
                <p className="font-semibold">
                  {detailProperty.priceOnCall
                    ? detailProperty.priceLabel?.trim() || "Get best price on call"
                    : detailProperty.price != null && detailProperty.price > 0
                      ? formatCurrency(
                          detailProperty.price,
                          detailProperty.currency ?? targetCurrency,
                        )
                      : "Price: 0 (not set)"}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Bedrooms / Baths</p>
                <p className="font-semibold">
                  {detailProperty.beds ?? "—"} / {detailProperty.baths ?? "—"}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Area</p>
                <p className="font-semibold">
                  {detailProperty.areaSqm != null
                    ? `${detailProperty.areaSqm.toLocaleString("en")} m²`
                    : (detailProperty.areaRaw ?? "—")}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Source</p>
                <a
                  href={detailProperty.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                >
                  Open URL
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>

            {detailProperty.description && (
              <div className="mt-5">
                <h3 className="text-sm font-semibold">Description</h3>
                <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">
                  {detailProperty.description}
                </p>
              </div>
            )}

            {detailProperty.amenities.length > 0 && (
              <div className="mt-5">
                <h3 className="text-sm font-semibold">Amenities</h3>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {detailProperty.amenities.map((amenity) => (
                    <span key={amenity} className="rounded-full bg-cream px-3 py-1 text-xs">
                      {amenity}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-5">
              <h3 className="text-sm font-semibold">Raw Property JSON</h3>
              <pre className="mt-2 max-h-60 overflow-auto rounded-2xl bg-ink p-4 text-xs text-ink-foreground">
                {JSON.stringify(detailProperty, null, 2)}
              </pre>
            </div>
          </div>
        </div>
      )}
      {/* Delete Scraped JSON Confirmation */}
      <ConfirmDialog
        open={pendingDeleteJob !== null}
        onOpenChange={(open) => (!open ? setPendingDeleteJob(null) : undefined)}
        title="Delete scraped JSON?"
        description={
          pendingDeleteJob
            ? `Remove "${pendingDeleteJob.label || pendingDeleteJob.id}" (${pendingDeleteJob.id}.json) from saved scrapes? Previously imported properties in your database will not be deleted.`
            : ""
        }
        confirmLabel="Delete JSON"
        loading={deletingJob}
        onConfirm={confirmDeleteJob}
      />
    </div>
  );
}
