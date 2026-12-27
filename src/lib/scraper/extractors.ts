import { load, type CheerioAPI } from "cheerio";
import type { Element } from "domhandler";
import { normalizeCurrencyCode, parsePriceText } from "./currency";
import { normalizeUrl } from "./url-safety";
import type { ScrapedExtractionSource, ScrapedProperty } from "./types";

const IGNORED_IMAGE_PATTERNS = [
  /logo/i,
  /favicon/i,
  /sprite/i,
  /icon[-_./]/i,
  /badge/i,
  /avatar/i,
  /placeholder/i,
  /blank\./i,
  /pixel/i,
  /spacer/i,
  /loader/i,
  /spinner/i,
  /arrow/i,
  /chevron/i,
  /social/i,
  /facebook|twitter|instagram|linkedin|youtube|whatsapp|tiktok/i,
  /\.svg(\?|$)/i,
  /\.ico(\?|$)/i,
  /1x1/i,
  /data:image/i,
];

const PROPERTY_URL_PATTERN =
  /\/(propert(y|ies)|listing(s)?|villa(s)?|apartment(s)?|flat(s)?|penthouse(s)?|townhouse(s)?|duplex|studio|house(s)?|home(s)?|residence(s)?|estate(s)?|project(s)?|development(s)?|unit(s)?|office(s)?|commercial|land|plot(s)?|buy|rent|sale|for-sale|for-rent|to-rent|to-buy|detail(s)?|p|real-estate)(\/|$|-)/i;

const SKIP_URL_PATTERN =
  /\/(login|signin|sign-in|signup|sign-up|register|logout|account|profile|cart|checkout|privacy|terms|cookie|policy|faq|contact|about|career(s)?|job(s)?|press|media-kit|sitemap|feed|rss|wp-json|wp-admin|wp-content|cdn-cgi|tag|author|category\/news|blog|news|article(s)?|guide(s)?)(\/|$|\?)/i;

const NON_HTML_EXT =
  /\.(jpg|jpeg|png|webp|gif|svg|ico|pdf|zip|rar|mp4|mov|webm|mp3|css|js|json|xml|woff|woff2|ttf|eot|csv|doc|docx|xls|xlsx)(\?|$)/i;

function cleanText(raw: string | null | undefined, maxLen = 4000): string {
  if (!raw) return "";
  return raw
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

function isUsefulImageUrl(raw: string | null | undefined, baseUrl: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith("data:")) return null;
  if (IGNORED_IMAGE_PATTERNS.some((pattern) => pattern.test(trimmed))) return null;
  const normalized = normalizeUrl(trimmed, baseUrl);
  if (!normalized) return null;
  if (IGNORED_IMAGE_PATTERNS.some((pattern) => pattern.test(normalized))) return null;
  return normalized;
}

function pickBestSrcset(srcset: string | undefined): string | null {
  if (!srcset) return null;
  const candidates = srcset
    .split(",")
    .map((part) => part.trim().split(/\s+/))
    .map(([url, descriptor]) => {
      if (!url) return null;
      let score = 1;
      if (descriptor?.endsWith("w")) score = Number.parseFloat(descriptor) || 1;
      else if (descriptor?.endsWith("x")) score = (Number.parseFloat(descriptor) || 1) * 1000;
      return { url, score };
    })
    .filter((item): item is { url: string; score: number } => item !== null)
    .sort((a, b) => b.score - a.score);
  return candidates[0]?.url ?? null;
}

function parseAreaToSqm(raw: string | null | undefined): {
  sqm: number | null;
  raw: string | null;
} {
  if (!raw) return { sqm: null, raw: null };
  const cleaned = cleanText(raw, 12_000);
  const match = cleaned.match(
    /(\d{1,3}(?:,\d{3})*(?:\.\d+)?|\d+(?:\.\d+)?)\s*(sq\.?\s*ft\.?|sqft|ft2|ft²|square\s*feet|sq\.?\s*m\.?|sqm|m2|m²|square\s*met(?:er|re)s?|acres?|hectares?|ha)(?![a-z0-9])/i,
  );
  if (!match?.[1] || !match[2]) return { sqm: null, raw: null };
  const value = Number.parseFloat(match[1].replace(/,/g, ""));
  if (!Number.isFinite(value) || value <= 0) return { sqm: null, raw: null };
  const unit = match[2].toLowerCase();
  let sqm = value;
  if (/ft|feet/.test(unit)) sqm = value * 0.092903;
  else if (/acre/.test(unit)) sqm = value * 4046.86;
  else if (/hectare|^ha$/.test(unit)) sqm = value * 10000;
  const rounded = Math.round(sqm);
  if (rounded <= 0 || rounded > 50_000_000) return { sqm: null, raw: null };
  return { sqm: rounded, raw: match[0] };
}

function parseFirstInt(raw: string | null | undefined, regex: RegExp, max = 200): number | null {
  if (!raw) return null;
  const match = raw.match(regex);
  const numStr = match?.[1] ?? match?.[2];
  if (!numStr) return null;
  const value = Number.parseInt(numStr, 10);
  if (!Number.isFinite(value) || value < 0 || value > max) return null;
  return value;
}

function normalizePropertyType(raw: string): string {
  const lower = raw.toLowerCase();
  if (/penthouse/.test(lower)) return "Penthouse";
  if (/townhouse|town\s*house|row\s*house/.test(lower)) return "Townhouse";
  if (/villa|mansion|chalet|bungalow|palace|independent\s*house/.test(lower)) return "Villa";
  if (/duplex/.test(lower)) return "Duplex";
  if (/studio/.test(lower)) return "Studio Apartment";
  if (
    /office|warehouse|showroom|shop|retail|commercial|industrial|business\s*cent|restaurant|cafe|co-?working/.test(
      lower,
    )
  ) {
    return "Commercial";
  }
  if (/land|plot/.test(lower)) return "Land";
  if (/apartment|flat|condo|residence|loft|suite/.test(lower)) return "Apartment";
  return "Villa";
}

function detectListingType(text: string): "Sale" | "Rent" {
  const lower = text.toLowerCase();
  if (
    /\b(for\s+rent|to\s+rent|to\s+let|rental|lease|per\s+month|\/mo\b|\/month\b|\/yr\b|\/year\b|annual\s+rent|monthly\s+rent|yearly)\b/.test(
      lower,
    )
  ) {
    if (!/\bfor\s+sale\b/.test(lower)) return "Rent";
  }
  return "Sale";
}

