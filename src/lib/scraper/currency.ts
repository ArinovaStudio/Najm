const CURRENCY_PATTERNS: Array<{ code: string; regex: RegExp }> = [
  { code: "AED", regex: /\bAED\b|د\.إ|DHS\.?\b/i },
  { code: "SAR", regex: /\bSAR\b|ر\.س|\bSR\b/i },
  { code: "QAR", regex: /\bQAR\b|ر\.ق|\bQR\b/i },
  { code: "KWD", regex: /\bKWD\b|د\.ك|\bKD\b/i },
  { code: "BHD", regex: /\bBHD\b|د\.ب|\bBD\b/i },
  { code: "OMR", regex: /\bOMR\b|ر\.ع|\bRO\b/i },
  { code: "EGP", regex: /\bEGP\b|\bLE\b|ج\.م/i },
  { code: "INR", regex: /\bINR\b|₹|\bRs\.?\b/i },
  { code: "GBP", regex: /\bGBP\b|£/i },
  { code: "EUR", regex: /\bEUR\b|€/i },
  { code: "CAD", regex: /\bCAD\b|\bCA\$/i },
  { code: "AUD", regex: /\bAUD\b|\bAU?\$/i },
  { code: "SGD", regex: /\bSGD\b|\bS\$/i },
  { code: "JPY", regex: /\bJPY\b|¥/i },
  { code: "CHF", regex: /\bCHF\b/i },
  { code: "TRY", regex: /\bTRY\b|₺/i },
  { code: "MYR", regex: /\bMYR\b|\bRM\b/i },
  { code: "THB", regex: /\bTHB\b|฿/i },
  { code: "PKR", regex: /\bPKR\b/i },
  { code: "USD", regex: /\bUSD\b|\$/i },
];

export function detectCurrencyFromText(text: string): string | null {
  for (const entry of CURRENCY_PATTERNS) {
    if (entry.regex.test(text)) return entry.code;
  }
  return null;
}

export function normalizeCurrencyCode(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim().toUpperCase();
  if (/^[A-Z]{3}$/.test(trimmed)) return trimmed;
  return detectCurrencyFromText(raw);
}

/**
 * Parses a price string like "AED 2,500,000", "$1.45M", "₹2.5 Cr", "850K", "1 200 000 €".
 */
export function parsePriceText(raw: string | null | undefined): {
  amount: number | null;
  currency: string | null;
} {
  if (!raw) return { amount: null, currency: null };
  const cleaned = raw
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return { amount: null, currency: null };

  const currency = detectCurrencyFromText(cleaned);

  // Check abbreviated amounts first (e.g. 2.5M, 850K, 1.2 Cr, 50 Lakh, 1.5 Billion)
  const suffixMatch = cleaned.match(
    /(\d[\d,.\s]*?)\s*(billion|bn|million|mil|mn|m|crore|crores|cr|lakh|lakhs|lac|lacs|k|thousand)\b/i,
  );
  if (suffixMatch?.[1] && suffixMatch[2]) {
    const numStr = suffixMatch[1].replace(/[,\s]/g, "");
    const base = Number.parseFloat(numStr);
    if (Number.isFinite(base) && base > 0) {
      const unit = suffixMatch[2].toLowerCase();
      let multiplier = 1;
      if (unit === "billion" || unit === "bn") multiplier = 1_000_000_000;
      else if (unit === "million" || unit === "mil" || unit === "mn" || unit === "m") {
        multiplier = 1_000_000;
      } else if (unit.startsWith("crore") || unit === "cr") multiplier = 10_000_000;
      else if (unit.startsWith("lakh") || unit.startsWith("lac")) multiplier = 100_000;
      else if (unit === "k" || unit === "thousand") multiplier = 1_000;
      const amount = Math.round(base * multiplier);
      if (amount > 0 && amount < 100_000_000_000) {
        return { amount, currency };
      }
    }
  }

  // Standard numeric price match
  const numMatch = cleaned.match(/(\d{1,3}(?:[,\s]\d{3})+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)/);
  if (!numMatch?.[1]) return { amount: null, currency };

  const rawNum = numMatch[1].replace(/[,\s]/g, "");
  const parsed = Number.parseFloat(rawNum);
  if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 100_000_000_000) {
    return { amount: null, currency };
  }

  return { amount: Math.round(parsed), currency };
}

type CachedRates = {
  fetchedAt: number;
  rates: Record<string, number>;
};

const rateCache = new Map<string, CachedRates>();
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

export async function getExchangeRate(fromCode: string, toCode: string): Promise<number | null> {
  const from = fromCode.trim().toUpperCase();
  const to = toCode.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(from) || !/^[A-Z]{3}$/.test(to)) return null;
  if (from === to) return 1;

  const cached = rateCache.get(from);
  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    const rate = cached.rates[to];
    return typeof rate === "number" && Number.isFinite(rate) && rate > 0 ? rate : null;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const response = await fetch(`https://open.er-api.com/v6/latest/${encodeURIComponent(from)}`, {
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!response.ok) return null;
    const data = (await response.json()) as { result?: string; rates?: Record<string, number> };
    if (data.result !== "success" || !data.rates) return null;
    rateCache.set(from, { fetchedAt: Date.now(), rates: data.rates });
    const rate = data.rates[to];
    return typeof rate === "number" && Number.isFinite(rate) && rate > 0 ? rate : null;
  } catch {
    return null;
  }
}
