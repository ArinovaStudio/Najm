import { Prisma, type ListingType, type PropertyCategory } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { encodeAmenity } from "@/lib/property-amenities";
import { slugify } from "@/lib/slug";
import type { ResolvedCountryInfo } from "./country-helper";
import { getExchangeRate, normalizeCurrencyCode } from "./currency";
import { downloadAndSaveImage, loadScrapeJob, saveScrapeJob } from "./storage";
import type { ImportItemResult, ImportSummary, ScrapedProperty } from "./types";

export type ImportOptions = {
  ownerId: string;
  countryInfo: ResolvedCountryInfo;
  properties: ScrapedProperty[];
  jobId?: string;
  publishStatus?: "DRAFT" | "LIVE";
  convertCurrency?: boolean;
  updateExisting?: boolean;
  downloadMissingMedia?: boolean;
};

function mapCategory(propertyType: string): PropertyCategory {
  const lower = propertyType.toLowerCase();
  if (
    /commercial|office|shop|showroom|warehouse|industrial|business\s*center|restaurant|cafe|co-?working/.test(
      lower,
    )
  ) {
    return "COMMERCIAL";
  }
  if (/land|plot/.test(lower)) return "LAND";
  return "RESIDENTIAL";
}

function mapListingType(listingType: "Sale" | "Rent"): ListingType {
  return listingType === "Rent" ? "RENT" : "SALE";
}

async function ensureCountry(countryInfo: ResolvedCountryInfo) {
  const existing = await prisma.country.findFirst({
    where: {
      OR: [
        { countryCode: countryInfo.countryCode },
        { name: { equals: countryInfo.name, mode: "insensitive" } },
      ],
    },
  });

  if (existing) {
    return { country: existing, created: false };
  }

  const created = await prisma.country.create({
    data: {
      name: countryInfo.name,
      countryCode: countryInfo.countryCode,
      currencyCode: countryInfo.currencyCode,
      image: null,
      featured: false,
    },
  });

  return { country: created, created: true };
}

async function ensureCity(countryId: string, rawCityName: string, fallbackName: string) {
  const cityName = (rawCityName.trim() || fallbackName.trim() || "Main City").slice(0, 120);
  const existing = await prisma.city.findFirst({
    where: {
      countryId,
      name: { equals: cityName, mode: "insensitive" },
    },
  });
  if (existing) return existing;

  return prisma.city.create({
    data: {
      name: cityName,
      countryId,
      image: null,
      featured: false,
    },
  });
}

async function ensureLocation(
  countryId: string,
  countryCode: string,
  cityId: string,
  cityName: string,
) {
  const existingInCity = await prisma.location.findFirst({
    where: { countryId, cityId },
    orderBy: { sortOrder: "asc" },
  });
  if (existingInCity) return existingInCity;

  const baseName = cityName.trim().slice(0, 110) || "Location";
  const conflict = await prisma.location.findFirst({
    where: { name: { equals: baseName, mode: "insensitive" } },
  });

  if (conflict) {
    if (conflict.countryId === countryId && conflict.cityId === cityId) return conflict;
    // Disambiguate globally unique Location.name when another country already uses it
    const disambiguated = `${baseName} (${countryCode})`.slice(0, 120);
    const secondConflict = await prisma.location.findFirst({
      where: { name: { equals: disambiguated, mode: "insensitive" } },
    });
    if (secondConflict) return secondConflict;

    return prisma.location.create({
      data: {
        name: disambiguated,
        countryId,
        cityId,
        featured: false,
        sortOrder: await prisma.location.count(),
      },
    });
  }

  return prisma.location.create({
    data: {
      name: baseName,
      countryId,
      cityId,
      featured: false,
      sortOrder: await prisma.location.count(),
    },
  });
}

