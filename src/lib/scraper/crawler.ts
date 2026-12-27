import { randomBytes } from "node:crypto";
import type { ResolvedCountryInfo } from "./country-helper";
import {
  discoverLinksFromHtml,
  enrichPropertyFromDetailHtml,
  extractPropertiesFromHtml,
  extractUrlsFromSitemap,
  mergeAndDeduplicateProperties,
} from "./extractors";
import { downloadAndSaveImage, runWithConcurrency, saveScrapeJob } from "./storage";
import {
  assertSafeHttpUrl,
  buildShortJobLabel,
  detectAntiBotChallenge,
  hasFilterQueryParams,
  isMatchingFilteredPagination,
  normalizeUrl,
  safeFetch,
  stripEmptyQueryParams,
} from "./url-safety";
import type { CrawlMode, ScrapedProperty, ScrapeJob } from "./types";

export type CrawlOptions = {
  url: string;
  country: ResolvedCountryInfo;
  mode?: CrawlMode;
  maxPages?: number;
  downloadMedia?: boolean;
  followSitemap?: boolean;
};

const MAX_IMAGES_PER_PROPERTY = 10;
const CRAWL_CONCURRENCY = 4;
const MEDIA_CONCURRENCY = 6;

async function discoverSitemapUrls(origin: string, warnings: string[]): Promise<string[]> {
  const candidates = new Set<string>([`${origin}/sitemap.xml`, `${origin}/sitemap_index.xml`]);

  try {
    const robots = await safeFetch(`${origin}/robots.txt`, {
      timeoutMs: 8_000,
      maxBytes: 256 * 1024,
      accept: "text/plain,*/*;q=0.5",
    });
    if (robots.status >= 200 && robots.status < 300) {
      const text = robots.body.toString("utf8");
      for (const line of text.split(/\r?\n/)) {
        const match = line.match(/^sitemap:\s*(https?:\/\/\S+)/i);
        if (match?.[1]) {
          const normalized = normalizeUrl(match[1]);
          if (normalized && normalized.startsWith(origin)) candidates.add(normalized);
        }
      }
    }
  } catch {
    // robots.txt optional
  }

  const discoveredPages: string[] = [];
  const visitedSitemaps = new Set<string>();
  const queue = [...candidates];

  while (queue.length > 0 && visitedSitemaps.size < 6 && discoveredPages.length < 300) {
    const sitemapUrl = queue.shift();
    if (!sitemapUrl || visitedSitemaps.has(sitemapUrl)) continue;
    visitedSitemaps.add(sitemapUrl);

    try {
      const res = await safeFetch(sitemapUrl, {
        timeoutMs: 10_000,
        maxBytes: 3 * 1024 * 1024,
        accept: "application/xml,text/xml,*/*;q=0.5",
      });
      if (res.status < 200 || res.status >= 300) continue;
      const xml = res.body.toString("utf8");
      if (!xml.includes("<urlset") && !xml.includes("<sitemapindex")) continue;
      const { sitemapIndexUrls, pageUrls } = extractUrlsFromSitemap(xml, origin);
      for (const child of sitemapIndexUrls) {
        if (!visitedSitemaps.has(child) && queue.length < 8) queue.push(child);
      }
      for (const page of pageUrls) {
        if (!discoveredPages.includes(page)) discoveredPages.push(page);
      }
    } catch {
      // Ignore missing/invalid sitemaps
    }
  }

  if (discoveredPages.length === 0 && visitedSitemaps.size > 0) {
    warnings.push("No sitemap URLs found; relied on in-page link crawling.");
  }

  return discoveredPages;
}

