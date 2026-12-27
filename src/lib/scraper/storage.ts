import { createHash } from "node:crypto";
import { access, mkdir, readdir, readFile, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { buildShortJobLabel, hasFilterQueryParams, safeFetch } from "./url-safety";
import type { ScrapeJob, ScrapeJobSummary } from "./types";

const SCRAPED_DIR = join(process.cwd(), "scraped-data");
const UPLOADS_DIR = join(process.cwd(), "public", "properties", "uploads");
const SAFE_JOB_ID = /^[a-z0-9][a-z0-9_-]{3,80}$/i;
const MAX_IMAGE_BYTES = 12 * 1024 * 1024;
const MIN_IMAGE_BYTES = 512;

export function assertValidJobId(jobId: string): string {
  if (!SAFE_JOB_ID.test(jobId)) {
    throw new Error("Invalid scrape job ID.");
  }
  return jobId;
}

export function jobJsonPath(jobId: string): string {
  return join(SCRAPED_DIR, `${assertValidJobId(jobId)}.json`);
}

export async function saveScrapeJob(job: ScrapeJob): Promise<void> {
  await mkdir(SCRAPED_DIR, { recursive: true });
  await writeFile(jobJsonPath(job.id), JSON.stringify(job, null, 2), "utf8");
}

export async function loadScrapeJob(jobId: string): Promise<ScrapeJob | null> {
  try {
    const raw = await readFile(jobJsonPath(jobId), "utf8");
    return JSON.parse(raw) as ScrapeJob;
  } catch {
    return null;
  }
}

export async function deleteScrapeJob(jobId: string): Promise<boolean> {
  try {
    await unlink(jobJsonPath(jobId));
    return true;
  } catch {
    return false;
  }
}

export async function listScrapeJobs(): Promise<ScrapeJobSummary[]> {
  let files: string[];
  try {
    files = await readdir(SCRAPED_DIR);
  } catch {
    return [];
  }

  const summaries: ScrapeJobSummary[] = [];
  for (const file of files) {
    if (!file.endsWith(".json")) continue;
    const id = file.slice(0, -5);
    if (!SAFE_JOB_ID.test(id)) continue;
    try {
      const raw = await readFile(join(SCRAPED_DIR, file), "utf8");
      const job = JSON.parse(raw) as ScrapeJob;
      const importedCount = job.importSummary
        ? job.importSummary.createdCount + job.importSummary.updatedCount
        : 0;
      summaries.push({
        id: job.id,
        label: job.label || buildShortJobLabel(job.sourceUrl),
        sourceUrl: job.sourceUrl,
        crawlMode: job.crawlMode ?? "exact",
        filtered: job.filtered ?? hasFilterQueryParams(job.sourceUrl),
        countryCode: job.countryCode,
        countryName: job.countryName,
        currencyCode: job.currencyCode,
        jsonFile: job.jsonFile,
        createdAt: job.createdAt,
        propertiesFound: job.stats.propertiesFound,
        pagesCrawled: job.stats.pagesCrawled,
        imagesDownloaded: job.stats.imagesDownloaded,
        importedAt: job.importedAt ?? null,
        importedCount,
      });
    } catch {
      // Skip malformed files
    }
  }

  return summaries.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

async function fileExists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

/**
 * Downloads a remote image, validates/converts it to WebP via sharp,
 * and saves it under public/properties/uploads/ (deduplicated by URL hash).
 */
export async function downloadAndSaveImage(
  imageUrl: string,
  referer?: string,
): Promise<string | null> {
  if (imageUrl.startsWith("/properties/uploads/")) return imageUrl;
  if (!/^https?:\/\//i.test(imageUrl)) return null;

  const hash = createHash("sha1").update(imageUrl).digest("hex").slice(0, 20);
  const filename = `scraped-${hash}.webp`;
  const targetPath = join(UPLOADS_DIR, filename);
  const publicUrl = `/properties/uploads/${filename}`;

  await mkdir(UPLOADS_DIR, { recursive: true });
  if (await fileExists(targetPath)) {
    return publicUrl;
  }

  try {
    const fetchResult = await safeFetch(imageUrl, {
      timeoutMs: 12_000,
      maxBytes: MAX_IMAGE_BYTES,
      maxRedirects: 4,
      accept: "image/avif,image/webp,image/png,image/jpeg,*/*;q=0.5",
      ...(referer ? { referer } : {}),
    });

    if (fetchResult.status < 200 || fetchResult.status >= 300) return null;
    if (fetchResult.body.length < MIN_IMAGE_BYTES) return null;

    const ct = fetchResult.contentType.toLowerCase();
    if (ct && !ct.startsWith("image/") && !ct.includes("octet-stream")) {
      return null;
    }
    if (ct.includes("svg")) return null;

    const metadata = await sharp(fetchResult.body).metadata();
    // Skip tiny icons / tracking pixels
    if ((metadata.width && metadata.width < 120) || (metadata.height && metadata.height < 90)) {
      return null;
    }

    const webp = await sharp(fetchResult.body)
      .rotate()
      .resize({ width: 1600, withoutEnlargement: true })
      .webp({ quality: 78 })
      .toBuffer();

    await writeFile(targetPath, webp);
    return publicUrl;
  } catch {
    return null;
  }
}

export async function runWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let cursor = 0;
  const count = Math.min(Math.max(1, limit), items.length);

  await Promise.all(
    Array.from({ length: count }, async () => {
      while (cursor < items.length) {
        const current = cursor++;
        const item = items[current];
        if (item !== undefined) {
          results[current] = await worker(item, current);
        }
      }
    }),
  );

  return results;
}