export async function importScrapedProperties(options: ImportOptions): Promise<ImportSummary> {
  const publishStatus = options.publishStatus ?? "DRAFT";
  const convertCurrency = options.convertCurrency ?? true;
  const updateExisting = options.updateExisting ?? true;
  const downloadMissingMedia = options.downloadMissingMedia ?? true;

  const { country, created: countryCreated } = await ensureCountry(options.countryInfo);

  // Cache cities, locations, and exchange rates per batch to minimize round-trips
  const cityCache = new Map<string, Awaited<ReturnType<typeof ensureCity>>>();
  const locationCache = new Map<string, Awaited<ReturnType<typeof ensureLocation>>>();
  const rateCache = new Map<string, number | null>();

  const results: ImportItemResult[] = [];
  let createdCount = 0;
  let updatedCount = 0;
  let skippedCount = 0;
  let failedCount = 0;

  for (const prop of options.properties) {
    try {
      const title = prop.title.trim().slice(0, 200);
      if (!title) {
        skippedCount++;
        results.push({
          tempId: prop.tempId,
          title: "(Untitled)",
          status: "skipped",
          error: "Missing property title.",
        });
        continue;
      }

      const cityKey = (
        prop.city.trim() ||
        options.countryInfo.capital ||
        country.name
      ).toLowerCase();
      let city = cityCache.get(cityKey);
      if (!city) {
        city = await ensureCity(country.id, prop.city, options.countryInfo.capital || country.name);
        cityCache.set(cityKey, city);
      }

      let location = locationCache.get(city.id);
      if (!location) {
        location = await ensureLocation(country.id, country.countryCode, city.id, city.name);
        locationCache.set(city.id, location);
      }

      // Compute price in target country currency
      const sourceCurrency = normalizeCurrencyCode(prop.currency) ?? country.currencyCode;
      const isOnCall = Boolean(prop.priceOnCall) || !(prop.price != null && prop.price > 0);
      let finalPrice =
        !isOnCall && prop.price != null && prop.price > 0 ? Math.round(prop.price) : 0;
      let convertedFrom: ImportItemResult["convertedFrom"];

      if (
        finalPrice > 0 &&
        convertCurrency &&
        sourceCurrency &&
        sourceCurrency !== country.currencyCode
      ) {
        const pairKey = `${sourceCurrency}->${country.currencyCode}`;
        let rate = rateCache.get(pairKey);
        if (rate === undefined) {
          rate = await getExchangeRate(sourceCurrency, country.currencyCode);
          rateCache.set(pairKey, rate);
        }
        if (rate != null && rate > 0) {
          convertedFrom = {
            amount: finalPrice,
            currency: sourceCurrency,
            rate,
          };
          finalPrice = Math.max(1, Math.round(finalPrice * rate));
        }
      }

      // Ensure images are saved locally when possible (so admin edits/site always load fast)
      const finalImages: string[] = [];
      const sourceImages = prop.images.length > 0 ? prop.images : prop.remoteImages;
      for (const img of sourceImages.slice(0, 15)) {
        if (img.startsWith("/properties/uploads/")) {
          if (!finalImages.includes(img)) finalImages.push(img);
        } else if (downloadMissingMedia && /^https?:\/\//i.test(img)) {
          const saved = await downloadAndSaveImage(img, prop.sourceUrl);
          const chosen = saved ?? img;
          if (!finalImages.includes(chosen)) finalImages.push(chosen);
        } else if (/^https?:\/\//i.test(img) && !finalImages.includes(img)) {
          finalImages.push(img);
        }
      }

      // Check for existing listing from same source URL
      const baseSlug = `${slugify(title, "property").slice(0, 60)}-${country.countryCode.toLowerCase()}`;
      const existingBySlug = await prisma.listing.findFirst({
        where: {
          OR: [
            { slug: baseSlug },
            {
              details: {
                path: ["sourceUrl"],
                equals: prop.sourceUrl,
              },
            },
          ],
        },
        select: { id: true, slug: true },
      });

      if (existingBySlug && !updateExisting) {
        skippedCount++;
        results.push({
          tempId: prop.tempId,
          title,
          status: "skipped",
          listingSlug: existingBySlug.slug,
        });
        continue;
      }

      const finalSlug = existingBySlug?.slug ?? (await resolveUniqueSlug(baseSlug));

      const detailsPayload: Record<string, unknown> = {
        short: prop.short || prop.description.slice(0, 200),
        plot: prop.plotSqm ?? 0,
        floors: "",
        parking: prop.parking ?? 0,
        furnishing: prop.furnishing || "",
        facing: "",
        developer: prop.developer || "",
        deed: "",
        lat: prop.latitude ?? 0,
        lng: prop.longitude ?? 0,
        serviceCharge: 0,
        handover: "",
        video: prop.videos[0] ?? "",
        state: prop.listingType,
        rooms: [],
        nearby: [],
        plan: [],
        paymentPlan: [],
        features: [],
        agentName: prop.agentName || "",
        agentPhone: prop.agentPhone || "",
        seoTitle: title.slice(0, 160),
        seoDescription: (prop.short || prop.description).slice(0, 300),
        sourceUrl: prop.sourceUrl,
        scrapedAt: new Date().toISOString(),
        extractionSource: prop.extractionSource,
        ...(isOnCall
          ? {
              priceOnCall: true,
              priceLabel: prop.priceLabel?.trim() || "Get best price on call",
            }
          : { priceOnCall: false }),
        ...(convertedFrom
          ? {
              originalPrice: convertedFrom.amount,
              originalCurrency: convertedFrom.currency,
              exchangeRate: convertedFrom.rate,
            }
          : {}),
      };

      const listingData = {
        ownerId: options.ownerId,
        slug: finalSlug,
        title,
        description: prop.description || prop.short || title,
        listingType: mapListingType(prop.listingType),
        category: mapCategory(prop.propertyType),
        propertyType: prop.propertyType || "Villa",
        price: BigInt(finalPrice),
        currencyCode: country.currencyCode,
        bedrooms: prop.beds ?? 0,
        bathrooms: prop.baths ?? 0,
        furnished: prop.furnishing.toLowerCase().includes("furnished"),
        yearBuilt: prop.yearBuilt ?? new Date().getFullYear(),
        areaSqm: prop.areaSqm ?? null,
        addressLine: prop.address || null,
        locality: prop.district || city.name,
        city: city.name,
        locationId: location.id,
        state: country.name,
        latitude: prop.latitude ?? null,
        longitude: prop.longitude ?? null,
        isOffPlan: prop.status === "Off-plan",
        badge: (prop.short || "").slice(0, 200) || null,
        amenities: prop.amenities
          .slice(0, 40)
          .map((name) => encodeAmenity({ name, icon: "sparkles" })),
        details: detailsPayload as Prisma.InputJsonValue,
        status: publishStatus,
        publishedAt: publishStatus === "LIVE" ? new Date() : null,
      };

      const savedListing = await prisma.$transaction(async (tx) => {
        const listing = existingBySlug
          ? await tx.listing.update({ where: { id: existingBySlug.id }, data: listingData })
          : await tx.listing.create({ data: listingData });

        await tx.listingMedia.deleteMany({ where: { listingId: listing.id } });
        const mediaRows = [
          ...finalImages.map((url, position) => ({
            listingId: listing.id,
            kind: "IMAGE" as const,
            externalUrl: url,
            position,
            isCover: position === 0,
            status: "READY" as const,
          })),
          ...prop.videos.slice(0, 3).map((videoUrl, idx) => ({
            listingId: listing.id,
            kind: videoUrl.startsWith("/") ? ("VIDEO_UPLOAD" as const) : ("VIDEO_LINK" as const),
            externalUrl: videoUrl,
            position: finalImages.length + idx,
            isCover: false,
            status: "READY" as const,
          })),
        ];
        if (mediaRows.length > 0) {
          await tx.listingMedia.createMany({ data: mediaRows });
        }

        return listing;
      });

      if (existingBySlug) updatedCount++;
      else createdCount++;

      results.push({
        tempId: prop.tempId,
        title,
        status: existingBySlug ? "updated" : "created",
        listingSlug: savedListing.slug,
        listingStatus: publishStatus,
        ...(convertedFrom ? { convertedFrom } : {}),
      });
    } catch (cause) {
      failedCount++;
      results.push({
        tempId: prop.tempId,
        title: prop.title || "(Untitled)",
        status: "failed",
        error: cause instanceof Error ? cause.message : "Failed to save property.",
      });
    }
  }

  const summary: ImportSummary = {
    importedAt: new Date().toISOString(),
    country: {
      id: country.id,
      name: country.name,
      countryCode: country.countryCode,
      currencyCode: country.currencyCode,
      created: countryCreated,
    },
    publishStatus,
    convertCurrency,
    createdCount,
    updatedCount,
    skippedCount,
    failedCount,
    results,
  };

  if (options.jobId) {
    const job = await loadScrapeJob(options.jobId);
    if (job) {
      job.importedAt = summary.importedAt;
      job.importSummary = summary;
      await saveScrapeJob(job);
    }
  }

  return summary;
}

async function resolveUniqueSlug(baseSlug: string): Promise<string> {
  const cleanBase = baseSlug.slice(0, 140) || `property-${Date.now()}`;
  let candidate = cleanBase;
  let counter = 2;
  while (await prisma.listing.findUnique({ where: { slug: candidate }, select: { id: true } })) {
    candidate = `${cleanBase}-${counter++}`;
  }
  return candidate;
}