export async function runPropertyCrawl(options: CrawlOptions): Promise<ScrapeJob> {
  const startedAt = Date.now();
  const maxPages = Math.min(Math.max(1, options.maxPages ?? 25), 100);
  const downloadMedia = options.downloadMedia ?? true;

  const validatedSeed = await assertSafeHttpUrl(options.url);
  const rawSeedUrl = normalizeUrl(validatedSeed.toString()) ?? validatedSeed.toString();
  const cleanSeedUrl = stripEmptyQueryParams(rawSeedUrl);
  const filtered = hasFilterQueryParams(cleanSeedUrl);
  const crawlMode: CrawlMode = options.mode ?? "exact";
  const followSitemap = crawlMode === "site" ? (options.followSitemap ?? true) : false;
  const origin = validatedSeed.origin;

  const warnings: string[] = [];
  const allProperties: ScrapedProperty[] = [];

  let pagesCrawled = 0;
  let pagesAttempted = 0;
  let sitemapUrlsFound = 0;

  // Fetch seed page first to verify accessibility and detect anti-bot gates
  const visitedPages = new Set<string>([rawSeedUrl, cleanSeedUrl]);
  pagesAttempted++;
  let seedHtml = "";
  let seedFinalUrl = cleanSeedUrl;

  try {
    const seedRes = await safeFetch(rawSeedUrl, { timeoutMs: 18_000, maxBytes: 5 * 1024 * 1024 });
    const html = seedRes.body.toString("utf8");
    const antiBot = detectAntiBotChallenge(html, seedRes.status);
    if (antiBot) throw new Error(antiBot);
    if (seedRes.status < 200 || seedRes.status >= 300) {
      throw new Error(`Website returned HTTP ${seedRes.status}.`);
    }
    seedHtml = html;
    seedFinalUrl = normalizeUrl(seedRes.url) ?? cleanSeedUrl;
    visitedPages.add(seedFinalUrl);
    pagesCrawled++;

    const { properties, $ } = extractPropertiesFromHtml(seedHtml, seedRes.url);
    allProperties.push(...properties);

    if (crawlMode === "exact") {
      // STRICT EXACT MODE:
      // Only follow pagination pages that match the exact same path & filter query params.
      // Never crawl sitemap.xml, header/nav/footer links, or unrelated pages.
      const paginationQueue: string[] = [];
      const { paginationLinks } = discoverLinksFromHtml($, seedRes.url, origin);
      for (const link of paginationLinks) {
        const cleanLink = stripEmptyQueryParams(link);
        if (!visitedPages.has(cleanLink) && isMatchingFilteredPagination(cleanSeedUrl, cleanLink)) {
          paginationQueue.push(cleanLink);
        }
      }

      while (paginationQueue.length > 0 && pagesAttempted < maxPages) {
        const pageUrl = paginationQueue.shift();
        if (!pageUrl || visitedPages.has(pageUrl)) continue;
        visitedPages.add(pageUrl);
        pagesAttempted++;

        try {
          const res = await safeFetch(pageUrl, {
            timeoutMs: 14_000,
            maxBytes: 4 * 1024 * 1024,
            referer: rawSeedUrl,
          });
          if (res.status < 200 || res.status >= 300) continue;
          const pageHtml = res.body.toString("utf8");
          const gate = detectAntiBotChallenge(pageHtml, res.status);
          if (gate) {
            if (warnings.length < 10) warnings.push(`${buildShortJobLabel(pageUrl)}: ${gate}`);
            continue;
          }
          pagesCrawled++;
          const extracted = extractPropertiesFromHtml(pageHtml, res.url);
          allProperties.push(...extracted.properties);

          const nextLinks = discoverLinksFromHtml(extracted.$, res.url, origin).paginationLinks;
          for (const nextLink of nextLinks) {
            const cleanNext = stripEmptyQueryParams(nextLink);
            if (
              !visitedPages.has(cleanNext) &&
              !paginationQueue.includes(cleanNext) &&
              isMatchingFilteredPagination(cleanSeedUrl, cleanNext)
            ) {
              paginationQueue.push(cleanNext);
            }
          }
        } catch {
          // Keep going with what we already found
        }
      }

      // Deduplicate the exact set of listings found on the filtered result page(s)
      const exactListings = mergeAndDeduplicateProperties(allProperties);

      // Enrich ONLY those exact listings by visiting their own detail URLs (never adding extra listings!)
      const toEnrich = exactListings.filter((item) => {
        const itemClean = stripEmptyQueryParams(item.sourceUrl);
        return (
          itemClean !== stripEmptyQueryParams(seedFinalUrl) &&
          itemClean !== cleanSeedUrl &&
          item.sourceUrl.startsWith(origin)
        );
      });

      if (toEnrich.length > 0 && pagesAttempted < maxPages) {
        const allowedEnrich = toEnrich.slice(0, maxPages - pagesAttempted);
        await runWithConcurrency(allowedEnrich, CRAWL_CONCURRENCY, async (listing) => {
          pagesAttempted++;
          try {
            const res = await safeFetch(listing.sourceUrl, {
              timeoutMs: 12_000,
              maxBytes: 4 * 1024 * 1024,
              referer: rawSeedUrl,
            });
            if (res.status < 200 || res.status >= 300) return;
            const detailHtml = res.body.toString("utf8");
            if (detectAntiBotChallenge(detailHtml, res.status)) return;
            pagesCrawled++;
            const enriched = enrichPropertyFromDetailHtml(listing, detailHtml, res.url);
            const idx = exactListings.indexOf(listing);
            if (idx !== -1) exactListings[idx] = enriched;
          } catch {
            // Keep card data if detail request fails
          }
        });
      }

      allProperties.length = 0;
      allProperties.push(...exactListings);
    } else if (crawlMode === "site") {
      // FULL WEBSITE MODE: discover sitemap + site-wide property links
      const queued = new Set<string>([...visitedPages]);
      const queue: string[] = [];

      const { priorityLinks, paginationLinks, generalLinks } = discoverLinksFromHtml(
        $,
        seedRes.url,
        origin,
      );
      const enqueue = (link: string, front = false) => {
        if (queued.has(link) || visitedPages.has(link) || queued.size >= maxPages * 4) return;
        queued.add(link);
        if (front) queue.unshift(link);
        else queue.push(link);
      };

      for (const link of paginationLinks) enqueue(link, true);
      for (const link of priorityLinks) enqueue(link, false);
      for (const link of generalLinks.slice(0, 15)) enqueue(link, false);

      if (followSitemap && queue.length < maxPages) {
        const sitemapUrls = await discoverSitemapUrls(origin, warnings);
        sitemapUrlsFound = sitemapUrls.length;
        for (const link of sitemapUrls.slice(0, maxPages * 2)) {
          enqueue(link, false);
        }
      }

      while (queue.length > 0 && pagesAttempted < maxPages) {
        const remaining = maxPages - pagesAttempted;
        const batch = queue.splice(0, Math.min(CRAWL_CONCURRENCY, remaining)).filter((url) => {
          if (visitedPages.has(url)) return false;
          visitedPages.add(url);
          return true;
        });
        if (!batch.length) continue;

        pagesAttempted += batch.length;

        await runWithConcurrency(batch, CRAWL_CONCURRENCY, async (pageUrl) => {
          try {
            const res = await safeFetch(pageUrl, {
              timeoutMs: 14_000,
              maxBytes: 4 * 1024 * 1024,
              referer: rawSeedUrl,
            });
            const ct = res.contentType.toLowerCase();
            if (ct && !ct.includes("html") && !ct.includes("xml")) return;

            const html = res.body.toString("utf8");
            const antiBot = detectAntiBotChallenge(html, res.status);
            if (antiBot) {
              if (warnings.length < 10) warnings.push(`${buildShortJobLabel(pageUrl)}: ${antiBot}`);
              return;
            }
            if (res.status < 200 || res.status >= 300) return;

            pagesCrawled++;
            const extracted = extractPropertiesFromHtml(html, res.url);
            allProperties.push(...extracted.properties);

            if (pagesAttempted + queue.length < maxPages * 2) {
              const discovered = discoverLinksFromHtml(extracted.$, res.url, origin);
              for (const link of [
                ...discovered.paginationLinks,
                ...discovered.priorityLinks.slice(0, 20),
              ]) {
                if (!visitedPages.has(link) && !queued.has(link) && queue.length < maxPages * 2) {
                  queued.add(link);
                  queue.push(link);
                }
              }
            }
          } catch (error) {
            if (warnings.length < 10) {
              warnings.push(
                `${buildShortJobLabel(pageUrl)}: ${error instanceof Error ? error.message : "Request failed."}`,
              );
            }
          }
        });
      }
    }
    // In "single" mode: do nothing more than seed page extraction above.
  } catch (error) {
    throw new Error(
      error instanceof Error
        ? `Failed to fetch website: ${error.message}`
        : "Failed to fetch website.",
    );
  }

  let merged = mergeAndDeduplicateProperties(allProperties);

  if (merged.length === 0) {
    warnings.push(
      "No structured property listings were detected. The site may render listings exclusively via client-side JavaScript or use a custom layout.",
    );
  }

  merged = merged.map((prop, index) => ({
    ...prop,
    tempId: `p-${index + 1}`,
    sourceUrl: stripEmptyQueryParams(prop.sourceUrl),
    currency: prop.currency ?? options.country.currencyCode,
    city: prop.city || options.country.capital,
  }));

  let imagesDownloaded = 0;
  let imagesFailed = 0;

  if (downloadMedia && merged.length > 0) {
    await runWithConcurrency(merged, MEDIA_CONCURRENCY, async (prop) => {
      const targets = prop.remoteImages.slice(0, MAX_IMAGES_PER_PROPERTY);
      const localPaths: string[] = [];
      for (const remoteUrl of targets) {
        const local = await downloadAndSaveImage(remoteUrl, prop.sourceUrl);
        if (local) {
          localPaths.push(local);
          imagesDownloaded++;
        } else {
          imagesFailed++;
        }
      }
      prop.localImages = localPaths;
      prop.images =
        localPaths.length > 0 ? localPaths : prop.remoteImages.slice(0, MAX_IMAGES_PER_PROPERTY);
    });
  }

  // Short non-URL job ID & compact human label
  const jobId = `job-${randomBytes(4).toString("hex")}`;
  const label = buildShortJobLabel(cleanSeedUrl);
  const job: ScrapeJob = {
    id: jobId,
    label,
    sourceUrl: cleanSeedUrl,
    crawlMode,
    filtered,
    countryCode: options.country.countryCode,
    countryName: options.country.name,
    currencyCode: options.country.currencyCode,
    jsonFile: `scraped-data/${jobId}.json`,
    createdAt: new Date().toISOString(),
    stats: {
      pagesCrawled,
      pagesAttempted,
      propertiesFound: merged.length,
      imagesDownloaded,
      imagesFailed,
      sitemapUrlsFound,
      warnings,
      durationMs: Date.now() - startedAt,
    },
    properties: merged,
    importedAt: null,
    importSummary: null,
  };

  await saveScrapeJob(job);
  return job;
}
