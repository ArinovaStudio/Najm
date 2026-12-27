import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

const DEFAULT_USER_AGENT =
  "Mozilla/5.0 (compatible; NajmEstateCrawler/1.0; +https://najmestates.com)";

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "metadata.google.internal",
  "metadata",
]);

function isPrivateIPv4(ip: string): boolean {
  const parts = ip.split(".").map((n) => Number.parseInt(n, 10));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return true;
  const a = parts[0] ?? 0;
  const b = parts[1] ?? 0;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 192 && b === 0 && parts[2] === 2) return true; // TEST-NET-1
  if (a >= 224) return true; // multicast / reserved
  return false;
}

function isPrivateIPv6(ip: string): boolean {
  const normalized = ip.toLowerCase();
  if (normalized === "::" || normalized === "::1") return true;
  if (
    normalized.startsWith("fe80:") ||
    normalized.startsWith("fe9") ||
    normalized.startsWith("fea") ||
    normalized.startsWith("feb")
  ) {
    return true;
  }
  if (normalized.startsWith("fc") || normalized.startsWith("fd")) return true; // ULA fc00::/7
  if (normalized.startsWith("::ffff:")) {
    const mapped = normalized.slice(7);
    if (isIP(mapped) === 4) return isPrivateIPv4(mapped);
  }
  return false;
}

export function isPrivateAddress(address: string): boolean {
  const version = isIP(address);
  if (version === 4) return isPrivateIPv4(address);
  if (version === 6) return isPrivateIPv6(address);
  return true;
}

export async function assertSafeHttpUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error("Invalid URL format.");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only http:// and https:// URLs are supported.");
  }
  if (parsed.username || parsed.password) {
    throw new Error("URLs with embedded credentials are not allowed.");
  }

  const hostname = parsed.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (
    !hostname ||
    BLOCKED_HOSTNAMES.has(hostname) ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal")
  ) {
    throw new Error("Crawling local or internal network hosts is not allowed.");
  }

  if (isIP(hostname) !== 0) {
    if (isPrivateAddress(hostname)) {
      throw new Error("Crawling private or loopback IP addresses is not allowed.");
    }
    return parsed;
  }

  let resolved: Array<{ address: string }>;
  try {
    resolved = await lookup(hostname, { all: true, verbatim: true });
  } catch {
    throw new Error(`Could not resolve hostname "${hostname}".`);
  }

  if (!resolved.length) {
    throw new Error(`Hostname "${hostname}" did not resolve to an address.`);
  }
  for (const record of resolved) {
    if (isPrivateAddress(record.address)) {
      throw new Error("Target URL resolves to a restricted private IP address.");
    }
  }

  return parsed;
}

export async function readBodyWithLimit(response: Response, maxBytes: number): Promise<Buffer> {
  const contentLengthHeader = response.headers.get("content-length");
  if (contentLengthHeader) {
    const declared = Number.parseInt(contentLengthHeader, 10);
    if (Number.isFinite(declared) && declared > maxBytes) {
      throw new Error(`Response exceeds size limit (${Math.round(maxBytes / 1024 / 1024)} MB).`);
    }
  }

  const reader = response.body?.getReader();
  if (!reader) {
    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.length > maxBytes) {
      throw new Error(`Response exceeds size limit (${Math.round(maxBytes / 1024 / 1024)} MB).`);
    }
    return buffer;
  }

  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        total += value.byteLength;
        if (total > maxBytes) {
          throw new Error(
            `Response exceeds size limit (${Math.round(maxBytes / 1024 / 1024)} MB).`,
          );
        }
        chunks.push(value);
      }
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks, total);
}

export type SafeFetchResult = {
  url: string;
  status: number;
  contentType: string;
  body: Buffer;
};

export async function safeFetch(
  rawUrl: string,
  options: {
    timeoutMs?: number;
    maxBytes?: number;
    maxRedirects?: number;
    accept?: string;
    referer?: string;
  } = {},
): Promise<SafeFetchResult> {
  const timeoutMs = options.timeoutMs ?? 15_000;
  const maxBytes = options.maxBytes ?? 5 * 1024 * 1024;
  const maxRedirects = options.maxRedirects ?? 5;

  let currentUrl = rawUrl;
  for (let hop = 0; hop <= maxRedirects; hop++) {
    const safeUrl = await assertSafeHttpUrl(currentUrl);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    let response: Response;
    try {
      const headers: Record<string, string> = {
        "User-Agent": DEFAULT_USER_AGENT,
        Accept: options.accept ?? "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9,ar;q=0.5",
      };
      if (options.referer) headers["Referer"] = options.referer;

      response = await fetch(safeUrl.toString(), {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
        headers,
      });
    } catch (error) {
      clearTimeout(timer);
      if (error instanceof Error && error.name === "AbortError") {
        throw new Error(`Request timed out after ${Math.round(timeoutMs / 1000)}s.`);
      }
      throw error;
    }

    if (response.status >= 300 && response.status < 400) {
      clearTimeout(timer);
      const location = response.headers.get("location");
      if (!location) {
        throw new Error(`Redirect response (${response.status}) missing Location header.`);
      }
      if (hop === maxRedirects) {
        throw new Error("Too many redirects.");
      }
      currentUrl = new URL(location, safeUrl).toString();
      continue;
    }

    try {
      const body = await readBodyWithLimit(response, maxBytes);
      return {
        url: safeUrl.toString(),
        status: response.status,
        contentType: response.headers.get("content-type") ?? "",
        body,
      };
    } finally {
      clearTimeout(timer);
    }
  }

  throw new Error("Too many redirects.");
}

