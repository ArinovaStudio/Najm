import { prisma } from "@/lib/prisma";
import { listingToProperty } from "@/lib/listing-property";
import { auth } from "@/lib/auth";
import { queryListingsPage } from "@/lib/listings-query";

export const dynamic = "force-dynamic";

// Public data can be cached briefly. Admin responses include drafts, so they must never be shared.
const PUBLIC_CACHE = "public, max-age=30, s-maxage=60, stale-while-revalidate=300";
const cacheHeaders = (isAdmin: boolean) => ({
  "Cache-Control": isAdmin ? "private, no-store" : PUBLIC_CACHE,
});

export async function GET(request: Request) {
  const session = await auth();
  const isAdmin = session?.user.role === "ADMIN";
  const { searchParams } = new URL(request.url);
  if (searchParams.get("paginated") !== "1") {
    if (
      searchParams.get("country") ||
      searchParams.get("city") ||
      searchParams.get("type") ||
      searchParams.get("category") ||
      searchParams.get("budget")
    ) {
      const queryParams = new URLSearchParams(searchParams);
      const budget = queryParams.get("budget");
      if (budget) {
        const [minimum, maximum] = budget.split("-").map(Number);
        if (minimum && minimum > 0) queryParams.set("minPrice", String(minimum));
        if (maximum && maximum < 999999999) queryParams.set("maxPrice", String(maximum));
        queryParams.delete("budget");
      }
      queryParams.set("page", "1");
      queryParams.set("pageSize", "100");
      const data = await queryListingsPage(queryParams, isAdmin);
      return Response.json(data, { headers: cacheHeaders(isAdmin) });
    }
    const listings = await prisma.listing.findMany({
      where: isAdmin ? {} : { status: "LIVE" },
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      include: { media: { orderBy: { position: "asc" } }, agent: true },
    });
    // return Response.json(listings.map(listingToProperty));
    return Response.json(listings.map(listingToProperty), { headers: cacheHeaders(isAdmin) });
  }

  const data = await queryListingsPage(searchParams, isAdmin);
  return Response.json(data, { headers: cacheHeaders(isAdmin) });
}