function detectStatus(text: string): "Ready" | "Off-plan" {
  const lower = text.toLowerCase();
  if (
    /\b(off[- ]?plan|under\s+construction|pre[- ]?launch|upcoming|handover\s+202[6-9]|handover\s+203\d|q[1-4]\s*202[6-9]|q[1-4]\s*203\d)\b/.test(
      lower,
    )
  ) {
    return "Off-plan";
  }
  return "Ready";
}

function toSafeNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const cleaned = value.replace(/,/g, "").trim();
    const parsed = Number.parseFloat(cleaned);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function extractImagesFromUnknown(value: unknown, baseUrl: string, limit = 20): string[] {
  const results: string[] = [];
  const push = (candidate: unknown) => {
    if (results.length >= limit) return;
    if (typeof candidate === "string") {
      const normalized = isUsefulImageUrl(candidate, baseUrl);
      if (normalized && !results.includes(normalized)) results.push(normalized);
    } else if (isObjectRecord(candidate)) {
      const nested =
        candidate["url"] ??
        candidate["contentUrl"] ??
        candidate["src"] ??
        candidate["image"] ??
        candidate["original"] ??
        candidate["large"];
      if (typeof nested === "string") push(nested);
    }
  };
  if (Array.isArray(value)) {
    for (const item of value) push(item);
  } else {
    push(value);
  }
  return results;
}

function extractVideoUrlsFromUnknown(value: unknown, baseUrl: string): string[] {
  const out: string[] = [];
  const push = (raw: unknown) => {
    if (typeof raw !== "string") return;
    const normalized = normalizeUrl(raw, baseUrl);
    if (!normalized) return;
    if (
      /youtube\.com|youtu\.be|vimeo\.com|\.mp4(\?|$)|\.webm(\?|$)|\.mov(\?|$)/i.test(normalized)
    ) {
      if (!out.includes(normalized)) out.push(normalized);
    }
  };
  if (Array.isArray(value)) value.forEach(push);
  else push(value);
  return out;
}

function createDraftProperty(
  partial: Partial<ScrapedProperty> & {
    sourceUrl: string;
    title: string;
    extractionSource: ScrapedExtractionSource;
  },
): ScrapedProperty {
  const images = [...new Set(partial.remoteImages ?? partial.images ?? [])].slice(0, 20);
  const title = cleanText(partial.title, 200);
  const description = cleanText(partial.description ?? partial.short ?? "", 10_000);
  const short = cleanText(partial.short || (description ? description.slice(0, 200) : ""), 300);
  return {
    tempId: partial.tempId ?? "",
    sourceUrl: partial.sourceUrl,
    title,
    short,
    description,
    price: partial.price ?? null,
    currency: partial.currency ?? null,
    listingType: partial.listingType ?? "Sale",
    propertyType: partial.propertyType ?? "Villa",
    status: partial.status ?? "Ready",
    city: cleanText(partial.city ?? "", 100),
    district: cleanText(partial.district ?? "", 120),
    address: cleanText(partial.address ?? "", 240),
    beds: partial.beds ?? null,
    baths: partial.baths ?? null,
    areaSqm: partial.areaSqm ?? null,
    areaRaw: partial.areaRaw ?? null,
    plotSqm: partial.plotSqm ?? null,
    parking: partial.parking ?? null,
    yearBuilt: partial.yearBuilt ?? null,
    furnishing: cleanText(partial.furnishing ?? "", 80),
    developer: cleanText(partial.developer ?? "", 160),
    amenities: [
      ...new Set((partial.amenities ?? []).map((a) => cleanText(a, 80)).filter(Boolean)),
    ].slice(0, 40),
    latitude: partial.latitude ?? null,
    longitude: partial.longitude ?? null,
    images,
    remoteImages: images,
    localImages: partial.localImages ?? [],
    videos: [...new Set(partial.videos ?? [])].slice(0, 5),
    agentName: cleanText(partial.agentName ?? "", 120),
    agentPhone: cleanText(partial.agentPhone ?? "", 60),
    extractionSource: partial.extractionSource,
  };
}

function getSchemaTypes(node: Record<string, unknown>): string[] {
  const t = node["@type"];
  if (typeof t === "string") return [t.toLowerCase()];
  if (Array.isArray(t))
    return t.filter((v): v is string => typeof v === "string").map((v) => v.toLowerCase());
  return [];
}

const PROPERTY_SCHEMA_TYPES = [
  "realestatelisting",
  "singlefamilyresidence",
  "apartment",
  "house",
  "residence",
  "accommodation",
  "gatedresidencecommunity",
  "product",
  "offer",
];

