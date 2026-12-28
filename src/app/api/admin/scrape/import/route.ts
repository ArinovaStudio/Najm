import { z } from "zod";
import { guard } from "@/lib/admin-guard";
import { resolveCountryInput } from "@/lib/scraper/country-helper";
import { importScrapedProperties } from "@/lib/scraper/importer";
import { loadScrapeJob } from "@/lib/scraper/storage";
import type { ScrapedProperty } from "@/lib/scraper/types";

export const runtime = "nodejs";
export const maxDuration = 120;

const scrapedPropertySchema = z.object({
  tempId: z.string().min(1).max(100),
  sourceUrl: z.string().min(1).max(2000),
  title: z.string().min(1).max(250),
  short: z.string().max(500).default(""),
  description: z.string().max(20000).default(""),
  price: z.number().nonnegative().nullable().default(null),
  priceOnCall: z.boolean().optional(),
  priceLabel: z.string().max(120).optional(),
  currency: z.string().max(10).nullable().default(null),
  listingType: z.enum(["Sale", "Rent"]).default("Sale"),
  propertyType: z.string().max(100).default("Villa"),
  status: z.enum(["Ready", "Off-plan"]).default("Ready"),
  city: z.string().max(120).default(""),
  district: z.string().max(150).default(""),
  address: z.string().max(300).default(""),
  beds: z.number().int().nonnegative().nullable().default(null),
  baths: z.number().int().nonnegative().nullable().default(null),
  areaSqm: z.number().nonnegative().nullable().default(null),
  areaRaw: z.string().max(100).nullable().default(null),
  plotSqm: z.number().nonnegative().nullable().default(null),
  parking: z.number().int().nonnegative().nullable().default(null),
  yearBuilt: z.number().int().min(1800).max(2200).nullable().default(null),
  furnishing: z.string().max(80).default(""),
  developer: z.string().max(160).default(""),
  amenities: z.array(z.string().max(100)).max(60).default([]),
  latitude: z.number().min(-90).max(90).nullable().default(null),
  longitude: z.number().min(-180).max(180).nullable().default(null),
  images: z.array(z.string().max(2000)).max(50).default([]),
  remoteImages: z.array(z.string().max(2000)).max(50).default([]),
  localImages: z.array(z.string().max(2000)).max(50).default([]),
  videos: z.array(z.string().max(2000)).max(10).default([]),
  agentName: z.string().max(160).default(""),
  agentPhone: z.string().max(80).default(""),
  extractionSource: z
    .enum(["json-ld", "embedded-json", "html-detail", "html-card"])
    .default("html-detail"),
});

const importSchema = z.object({
  jobId: z.string().min(4).max(100).optional(),
  country: z.string().trim().min(1).max(120).optional(),
  countryCode: z.string().trim().min(2).max(120).optional(),
  selectedIds: z.array(z.string().min(1)).optional(),
  properties: z.array(scrapedPropertySchema).max(500).optional(),
  publishStatus: z.enum(["DRAFT", "LIVE"]).default("DRAFT"),
  convertCurrency: z.boolean().default(true),
  updateExisting: z.boolean().default(true),
  downloadMissingMedia: z.boolean().default(true),
});

export async function POST(request: Request) {
  const { error, session } = await guard(["ADMIN"]);
  if (error || !session?.user)
    return error ?? Response.json({ error: "Unauthorized." }, { status: 401 });

  const body: unknown = await request.json().catch(() => null);
  const parsed = importSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        error: parsed.error.issues[0]?.message ?? "Invalid import request payload.",
        issues: parsed.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      },
      { status: 400 },
    );
  }

  let propertiesToImport: ScrapedProperty[] = [];
  let fallbackCountry = "";

  if (parsed.data.jobId) {
    const job = await loadScrapeJob(parsed.data.jobId);
    if (!job) {
      return Response.json(
        { error: "Scraped JSON file was not found. Re-run the scrape and try again." },
        { status: 404 },
      );
    }
    propertiesToImport = job.properties;
    fallbackCountry = job.countryCode;
  } else if (parsed.data.properties && parsed.data.properties.length > 0) {
    propertiesToImport = parsed.data.properties;
  } else {
    return Response.json(
      { error: "Provide a scrape jobId or a list of properties to import." },
      { status: 400 },
    );
  }

  const countryQuery = parsed.data.countryCode || parsed.data.country || fallbackCountry;
  const countryInfo = resolveCountryInput(countryQuery);
  if (!countryInfo) {
    return Response.json(
      {
        error:
          "Could not recognize the target country. Select a country or pass a valid ISO code / name.",
      },
      { status: 400 },
    );
  }

  if (parsed.data.selectedIds && parsed.data.selectedIds.length > 0) {
    const allowed = new Set(parsed.data.selectedIds);
    propertiesToImport = propertiesToImport.filter((prop) => allowed.has(prop.tempId));
  }

  if (propertiesToImport.length === 0) {
    return Response.json({ error: "Select at least one property to import." }, { status: 400 });
  }

  try {
    const summary = await importScrapedProperties({
      ownerId: session.user.id,
      countryInfo,
      properties: propertiesToImport,
      ...(parsed.data.jobId ? { jobId: parsed.data.jobId } : {}),
      publishStatus: parsed.data.publishStatus,
      convertCurrency: parsed.data.convertCurrency,
      updateExisting: parsed.data.updateExisting,
      downloadMissingMedia: parsed.data.downloadMissingMedia,
    });
    return Response.json(summary, { headers: { "Cache-Control": "no-store" } });
  } catch (cause) {
    console.error("Import scraped properties failed:", cause);
    return Response.json(
      {
        error: cause instanceof Error ? cause.message : "Could not import scraped properties.",
      },
      { status: 500 },
    );
  }
}
