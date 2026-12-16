import { prisma } from "@/lib/prisma";
import { listingToProperty } from "@/lib/listing-property";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  if (["country", "city", "type", "category", "budget"].some((key) => params.has(key))) {
    const { queryListingsPage } = await import("@/lib/listings-query");
    const budget = params.get("budget");
    if (budget) {
      const [minimum, maximum] = budget.split("-").map(Number);
      if (minimum && minimum > 0) params.set("minPrice", String(minimum));
      if (maximum && maximum < 999999999) params.set("maxPrice", String(maximum));
    }
    params.set("page", "1");
    params.set("pageSize", "100");
    params.delete("budget");
    const results = await queryListingsPage(params, false);
    return Response.json(
      results.items.filter((listing) => listing.featured),
      {
        headers: { "Cache-Control": "public, max-age=30, s-maxage=60, stale-while-revalidate=300" },
      },
    );
  }
  const listings = await prisma.listing.findMany({
    where: { status: "LIVE", featured: true },
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }, { id: "asc" }],
    include: { media: { orderBy: { position: "asc" } }, agent: true },
  });

  // return Response.json(listings.map(listingToProperty));
  return Response.json(listings.map(listingToProperty), {
    headers: { "Cache-Control": "public, max-age=30, s-maxage=60, stale-while-revalidate=300" },
  });
}