function parseJsonLdProperty(
  node: Record<string, unknown>,
  pageUrl: string,
): ScrapedProperty | null {
  const types = getSchemaTypes(node);
  if (!types.some((t) => PROPERTY_SCHEMA_TYPES.includes(t))) return null;

  // Avoid generic non-property schema objects when @type is only "Offer" or "Product" without property clues
  const isStrictlyRealEstate = types.some((t) => t !== "product" && t !== "offer");
  const offers = isObjectRecord(node["offers"])
    ? node["offers"]
    : Array.isArray(node["offers"]) && isObjectRecord(node["offers"][0])
      ? node["offers"][0]
      : node;

  const rawName =
    typeof node["name"] === "string"
      ? node["name"]
      : typeof node["headline"] === "string"
        ? node["headline"]
        : "";
  const description = typeof node["description"] === "string" ? node["description"] : "";
  const hasBeds =
    node["numberOfBedrooms"] != null ||
    node["numberOfRooms"] != null ||
    node["numberOfBathroomsTotal"] != null;
  const hasFloorSize = node["floorSize"] != null;
  const rawPrice = offers["price"] ?? offers["lowPrice"] ?? node["price"];
  const priceText =
    typeof rawPrice === "string" ? rawPrice : typeof rawPrice === "number" ? String(rawPrice) : "";
  const parsedPrice = parsePriceText(priceText);
  const currency =
    normalizeCurrencyCode(
      typeof offers["priceCurrency"] === "string"
        ? offers["priceCurrency"]
        : typeof node["priceCurrency"] === "string"
          ? node["priceCurrency"]
          : null,
    ) ?? parsedPrice.currency;

  if (!rawName.trim()) return null;
  if (!isStrictlyRealEstate && !hasBeds && !hasFloorSize && !parsedPrice.amount) {
    return null;
  }

  // Filter out obviously non-property Product nodes
  if (!isStrictlyRealEstate && !hasBeds && !hasFloorSize) {
    const combined = `${rawName} ${description}`.toLowerCase();
    if (
      !/(villa|apartment|penthouse|townhouse|bedroom|bath|sqm|sqft|property|estate|residence|duplex|flat|office|plot|land)/.test(
        combined,
      )
    ) {
      return null;
    }
  }

  const addressNode = isObjectRecord(node["address"])
    ? node["address"]
    : isObjectRecord(node["contentLocation"]) && isObjectRecord(node["contentLocation"]["address"])
      ? node["contentLocation"]["address"]
      : null;
  const geoNode = isObjectRecord(node["geo"])
    ? node["geo"]
    : isObjectRecord(node["contentLocation"]) && isObjectRecord(node["contentLocation"]["geo"])
      ? node["contentLocation"]["geo"]
      : null;

  let areaSqm: number | null = null;
  let areaRaw: string | null = null;
  const floorSize = node["floorSize"];
  if (isObjectRecord(floorSize)) {
    const val = toSafeNumber(floorSize["value"]);
    const unit =
      typeof floorSize["unitText"] === "string"
        ? floorSize["unitText"]
        : typeof floorSize["unitCode"] === "string"
          ? floorSize["unitCode"]
          : "sqm";
    if (val && val > 0) {
      const parsedArea = parseAreaToSqm(`${val} ${unit}`);
      areaSqm = parsedArea.sqm ?? Math.round(/ft|ftk/i.test(unit) ? val * 0.092903 : val);
      areaRaw = `${val} ${unit}`;
    }
  } else if (typeof floorSize === "string" || typeof floorSize === "number") {
    const parsedArea = parseAreaToSqm(`${floorSize} sqm`);
    areaSqm = parsedArea.sqm;
    areaRaw = parsedArea.raw;
  }

  const amenities: string[] = [];
  if (Array.isArray(node["amenityFeature"])) {
    for (const item of node["amenityFeature"]) {
      if (isObjectRecord(item) && typeof item["name"] === "string") {
        amenities.push(item["name"]);
      } else if (typeof item === "string") {
        amenities.push(item);
      }
    }
  }

  const urlCandidate =
    typeof node["url"] === "string" ? (normalizeUrl(node["url"], pageUrl) ?? pageUrl) : pageUrl;

  const images = extractImagesFromUnknown(node["image"] ?? node["photo"], pageUrl);
  const videos = extractVideoUrlsFromUnknown(node["video"], pageUrl);

  const city =
    typeof addressNode?.["addressLocality"] === "string"
      ? addressNode["addressLocality"]
      : typeof addressNode?.["addressRegion"] === "string"
        ? addressNode["addressRegion"]
        : "";
  const street =
    typeof addressNode?.["streetAddress"] === "string" ? addressNode["streetAddress"] : "";
  const district = street.split(",")[0]?.trim() ?? "";

  const beds = toSafeNumber(node["numberOfBedrooms"] ?? node["numberOfRooms"]);
  const baths = toSafeNumber(node["numberOfBathroomsTotal"]);
  const yearBuilt = toSafeNumber(node["yearBuilt"]);
  const lat = toSafeNumber(geoNode?.["latitude"]);
  const lng = toSafeNumber(geoNode?.["longitude"]);

  const rawTypeHint = `${types.join(" ")} ${rawName} ${typeof node["category"] === "string" ? node["category"] : ""}`;
  const statusHint = `${rawName} ${description}`;
  const listingHint = `${rawName} ${typeof offers["businessFunction"] === "string" ? offers["businessFunction"] : ""} ${description}`;

  return createDraftProperty({
    sourceUrl: urlCandidate,
    title: rawName,
    description,
    price: parsedPrice.amount,
    currency,
    listingType: /lease|rent/i.test(listingHint) ? "Rent" : detectListingType(listingHint),
    propertyType: normalizePropertyType(rawTypeHint),
    status: detectStatus(statusHint),
    city,
    district,
    address: street,
    beds: beds != null && beds >= 0 ? Math.round(beds) : null,
    baths: baths != null && baths >= 0 ? Math.round(baths) : null,
    areaSqm,
    areaRaw,
    yearBuilt:
      yearBuilt != null && yearBuilt >= 1800 && yearBuilt <= 2200 ? Math.round(yearBuilt) : null,
    amenities,
    latitude: lat != null && lat >= -90 && lat <= 90 ? lat : null,
    longitude: lng != null && lng >= -180 && lng <= 180 ? lng : null,
    remoteImages: images,
    videos,
    extractionSource: "json-ld",
  });
}

function extractFromJsonLd($: CheerioAPI, pageUrl: string): ScrapedProperty[] {
  const properties: ScrapedProperty[] = [];
  const visit = (node: unknown, depth = 0) => {
    if (depth > 6 || !node) return;
    if (Array.isArray(node)) {
      for (const item of node) visit(item, depth + 1);
      return;
    }
    if (!isObjectRecord(node)) return;

    if (Array.isArray(node["@graph"])) {
      visit(node["@graph"], depth + 1);
    }

    const types = getSchemaTypes(node);
    if (types.includes("itemlist") && Array.isArray(node["itemListElement"])) {
      for (const entry of node["itemListElement"]) {
        if (isObjectRecord(entry) && entry["item"]) {
          visit(entry["item"], depth + 1);
        } else {
          visit(entry, depth + 1);
        }
      }
      return;
    }

    if (isObjectRecord(node["mainEntity"])) {
      const mainParsed = parseJsonLdProperty(node["mainEntity"], pageUrl);
      if (mainParsed) properties.push(mainParsed);
    }

    const parsed = parseJsonLdProperty(node, pageUrl);
    if (parsed) properties.push(parsed);
  };

  $('script[type="application/ld+json"]').each((_idx, el) => {
    const raw = $(el).html();
    if (!raw) return;
    try {
      const json: unknown = JSON.parse(raw.trim());
      visit(json);
    } catch {
      // Ignore malformed JSON-LD blocks
    }
  });

  return properties;
}

function looksLikeEmbeddedListing(obj: Record<string, unknown>): boolean {
  const title = obj["title"] ?? obj["name"] ?? obj["headline"];
  if (typeof title !== "string" || title.trim().length < 4 || title.trim().length > 180) {
    return false;
  }
  const hasPrice = obj["price"] != null || obj["askingPrice"] != null || obj["priceAmount"] != null;
  const hasSpecs =
    obj["bedrooms"] != null ||
    obj["beds"] != null ||
    obj["bathrooms"] != null ||
    obj["baths"] != null ||
    obj["area"] != null ||
    obj["areaSqm"] != null ||
    obj["areaSqft"] != null ||
    obj["sqft"] != null;
  const hasMedia =
    obj["images"] != null ||
    obj["image"] != null ||
    obj["photos"] != null ||
    obj["gallery"] != null ||
    obj["coverImage"] != null;
  const hasPlace =
    obj["city"] != null ||
    obj["district"] != null ||
    obj["location"] != null ||
    obj["address"] != null ||
    obj["neighborhood"] != null ||
    obj["locality"] != null;

  return (hasPrice && (hasSpecs || hasMedia || hasPlace)) || (hasSpecs && hasMedia && hasPlace);
}

