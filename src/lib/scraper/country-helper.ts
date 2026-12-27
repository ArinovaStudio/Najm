import { getCountryDataList, getEmojiFlag, type TCurrencyCode } from "countries-list";
import { currencies } from "countries-list/currencies";

export type ResolvedCountryInfo = {
  countryCode: string;
  iso3: string;
  name: string;
  currencyCode: string;
  currencyName: string;
  currencySymbol: string;
  capital: string;
  flag: string;
};

const countryDataList = getCountryDataList();

function toResolvedCountry(country: (typeof countryDataList)[number]): ResolvedCountryInfo {
  const currencyCode = country.currency[0] ?? "USD";
  const currency = currencies[currencyCode as TCurrencyCode];
  return {
    countryCode: country.iso2,
    iso3: country.iso3,
    name: country.name,
    currencyCode,
    currencyName: currency?.name ?? currencyCode,
    currencySymbol: currency?.symbol ?? currencyCode,
    capital: country.capital || country.name,
    flag: getEmojiFlag(country.iso2),
  };
}

export function resolveCountryInput(input: string): ResolvedCountryInfo | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const upper = trimmed.toUpperCase();
  const lower = trimmed.toLowerCase();

  // Exact ISO2 match
  const byIso2 = countryDataList.find((c) => c.iso2 === upper);
  if (byIso2) return toResolvedCountry(byIso2);

  // Exact ISO3 match
  const byIso3 = countryDataList.find((c) => c.iso3 === upper);
  if (byIso3) return toResolvedCountry(byIso3);

  // Exact name match
  const byName = countryDataList.find((c) => c.name.toLowerCase() === lower);
  if (byName) return toResolvedCountry(byName);

  // Exact alias match (e.g. "UAE", "UK", "USA", "KSA")
  const byAlias = countryDataList.find((c) =>
    c.alias?.some((alias) => alias.toLowerCase() === lower),
  );
  if (byAlias) return toResolvedCountry(byAlias);

  // Common extra shorthands
  const shorthands: Record<string, string> = {
    ksa: "SA",
    saudi: "SA",
    uae: "AE",
    dubai: "AE",
    "abu dhabi": "AE",
    uk: "GB",
    "great britain": "GB",
    england: "GB",
    usa: "US",
    america: "US",
    "united states of america": "US",
    turkiye: "TR",
    turkey: "TR",
  };
  const shorthandIso = shorthands[lower];
  if (shorthandIso) {
    const match = countryDataList.find((c) => c.iso2 === shorthandIso);
    if (match) return toResolvedCountry(match);
  }

  return null;
}

export function listAllCountries(): ResolvedCountryInfo[] {
  return countryDataList.map(toResolvedCountry).sort((a, b) => a.name.localeCompare(b.name));
}
