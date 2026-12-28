export type ScrapedExtractionSource = "json-ld" | "embedded-json" | "html-detail" | "html-card";

export type CrawlMode = "exact" | "single" | "site";

export type ScrapedProperty = {
  tempId: string;
  sourceUrl: string;
  title: string;
  short: string;
  description: string;
  price: number | null;
  priceOnCall?: boolean | undefined;
  priceLabel?: string | undefined;
  currency: string | null;
  listingType: "Sale" | "Rent";
  propertyType: string;
  status: "Ready" | "Off-plan";
  city: string;
  district: string;
  address: string;
  beds: number | null;
  baths: number | null;
  areaSqm: number | null;
  areaRaw: string | null;
  plotSqm: number | null;
  parking: number | null;
  yearBuilt: number | null;
  furnishing: string;
  developer: string;
  amenities: string[];
  latitude: number | null;
  longitude: number | null;
  /** Final image URLs to preview & import (local downloaded path preferred, remote fallback). */
  images: string[];
  /** Original remote image URLs discovered on the source page. */
  remoteImages: string[];
  /** Local image paths successfully saved into /properties/uploads/. */
  localImages: string[];
  videos: string[];
  agentName: string;
  agentPhone: string;
  extractionSource: ScrapedExtractionSource;
};

export type ScrapeStats = {
  pagesCrawled: number;
  pagesAttempted: number;
  propertiesFound: number;
  imagesDownloaded: number;
  imagesFailed: number;
  sitemapUrlsFound: number;
  warnings: string[];
  durationMs: number;
};

export type ImportItemResult = {
  tempId: string;
  title: string;
  status: "created" | "updated" | "skipped" | "failed";
  listingSlug?: string;
  listingStatus?: "DRAFT" | "LIVE" | "PAUSED";
  error?: string;
  convertedFrom?: {
    amount: number;
    currency: string;
    rate: number;
  };
};

export type ImportSummary = {
  importedAt: string;
  country: {
    id: string;
    name: string;
    countryCode: string;
    currencyCode: string;
    created: boolean;
  };
  publishStatus: "DRAFT" | "LIVE";
  convertCurrency: boolean;
  createdCount: number;
  updatedCount: number;
  skippedCount: number;
  failedCount: number;
  results: ImportItemResult[];
};

export type ScrapeJob = {
  id: string;
  label: string;
  sourceUrl: string;
  crawlMode: CrawlMode;
  filtered: boolean;
  countryCode: string;
  countryName: string;
  currencyCode: string;
  jsonFile: string;
  createdAt: string;
  stats: ScrapeStats;
  properties: ScrapedProperty[];
  importedAt: string | null;
  importSummary: ImportSummary | null;
};

export type ScrapeJobSummary = {
  id: string;
  label: string;
  sourceUrl: string;
  crawlMode: CrawlMode;
  filtered: boolean;
  countryCode: string;
  countryName: string;
  currencyCode: string;
  jsonFile: string;
  createdAt: string;
  propertiesFound: number;
  pagesCrawled: number;
  imagesDownloaded: number;
  importedAt: string | null;
  importedCount: number;
};