function extractFromEmbeddedJson($: CheerioAPI, pageUrl: string): ScrapedProperty[] {
  const found: ScrapedProperty[] = [];
  const seenKeys = new Set<string>();
  const scriptContents: string[] = [];

  const nextData = $("script#__NEXT_DATA__").html();
  if (nextData) scriptContents.push(nextData);
  const nuxtData = $("script#__NUXT_DATA__").html();
  if (nuxtData) scriptContents.push(nuxtData);

  $("script").each((_idx, el) => {
    const type = ($(el).attr("type") ?? "").toLowerCase();
    if (type === "application/json") {
      const content = $(el).html();
      if (content && content.length > 80 && content.length < 2_000_000) {
        scriptContents.push(content);
      }
    }
  });

  const walk = (node: unknown, depth: number) => {
    if (depth > 8 || found.length >= 60 || !node) return;
    if (Array.isArray(node)) {
      for (let i = 0; i < Math.min(node.length, 100); i++) walk(node[i], depth + 1);
      return;
    }
    if (!isObjectRecord(node)) return;

    if (looksLikeEmbeddedListing(node)) {
      const rawTitle = String(node["title"] ?? node["name"] ?? node["headline"] ?? "").trim();
      const rawPrice = node["price"] ?? node["askingPrice"] ?? node["priceAmount"];
      const parsedPrice =
        typeof rawPrice === "number"
          ? { amount: rawPrice > 0 ? Math.round(rawPrice) : null, currency: null }
          : parsePriceText(typeof rawPrice === "string" ? rawPrice : null);
      const currency =
        normalizeCurrencyCode(
          typeof node["currency"] === "string"
            ? node["currency"]
            : typeof node["currencyCode"] === "string"
              ? node["currencyCode"]
              : null,
        ) ?? parsedPrice.currency;

      const slugOrUrl = node["url"] ?? node["link"] ?? node["slug"] ?? node["path"];
      let sourceUrl = pageUrl;
      if (typeof slugOrUrl === "string" && slugOrUrl.trim()) {
        if (slugOrUrl.startsWith("http") || slugOrUrl.startsWith("/")) {
          sourceUrl = normalizeUrl(slugOrUrl, pageUrl) ?? pageUrl;
        }
      }

      const dedupeKey = `${rawTitle.toLowerCase()}|${parsedPrice.amount ?? ""}|${sourceUrl}`;
      if (!seenKeys.has(dedupeKey)) {
        seenKeys.add(dedupeKey);
        const locationVal = node["location"];
        const city =
          typeof node["city"] === "string"
            ? node["city"]
            : isObjectRecord(locationVal) && typeof locationVal["city"] === "string"
              ? locationVal["city"]
              : "";
        const district =
          typeof node["district"] === "string"
            ? node["district"]
            : typeof node["locality"] === "string"
              ? node["locality"]
              : typeof node["neighborhood"] === "string"
                ? node["neighborhood"]
                : "";
        const areaSqmRaw = node["areaSqm"] ?? node["sizeSqm"];
        const areaSqftRaw = node["areaSqft"] ?? node["sqft"] ?? node["sizeSqft"];
        let areaSqm: number | null = null;
        let areaRaw: string | null = null;
        if (areaSqmRaw != null) {
          const val = toSafeNumber(areaSqmRaw);
          if (val && val > 0) {
            areaSqm = Math.round(val);
            areaRaw = `${areaSqm} sqm`;
          }
        } else if (areaSqftRaw != null) {
          const val = toSafeNumber(areaSqftRaw);
          if (val && val > 0) {
            areaSqm = Math.round(val * 0.092903);
            areaRaw = `${Math.round(val)} sqft`;
          }
        } else if (typeof node["area"] === "string") {
          const parsed = parseAreaToSqm(node["area"]);
          areaSqm = parsed.sqm;
          areaRaw = parsed.raw;
        } else if (typeof node["area"] === "number" && node["area"] > 0) {
          areaSqm = Math.round(node["area"]);
          areaRaw = `${areaSqm} sqm`;
        }

        const images = extractImagesFromUnknown(
          node["images"] ??
            node["photos"] ??
            node["gallery"] ??
            node["image"] ??
            node["coverImage"] ??
            node["thumbnail"],
          pageUrl,
        );
        const amenities = Array.isArray(node["amenities"])
          ? node["amenities"]
              .map((a) =>
                typeof a === "string"
                  ? a
                  : isObjectRecord(a) && typeof a["name"] === "string"
                    ? a["name"]
                    : "",
              )
              .filter(Boolean)
          : [];
        const beds = toSafeNumber(node["bedrooms"] ?? node["beds"]);
        const baths = toSafeNumber(node["bathrooms"] ?? node["baths"]);
        const rawType =
          typeof node["propertyType"] === "string"
            ? node["propertyType"]
            : typeof node["type"] === "string"
              ? node["type"]
              : rawTitle;
        const description =
          typeof node["description"] === "string"
            ? node["description"]
            : typeof node["summary"] === "string"
              ? node["summary"]
              : "";

        found.push(
          createDraftProperty({
            sourceUrl,
            title: rawTitle,
            short: typeof node["short"] === "string" ? node["short"] : "",
            description,
            price: parsedPrice.amount,
            currency,
            listingType: detectListingType(
              `${String(node["listingType"] ?? node["purpose"] ?? node["transaction"] ?? "")} ${rawTitle}`,
            ),
            propertyType: normalizePropertyType(rawType),
            status: detectStatus(`${String(node["status"] ?? "")} ${rawTitle} ${description}`),
            city,
            district,
            address: typeof node["address"] === "string" ? node["address"] : "",
            beds: beds != null && beds >= 0 ? Math.round(beds) : null,
            baths: baths != null && baths >= 0 ? Math.round(baths) : null,
            areaSqm,
            areaRaw,
            amenities,
            latitude: toSafeNumber(node["latitude"] ?? node["lat"]),
            longitude: toSafeNumber(node["longitude"] ?? node["lng"] ?? node["lon"]),
            remoteImages: images,
            videos: extractVideoUrlsFromUnknown(node["video"] ?? node["videos"], pageUrl),
            developer: typeof node["developer"] === "string" ? node["developer"] : "",
            furnishing: typeof node["furnishing"] === "string" ? node["furnishing"] : "",
            extractionSource: "embedded-json",
          }),
        );
      }
      return;
    }

    for (const value of Object.values(node)) {
      if (value && typeof value === "object") walk(value, depth + 1);
    }
  };

  for (const content of scriptContents) {
    try {
      const parsed: unknown = JSON.parse(content);
      walk(parsed, 0);
    } catch {
      // Ignore unparseable script blocks
    }
  }

  return found;
}

