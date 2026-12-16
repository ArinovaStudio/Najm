import { NextResponse } from "next/server";
import { getPublicDestinations } from "@/lib/destinations";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const limitValue = Number(new URL(request.url).searchParams.get("limit"));
  const params = new URL(request.url).searchParams;
  const country = params.get("country")?.trim().toLowerCase();
  const city = params.get("city")?.trim().toLowerCase();
  const all = await getPublicDestinations();
  const matching = all.filter(
    (destination) =>
      (!country || destination.country.toLowerCase() === country) &&
      (!city || destination.city.toLowerCase() === city),
  );
  const countryFallback = country
    ? all.filter((destination) => destination.country.toLowerCase() === country)
    : all;
  const results = matching.length ? matching : country ? countryFallback : all;
  const destinations =
    Number.isInteger(limitValue) && limitValue > 0
      ? results.slice(0, Math.min(limitValue, 100))
      : results;
  return NextResponse.json(destinations, {
    headers: { "Cache-Control": "public, max-age=30, s-maxage=60, stale-while-revalidate=300" },
  });
}