export function normalizeUrl(raw: string, base?: string): string | null {
  try {
    const url = base ? new URL(raw, base) : new URL(raw);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    url.hash = "";
    // Remove common tracking parameters
    const tracking = [
      "utm_source",
      "utm_medium",
      "utm_campaign",
      "utm_term",
      "utm_content",
      "fbclid",
      "gclid",
      "ref",
      "mc_cid",
      "mc_eid",
    ];
    for (const key of tracking) url.searchParams.delete(key);
    // Normalize trailing slash except root
    if (url.pathname.length > 1 && url.pathname.endsWith("/")) {
      url.pathname = url.pathname.slice(0, -1);
    }
    return url.toString();
  } catch {
    return null;
  }
}

const PAGINATION_PARAM_KEYS = new Set([
  "page",
  "p",
  "pg",
  "page_number",
  "pagenum",
  "offset",
  "start",
]);

/** Removes empty query params (e.g. `location=&k=`) and tracking params for clean comparisons. */
export function stripEmptyQueryParams(rawUrl: string): string {
  try {
    const url = new URL(rawUrl);
    const toDelete: string[] = [];
    for (const [key, value] of url.searchParams.entries()) {
      if (!value.trim()) toDelete.push(key);
    }
    for (const key of toDelete) url.searchParams.delete(key);
    url.hash = "";
    return url.toString();
  } catch {
    return rawUrl;
  }
}

/** Returns true if the URL has non-empty non-pagination filter query parameters. */
export function hasFilterQueryParams(rawUrl: string): boolean {
  try {
    const url = new URL(rawUrl);
    for (const [key, value] of url.searchParams.entries()) {
      if (!PAGINATION_PARAM_KEYS.has(key.toLowerCase()) && value.trim().length > 0) {
        return true;
      }
    }
    return false;
  } catch {
    return false;
  }
}

/** Returns a compact, readable label (never a long query string) e.g. `steps.com.qa/properties`. */
export function buildShortJobLabel(rawUrl: string): string {
  try {
    const url = new URL(rawUrl);
    const host = url.hostname.replace(/^www\./i, "");
    const cleanPath = url.pathname === "/" ? "" : url.pathname.replace(/\/$/, "");
    const trimmedPath = cleanPath.length > 26 ? `${cleanPath.slice(0, 23)}…` : cleanPath;
    return `${host}${trimmedPath}`.slice(0, 48);
  } catch {
    return rawUrl.replace(/^https?:\/\/(www\.)?/i, "").slice(0, 48);
  }
}

/** Checks if a candidate pagination link preserves the exact same path & non-empty filter params as the seed URL. */
export function isMatchingFilteredPagination(seedUrl: string, candidateUrl: string): boolean {
  try {
    const seed = new URL(seedUrl);
    const candidate = new URL(candidateUrl);
    if (seed.origin !== candidate.origin) return false;
    const normPath = (p: string) => (p.length > 1 && p.endsWith("/") ? p.slice(0, -1) : p);
    if (normPath(seed.pathname) !== normPath(candidate.pathname)) return false;

    const getPage = (u: URL) => {
      for (const [k, v] of u.searchParams.entries()) {
        if (PAGINATION_PARAM_KEYS.has(k.toLowerCase()) && v.trim()) return v.trim();
      }
      return null;
    };
    // Must actually move to another page
    const candidatePage = getPage(candidate);
    if (!candidatePage || candidatePage === getPage(seed)) return false;

    const getFilters = (u: URL) => {
      const entries: Array<[string, string]> = [];
      for (const [k, v] of u.searchParams.entries()) {
        const lower = k.toLowerCase();
        if (PAGINATION_PARAM_KEYS.has(lower)) continue;
        if (!v.trim()) continue;
        entries.push([lower, v.trim().toLowerCase()]);
      }
      entries.sort(([a], [b]) => a.localeCompare(b));
      return entries.map(([k, v]) => `${k}=${v}`).join("&");
    };

    return getFilters(seed) === getFilters(candidate);
  } catch {
    return false;
  }
}

export function detectAntiBotChallenge(html: string, status: number): string | null {
  if (status === 403 || status === 429 || status === 503) {
    const lower = html.toLowerCase();
    if (
      lower.includes("cf-browser-verification") ||
      lower.includes("just a moment...") ||
      lower.includes("challenge-platform") ||
      lower.includes("attention required! | cloudflare")
    ) {
      return "Website is protected by an anti-bot challenge (Cloudflare).";
    }
    if (lower.includes("captcha") || lower.includes("recaptcha") || lower.includes("hcaptcha")) {
      return "Website presented a CAPTCHA verification page.";
    }
    return `Website returned HTTP ${status}.`;
  }
  const lower = html.slice(0, 6000).toLowerCase();
  if (
    lower.includes("<title>just a moment...</title>") ||
    lower.includes("cf-chl-bypass") ||
    lower.includes("verify you are human")
  ) {
    return "Website is protected by an anti-bot/human verification check.";
  }
  return null;
}
