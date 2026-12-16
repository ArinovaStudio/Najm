import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const country = params.get("country")?.trim();
  const includeAll = params.get("includeAll") === "1";
  const cities = await prisma.city.findMany({
    where: {
      ...(includeAll ? {} : { featured: true }),
      ...(country ? { country: { name: { equals: country, mode: "insensitive" as const } } } : {}),
    },
    orderBy: [{ country: { name: "asc" } }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      image: true,
      featured: true,
      country: { select: { name: true } },
    },
  });
  return NextResponse.json(
    cities.map(({ country, ...city }) => ({ ...city, country: country.name })),
    {
      headers: { "Cache-Control": "public, max-age=30, s-maxage=60, stale-while-revalidate=300" },
    },
  );
}