function collectImagesFromRoot(
  $: CheerioAPI,
  root: CheerioAPI extends never ? never : ReturnType<CheerioAPI>,
  pageUrl: string,
  limit = 20,
): string[] {
  const images: string[] = [];
  const add = (candidate: string | null | undefined) => {
    if (images.length >= limit) return;
    const normalized = isUsefulImageUrl(candidate, pageUrl);
    if (normalized && !images.includes(normalized)) images.push(normalized);
  };

  root.find("img").each((_idx, el) => {
    const img = $(el);
    const width = Number.parseInt(img.attr("width") ?? "", 10);
    const height = Number.parseInt(img.attr("height") ?? "", 10);
    if ((width && width < 100) || (height && height < 80)) return;
    const srcsetBest = pickBestSrcset(img.attr("srcset") ?? img.attr("data-srcset"));
    add(img.attr("data-original"));
    add(img.attr("data-lazy-src"));
    add(img.attr("data-src"));
    add(srcsetBest);
    add(img.attr("src"));
  });

  // CSS background images inside galleries / hero containers
  root.find('[style*="background-image"]').each((_idx, el) => {
    const style = $(el).attr("style") ?? "";
    const match = style.match(/background-image\s*:\s*url\((['"]?)(.*?)\1\)/i);
    if (match?.[2]) add(match[2]);
  });

  return images;
}

function extractCoordinates($: CheerioAPI): { lat: number | null; lng: number | null } {
  const latMeta = toSafeNumber(
    $('meta[property="place:location:latitude"], meta[name="geo.position"]')
      .attr("content")
      ?.split(";")[0],
  );
  const lngMeta = toSafeNumber(
    $('meta[property="place:location:longitude"], meta[name="geo.position"]')
      .attr("content")
      ?.split(";")[1],
  );
  if (latMeta != null && lngMeta != null && Math.abs(latMeta) <= 90 && Math.abs(lngMeta) <= 180) {
    return { lat: latMeta, lng: lngMeta };
  }

  let lat: number | null = null;
  let lng: number | null = null;
  $("[data-lat][data-lng], [data-latitude][data-longitude]").each((_idx, el) => {
    if (lat != null) return;
    const node = $(el);
    const candidateLat = toSafeNumber(node.attr("data-lat") ?? node.attr("data-latitude"));
    const candidateLng = toSafeNumber(node.attr("data-lng") ?? node.attr("data-longitude"));
    if (
      candidateLat != null &&
      candidateLng != null &&
      Math.abs(candidateLat) <= 90 &&
      Math.abs(candidateLng) <= 180 &&
      (candidateLat !== 0 || candidateLng !== 0)
    ) {
      lat = candidateLat;
      lng = candidateLng;
    }
  });
  if (lat != null) return { lat, lng };

  $('iframe[src*="google.com/maps"], a[href*="google.com/maps"]').each((_idx, el) => {
    if (lat != null) return;
    const src = $(el).attr("src") ?? $(el).attr("href") ?? "";
    const match = src.match(/[@=](-?\d+\.\d{3,}),(-?\d+\.\d{3,})/);
    if (match?.[1] && match[2]) {
      const candidateLat = Number.parseFloat(match[1]);
      const candidateLng = Number.parseFloat(match[2]);
      if (Math.abs(candidateLat) <= 90 && Math.abs(candidateLng) <= 180) {
        lat = candidateLat;
        lng = candidateLng;
      }
    }
  });

  return { lat, lng };
}

function isLikelyDetailPage($: CheerioAPI, pageUrl: string): boolean {
  const path = new URL(pageUrl).pathname;
  const bodyText = cleanText($("body").text(), 8000);
  const hasH1 = Boolean(cleanText($("h1").first().text(), 150));
  const hasPrice = Boolean(
    $('[class*="price"], [data-testid*="price"], [itemprop="price"]').length ||
    /(AED|SAR|USD|EUR|GBP|INR|QAR|\$|£|€|₹)\s*[\d,]{3,}/i.test(bodyText),
  );
  const hasSpecs = /\b\d+\s*(bed(room)?s?|bath(room)?s?|sq\.?\s*ft|sq\.?\s*m|sqm|m²)\b/i.test(
    bodyText,
  );
  const hasPropertyPath =
    PROPERTY_URL_PATTERN.test(path) && path.split("/").filter(Boolean).length >= 2;
  const cardCount = countListingCards($);

  if (cardCount >= 4 && !hasPropertyPath) return false;
  return hasH1 && (hasPropertyPath || (hasPrice && hasSpecs));
}

function extractDetailFromHtml($: CheerioAPI, pageUrl: string): ScrapedProperty | null {
  if (!isLikelyDetailPage($, pageUrl)) return null;

  const h1 = cleanText($("h1").first().text(), 200);
  const ogTitle = cleanText($('meta[property="og:title"]').attr("content"), 200);
  const title = h1 || ogTitle || cleanText($("title").text(), 200);
  if (!title || title.length < 3) return null;

  const metaDesc = cleanText(
    $('meta[property="og:description"]').attr("content") ??
      $('meta[name="description"]').attr("content"),
    600,
  );
  const descCandidates: string[] = [];
  $(
    '[class*="description"], [id*="description"], [itemprop="description"], article p, main p',
  ).each((_idx, el) => {
    const text = cleanText($(el).text(), 4000);
    if (text.length >= 40 && !descCandidates.includes(text)) {
      descCandidates.push(text);
    }
  });
  const description = descCandidates.sort((a, b) => b.length - a.length)[0] ?? metaDesc;

  // Price extraction
  let priceAmount: number | null = null;
  let priceCurrency: string | null = null;
  const priceSelectors = [
    '[itemprop="price"]',
    '[data-testid*="price"]',
    '[class*="property-price"]',
    '[class*="listing-price"]',
    '[class*="price"]',
  ];
  for (const selector of priceSelectors) {
    $(selector).each((_idx, el) => {
      if (priceAmount != null) return;
      const node = $(el);
      const text = node.attr("content") ?? node.text();
      const parsed = parsePriceText(text);
      if (parsed.amount && parsed.amount >= 500) {
        priceAmount = parsed.amount;
        priceCurrency =
          normalizeCurrencyCode(
            $('[itemprop="priceCurrency"]').attr("content") ?? parsed.currency,
          ) ?? parsed.currency;
      }
    });
    if (priceAmount != null) break;
  }

  const bodyText = cleanText($("body").text(), 12000);
  if (!priceAmount) {
    const priceMatch = bodyText.match(
      /(?:AED|SAR|USD|EUR|GBP|INR|QAR|KWD|BHD|OMR|EGP|TRY|\$|£|€|₹|د\.إ|ر\.س)\s*[\d,.]+\s*(?:million|bn|billion|crore|cr|lakh|k|m)?/i,
    );
    if (priceMatch?.[0]) {
      const parsed = parsePriceText(priceMatch[0]);
      priceAmount = parsed.amount;
      priceCurrency = parsed.currency;
    }
  }

  const beds =
    parseFirstInt(bodyText, /\b(\d{1,2})\s*(?:bed(?:room)?s?|br|bhk)\b/i, 40) ??
    parseFirstInt(bodyText, /\bbed(?:room)?s?\s*[:-]?\s*(\d{1,2})\b/i, 40);
  const baths =
    parseFirstInt(bodyText, /\b(\d{1,2})\s*(?:bath(?:room)?s?|wc)\b/i, 40) ??
    parseFirstInt(bodyText, /\bbath(?:room)?s?\s*[:-]?\s*(\d{1,2})\b/i, 40);
  const parking = parseFirstInt(bodyText, /\b(\d{1,2})\s*(?:parking|garage|car\s*space)/i, 50);
  const yearBuilt = parseFirstInt(
    bodyText,
    /\b(?:built|year\s*built|completed|completion)\s*(?:in|:)?\s*((?:19|20)\d{2})\b/i,
    2200,
  );
  const areaParsed = parseAreaToSqm(bodyText);

  const locationText = cleanText(
    $('[class*="location"], [class*="address"], [data-testid*="location"], [itemprop="address"]')
      .first()
      .text(),
    240,
  );
  const locParts = locationText
    .split(/[,|·•]/)
    .map((p) => p.trim())
    .filter((p) => p.length >= 2 && p.length <= 60);
  const district = locParts[0] ?? "";
  const city = locParts[1] ?? locParts[0] ?? "";

  const amenities: string[] = [];
  $(
    '[class*="amenit"] li, [class*="feature"] li, [data-testid*="amenit"] li, [class*="facilit"] li',
  ).each((_idx, el) => {
    const item = cleanText($(el).text(), 80);
    if (item && item.length >= 2 && item.length <= 60 && !amenities.includes(item)) {
      amenities.push(item);
    }
  });

  // Collect images from OG + gallery containers + main content
  const images: string[] = [];
  const ogImg = isUsefulImageUrl($('meta[property="og:image"]').attr("content"), pageUrl);
  if (ogImg) images.push(ogImg);
  const twitterImg = isUsefulImageUrl($('meta[name="twitter:image"]').attr("content"), pageUrl);
  if (twitterImg && !images.includes(twitterImg)) images.push(twitterImg);

  const mainRoot = $(
    "main, article, [class*='gallery'], [class*='slider'], [class*='carousel'], [class*='property-detail']",
  ).length
    ? $(
        "main, article, [class*='gallery'], [class*='slider'], [class*='carousel'], [class*='property-detail']",
      )
    : $("body");
  for (const imgUrl of collectImagesFromRoot($, mainRoot, pageUrl, 20)) {
    if (!images.includes(imgUrl) && images.length < 20) images.push(imgUrl);
  }

  // Videos
  const videos: string[] = [];
  $(
    'iframe[src*="youtube"], iframe[src*="youtu.be"], iframe[src*="vimeo"], video source[src], video[src]',
  ).each((_idx, el) => {
    const src = $(el).attr("src");
    if (!src) return;
    const normalized = normalizeUrl(src, pageUrl);
    if (normalized && !videos.includes(normalized)) videos.push(normalized);
  });

  const coords = extractCoordinates($);
  const agentPhone = cleanText(
    $('a[href^="tel:"]').first().attr("href")?.replace(/^tel:/i, ""),
    40,
  );
  const agentName = cleanText(
    $('[class*="agent-name"], [class*="broker-name"], [data-testid*="agent"]').first().text(),
    100,
  );
  const developer = cleanText(
    $('[class*="developer"], [data-testid*="developer"]').first().text(),
    120,
  ).replace(/^developer\s*[:-]?\s*/i, "");

  return createDraftProperty({
    sourceUrl: pageUrl,
    title,
    short: metaDesc,
    description,
    price: priceAmount,
    currency: priceCurrency,
    listingType: detectListingType(`${pageUrl} ${title} ${bodyText.slice(0, 1200)}`),
    propertyType: normalizePropertyType(`${title} ${pageUrl}`),
    status: detectStatus(`${title} ${description.slice(0, 1200)}`),
    city,
    district,
    address: locationText,
    beds,
    baths,
    areaSqm: areaParsed.sqm,
    areaRaw: areaParsed.raw,
    parking,
    yearBuilt: yearBuilt && yearBuilt >= 1800 ? yearBuilt : null,
    developer,
    amenities: amenities.slice(0, 30),
    latitude: coords.lat,
    longitude: coords.lng,
    remoteImages: images,
    videos,
    agentName,
    agentPhone,
    extractionSource: "html-detail",
  });
}

const EXCLUDED_CARD_ANCESTORS =
  'header, nav, footer, [class*="related"], [class*="similar"], [class*="recommended"], [class*="breadcrumb"], [class*="megamenu"], [class*="navbar"]';

function getCardElements($: CheerioAPI): Element[] {
  const candidates = [
    "article",
    '[class*="property-card"]',
    '[class*="listing-card"]',
    '[class*="property-item"]',
    '[class*="listing-item"]',
    '[class*="property-box"]',
    '[class*="listing-box"]',
    '[class*="estate-card"]',
    '[class*="project-card"]',
    '[class*="unit-card"]',
    '[data-testid*="property-card"]',
    '[data-testid*="listing-card"]',
    ".card",
  ];

  const isElement = (node: unknown): node is Element =>
    typeof node === "object" && node !== null && (node as { type?: unknown }).type === "tag";

  const found: Element[] = [];
  const seen = new Set<Element>();
  for (const selector of candidates) {
    $(selector).each((_idx, el) => {
      if (!isElement(el)) return;
      if (seen.has(el)) return;
      if ($(el).closest(EXCLUDED_CARD_ANCESTORS).length > 0) return;
      // Avoid huge wrapper elements containing other cards
      const nestedCount = $(el).find(selector).length;
      if (nestedCount > 0) return;
      seen.add(el);
      found.push(el);
    });
    if (found.length >= 2) break;
  }
  return found.slice(0, 60);
}

function countListingCards($: CheerioAPI): number {
  return getCardElements($).length;
}

function extractCardsFromHtml($: CheerioAPI, pageUrl: string): ScrapedProperty[] {
  const cards = getCardElements($);
  const results: ScrapedProperty[] = [];
  const seenTitles = new Set<string>();

  for (const el of cards) {
    const card = $(el);
    const text = cleanText(card.text(), 1500);
    if (text.length < 20) continue;

    const titleEl = card.find("h2, h3, h4, [class*='title'], [class*='name']").first();
    const title = cleanText(titleEl.text(), 180);
    if (!title || title.length < 4) continue;

    const linkHref =
      titleEl.closest("a").attr("href") ?? card.find("a[href]").first().attr("href") ?? "";
    const cardUrl = (linkHref ? normalizeUrl(linkHref, pageUrl) : null) ?? pageUrl;

    const priceMatch = text.match(
      /(?:AED|SAR|USD|EUR|GBP|INR|QAR|KWD|BHD|OMR|EGP|TRY|\$|£|€|₹|د\.إ|ر\.س)\s*[\d,.]+\s*(?:million|bn|billion|crore|cr|lakh|k|m)?/i,
    );
    const priceText =
      cleanText(card.find('[class*="price"]').first().text(), 80) || priceMatch?.[0] || "";
    const parsedPrice = parsePriceText(priceText);
    const beds = parseFirstInt(text, /\b(\d{1,2})\s*(?:bed(?:room)?s?|br|bhk)\b/i, 40);
    const baths = parseFirstInt(text, /\b(\d{1,2})\s*(?:bath(?:room)?s?|wc)\b/i, 40);
    const areaParsed = parseAreaToSqm(text);
    const images = collectImagesFromRoot($, card, pageUrl, 6);

    // Must look like a property card (at least price OR (specs + image))
    if (
      !parsedPrice.amount &&
      !(areaParsed.sqm != null && images.length > 0) &&
      !(beds != null && images.length > 0)
    ) {
      continue;
    }

    const dedupeKey = `${title.toLowerCase()}|${parsedPrice.amount ?? ""}|${cardUrl}`;
    if (seenTitles.has(dedupeKey)) continue;
    seenTitles.add(dedupeKey);

    const locationText = cleanText(
      card.find('[class*="location"], [class*="address"], [class*="city"]').first().text(),
      160,
    );
    const locParts = locationText
      .split(/[,|·•]/)
      .map((p) => p.trim())
      .filter(Boolean);

    results.push(
      createDraftProperty({
        sourceUrl: cardUrl,
        title,
        description: cleanText(card.find("p").first().text(), 500),
        price: parsedPrice.amount,
        currency: parsedPrice.currency,
        listingType: detectListingType(`${title} ${text}`),
        propertyType: normalizePropertyType(`${title} ${cardUrl}`),
        status: detectStatus(text),
        city: locParts[1] ?? locParts[0] ?? "",
        district: locParts[0] ?? "",
        address: locationText,
        beds,
        baths,
        areaSqm: areaParsed.sqm,
        areaRaw: areaParsed.raw,
        remoteImages: images,
        extractionSource: "html-card",
      }),
    );
  }

  return results;
}

/**
 * Enriches an already-discovered listing card using its detail page HTML.
 * Never adds extra unrelated/similar listings found on the detail page.
 */
export function enrichPropertyFromDetailHtml(
  baseProperty: ScrapedProperty,
  html: string,
  detailUrl: string,
): ScrapedProperty {
  const $ = load(html);
  const jsonLdProps = extractFromJsonLd($, detailUrl);
  const detailHtmlProp = extractDetailFromHtml($, detailUrl);

  // Pick the best single candidate matching this detail page
  const candidate = jsonLdProps[0] ?? detailHtmlProp;
  if (!candidate) return baseProperty;

  const mergedImages = [
    ...new Set([...candidate.remoteImages, ...baseProperty.remoteImages]),
  ].slice(0, 20);
  const mergedVideos = [...new Set([...candidate.videos, ...baseProperty.videos])].slice(0, 5);
  const mergedAmenities = [...new Set([...candidate.amenities, ...baseProperty.amenities])].slice(
    0,
    40,
  );

  return {
    ...baseProperty,
    sourceUrl: detailUrl,
    title: baseProperty.title || candidate.title,
    short: candidate.short || baseProperty.short,
    description:
      candidate.description.length > baseProperty.description.length
        ? candidate.description
        : baseProperty.description,
    price: baseProperty.price ?? candidate.price,
    currency: baseProperty.currency ?? candidate.currency,
    propertyType: baseProperty.propertyType || candidate.propertyType,
    listingType: baseProperty.listingType || candidate.listingType,
    status: baseProperty.status || candidate.status,
    city: baseProperty.city || candidate.city,
    district: baseProperty.district || candidate.district,
    address: candidate.address || baseProperty.address,
    beds: candidate.beds ?? baseProperty.beds,
    baths: candidate.baths ?? baseProperty.baths,
    areaSqm: candidate.areaSqm ?? baseProperty.areaSqm,
    areaRaw: candidate.areaRaw ?? baseProperty.areaRaw,
    plotSqm: candidate.plotSqm ?? baseProperty.plotSqm,
    parking: candidate.parking ?? baseProperty.parking,
    yearBuilt: candidate.yearBuilt ?? baseProperty.yearBuilt,
    furnishing: candidate.furnishing || baseProperty.furnishing,
    developer: candidate.developer || baseProperty.developer,
    latitude: candidate.latitude ?? baseProperty.latitude,
    longitude: candidate.longitude ?? baseProperty.longitude,
    agentName: candidate.agentName || baseProperty.agentName,
    agentPhone: candidate.agentPhone || baseProperty.agentPhone,
    images: mergedImages,
    remoteImages: mergedImages,
    videos: mergedVideos,
    amenities: mergedAmenities,
    extractionSource:
      sourcePriority(candidate.extractionSource) > sourcePriority(baseProperty.extractionSource)
        ? candidate.extractionSource
        : baseProperty.extractionSource,
  };
}

export function extractPropertiesFromHtml(
  html: string,
  pageUrl: string,
): { properties: ScrapedProperty[]; $: CheerioAPI } {
  const $ = load(html);

  // Strategy A: JSON-LD structured data
  const jsonLdProps = extractFromJsonLd($, pageUrl);
  // Strategy B: Embedded app state JSON (__NEXT_DATA__, etc.)
  const embeddedProps = extractFromEmbeddedJson($, pageUrl);
  // Strategy C: Semantic HTML detail page
  const detailProp = extractDetailFromHtml($, pageUrl);
  // Strategy D: Listing cards on search/index pages
  const cardProps =
    jsonLdProps.length <= 1 && embeddedProps.length <= 1 && !detailProp
      ? extractCardsFromHtml($, pageUrl)
      : [];

  const combined = [
    ...jsonLdProps,
    ...embeddedProps,
    ...(detailProp ? [detailProp] : []),
    ...cardProps,
  ];
  return { properties: mergeAndDeduplicateProperties(combined), $ };
}

export function discoverLinksFromHtml(
  $: CheerioAPI,
  pageUrl: string,
  origin: string,
): { priorityLinks: string[]; paginationLinks: string[]; generalLinks: string[] } {
  const priorityLinks = new Set<string>();
  const paginationLinks = new Set<string>();
  const generalLinks = new Set<string>();

  $('link[rel="next"], a[rel="next"]').each((_idx, el) => {
    const href = $(el).attr("href");
    if (!href) return;
    const normalized = normalizeUrl(href, pageUrl);
    if (normalized && normalized.startsWith(origin) && !NON_HTML_EXT.test(normalized)) {
      paginationLinks.add(normalized);
    }
  });

  $("a[href]").each((_idx, el) => {
    const anchor = $(el);
    const href = anchor.attr("href");
    if (
      !href ||
      href.startsWith("#") ||
      href.startsWith("mailto:") ||
      href.startsWith("tel:") ||
      href.startsWith("javascript:")
    ) {
      return;
    }
    const normalized = normalizeUrl(href, pageUrl);
    if (!normalized || !normalized.startsWith(origin)) return;
    if (NON_HTML_EXT.test(normalized) || SKIP_URL_PATTERN.test(normalized)) return;

    const urlObj = new URL(normalized);
    const anchorText = cleanText(anchor.text(), 100);
    const isPagination =
      /[?&](page|p|pg)=\d+/i.test(urlObj.search) ||
      /\/page\/\d+/i.test(urlObj.pathname) ||
      /^(next|next page|»|›)$/i.test(anchorText);

    if (isPagination) {
      paginationLinks.add(normalized);
      return;
    }

    const looksLikePropertyCard =
      /(AED|SAR|USD|EUR|GBP|INR|\$|£|€|₹)\s*[\d,]{3,}|bed|bath|sqft|sqm/i.test(anchorText);
    if (PROPERTY_URL_PATTERN.test(urlObj.pathname) || looksLikePropertyCard) {
      priorityLinks.add(normalized);
    } else if (urlObj.pathname.split("/").filter(Boolean).length <= 3) {
      generalLinks.add(normalized);
    }
  });

  return {
    priorityLinks: [...priorityLinks],
    paginationLinks: [...paginationLinks],
    generalLinks: [...generalLinks],
  };
}

export function extractUrlsFromSitemap(
  xml: string,
  origin: string,
): {
  sitemapIndexUrls: string[];
  pageUrls: string[];
} {
  const $ = load(xml, { xmlMode: true });
  const sitemapIndexUrls: string[] = [];
  const pageUrls: string[] = [];

  $("sitemap > loc").each((_idx, el) => {
    const normalized = normalizeUrl($(el).text().trim());
    if (normalized && normalized.startsWith(origin)) sitemapIndexUrls.push(normalized);
  });

  $("url > loc").each((_idx, el) => {
    const normalized = normalizeUrl($(el).text().trim());
    if (!normalized || !normalized.startsWith(origin)) return;
    if (NON_HTML_EXT.test(normalized) || SKIP_URL_PATTERN.test(normalized)) return;
    pageUrls.push(normalized);
  });

  // Prioritize URLs that look like property/listing pages
  pageUrls.sort((a, b) => {
    const aScore = PROPERTY_URL_PATTERN.test(a) ? 0 : 1;
    const bScore = PROPERTY_URL_PATTERN.test(b) ? 0 : 1;
    return aScore - bScore;
  });

  return { sitemapIndexUrls, pageUrls };
}

function sourcePriority(source: ScrapedExtractionSource): number {
  switch (source) {
    case "json-ld":
      return 4;
    case "html-detail":
      return 3;
    case "embedded-json":
      return 2;
    case "html-card":
      return 1;
  }
}

export function mergeAndDeduplicateProperties(items: ScrapedProperty[]): ScrapedProperty[] {
  const map = new Map<string, ScrapedProperty>();

  for (const item of items) {
    const key =
      item.title && item.price
        ? `${item.title.toLowerCase().replace(/[^a-z0-9]+/g, "")}|${item.price}`
        : `${item.sourceUrl}|${item.title.toLowerCase().replace(/[^a-z0-9]+/g, "")}`;

    const existing = map.get(key);
    if (!existing) {
      map.set(key, item);
      continue;
    }

    const primary =
      sourcePriority(item.extractionSource) > sourcePriority(existing.extractionSource)
        ? item
        : existing;
    const secondary = primary === item ? existing : item;

    const mergedImages = [...new Set([...primary.remoteImages, ...secondary.remoteImages])].slice(
      0,
      20,
    );
    const mergedVideos = [...new Set([...primary.videos, ...secondary.videos])].slice(0, 5);
    const mergedAmenities = [...new Set([...primary.amenities, ...secondary.amenities])].slice(
      0,
      40,
    );

    map.set(key, {
      ...primary,
      short: primary.short || secondary.short,
      description:
        primary.description.length >= secondary.description.length
          ? primary.description
          : secondary.description,
      price: primary.price ?? secondary.price,
      currency: primary.currency ?? secondary.currency,
      city: primary.city || secondary.city,
      district: primary.district || secondary.district,
      address: primary.address || secondary.address,
      beds: primary.beds ?? secondary.beds,
      baths: primary.baths ?? secondary.baths,
      areaSqm: primary.areaSqm ?? secondary.areaSqm,
      areaRaw: primary.areaRaw ?? secondary.areaRaw,
      plotSqm: primary.plotSqm ?? secondary.plotSqm,
      parking: primary.parking ?? secondary.parking,
      yearBuilt: primary.yearBuilt ?? secondary.yearBuilt,
      furnishing: primary.furnishing || secondary.furnishing,
      developer: primary.developer || secondary.developer,
      latitude: primary.latitude ?? secondary.latitude,
      longitude: primary.longitude ?? secondary.longitude,
      agentName: primary.agentName || secondary.agentName,
      agentPhone: primary.agentPhone || secondary.agentPhone,
      images: mergedImages,
      remoteImages: mergedImages,
      videos: mergedVideos,
      amenities: mergedAmenities,
    });
  }

  return [...map.values()];
}
