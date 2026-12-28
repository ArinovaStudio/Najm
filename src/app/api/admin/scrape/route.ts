import { readFile } from "node:fs/promises";
import { z } from "zod";
import { guard } from "@/lib/admin-guard";
import { resolveCountryInput } from "@/lib/scraper/country-helper";
import { runPropertyCrawl } from "@/lib/scraper/crawler";
import {
  assertValidJobId,
  deleteScrapeJob,
  jobJsonPath,
  listScrapeJobs,
  loadScrapeJob,
} from "@/lib/scraper/storage";

export const runtime = "nodejs";
export const maxDuration = 120;

const scrapeRequestSchema = z.object({
  url: z
    .string()
    .trim()
    .min(1, "Enter a website URL to scrape.")
    .max(2000)
    .transform((raw) => (/^https?:\/\//i.test(raw) ? raw : `https://${raw}`)),
  country: z.string().trim().min(1, "Select or enter a country.").max(120).optional(),
  countryCode: z.string().trim().min(2).max(120).optional(),
  maxPages: z.coerce.number().int().min(1).max(100).default(25),
  mode: z.enum(["exact", "single", "site"]).default("exact"),
  downloadMedia: z.boolean().default(true),
  followSitemap: z.boolean().default(false),
});

export async function GET(request: Request) {
  const { error } = await guard(["ADMIN"]);
  if (error) return error;

  const url = new URL(request.url);
  const id = url.searchParams.get("id");
  const download = url.searchParams.get("download") === "1";

  if (!id) {
    const jobs = await listScrapeJobs();
    return Response.json({ jobs }, { headers: { "Cache-Control": "no-store" } });
  }

  try {
    const safeId = assertValidJobId(id);
    if (download) {
      const raw = await readFile(jobJsonPath(safeId), "utf8");
      return new Response(raw, {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition": `attachment; filename="${safeId}.json"`,
          "Cache-Control": "no-store",
        },
      });
    }
    const job = await loadScrapeJob(safeId);
    if (!job) {
      return Response.json({ error: "Scraped JSON file not found." }, { status: 404 });
    }
    return Response.json(job, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Invalid scrape job ID." }, { status: 400 });
  }
}

export async function POST(request: Request) {
  const { error } = await guard(["ADMIN"]);
  if (error) return error;

  const body: unknown = await request.json().catch(() => null);
  const parsed = scrapeRequestSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        error: parsed.error.issues[0]?.message ?? "Enter a valid website URL and country.",
      },
      { status: 400 },
    );
  }

  const countryQuery = parsed.data.countryCode || parsed.data.country || "";
  const country = resolveCountryInput(countryQuery);
  if (!country) {
    return Response.json(
      {
        error:
          "Could not recognize the entered country. Use a valid country name or ISO code (e.g., UAE, Saudi Arabia, US, GB, IN).",
      },
      { status: 400 },
    );
  }

  try {
    const job = await runPropertyCrawl({
      url: parsed.data.url,
      country,
      mode: parsed.data.mode,
      maxPages: parsed.data.maxPages,
      downloadMedia: parsed.data.downloadMedia,
      followSitemap: parsed.data.followSitemap,
    });
    return Response.json(job, { headers: { "Cache-Control": "no-store" } });
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : "Could not crawl this website.";
    console.error("Scrape failed:", cause);
    return Response.json({ error: message }, { status: 502 });
  }
}

const patchPriceSchema = z.object({
  jobId: z.string().min(4).max(100),
  tempIds: z.array(z.string().min(1).max(100)).min(1).max(500),
  price: z.number().nonnegative().nullable().optional(),
  priceOnCall: z.boolean().optional(),
  priceLabel: z.string().trim().max(120).optional(),
});

export async function PATCH(request: Request) {
  const { error } = await guard(["ADMIN"]);
  if (error) return error;

  const parsed = patchPriceSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid price update." },
      { status: 400 },
    );
  }

  try {
    const safeId = assertValidJobId(parsed.data.jobId);
    const job = await loadScrapeJob(safeId);
    if (!job) {
      return Response.json({ error: "Scraped JSON file not found." }, { status: 404 });
    }

    const targets = new Set(parsed.data.tempIds);
    let updatedCount = 0;

    job.properties = job.properties.map((prop) => {
      if (!targets.has(prop.tempId)) return prop;
      updatedCount++;
      if (parsed.data.priceOnCall) {
        return {
          ...prop,
          price: 0,
          priceOnCall: true,
          priceLabel: parsed.data.priceLabel || "Get best price on call",
        };
      }
      const nextPrice =
        parsed.data.price !== undefined && parsed.data.price !== null
          ? Math.round(parsed.data.price)
          : prop.price;
      const { priceOnCall: _drop1, priceLabel: _drop2, ...rest } = prop;
      return {
        ...rest,
        price: nextPrice,
        ...(nextPrice === 0 || nextPrice === null ? { priceOnCall: false } : {}),
      };
    });

    const { saveScrapeJob } = await import("@/lib/scraper/storage");
    await saveScrapeJob(job);

    return Response.json(
      { updatedCount, properties: job.properties },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return Response.json({ error: "Could not update scraped property prices." }, { status: 400 });
  }
}

export async function DELETE(request: Request) {
  const { error } = await guard(["ADMIN"]);
  if (error) return error;

  const id = new URL(request.url).searchParams.get("id");
  if (!id) {
    return Response.json({ error: "A scrape job ID is required." }, { status: 400 });
  }

  try {
    assertValidJobId(id);
    const deleted = await deleteScrapeJob(id);
    if (!deleted) {
      return Response.json({ error: "Scraped JSON file not found." }, { status: 404 });
    }
    return new Response(null, { status: 204 });
  } catch {
    return Response.json({ error: "Invalid scrape job ID." }, { status: 400 });
  }
}
