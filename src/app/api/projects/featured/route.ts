import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const country = params.get("country")?.trim();
  const city = params.get("city")?.trim();
  const projects = await prisma.project.findMany({
    where: { published: true },
    orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }],
    select: {
      id: true,
      slug: true,
      name: true,
      description: true,
      city: true,
      image: true,
      featured: true,
      country: { select: { name: true } },
      cityInfo: { select: { name: true, country: { select: { name: true } } } },
    },
  });

  const normalized = projects.map(({ country, cityInfo, ...project }) => ({
    ...project,
    city: cityInfo?.name || project.city,
    country: country?.name ?? cityInfo?.country.name,
  }));
  const matchesLocation = (project: (typeof normalized)[number]) => {
    const projectCity = project.city.toLowerCase();
    const projectCountry = project.country?.toLowerCase();
    const cityMatch = !city || projectCity === city.toLowerCase();
    const countryMatch = !country || !projectCountry || projectCountry === country.toLowerCase();
    return cityMatch && countryMatch;
  };
  return Response.json(
    normalized
      .filter(matchesLocation)
      .sort((a, b) => Number(b.featured) - Number(a.featured))
      .map((project) => project),
    {
      headers: { "Cache-Control": "public, max-age=30, s-maxage=60, stale-while-revalidate=300" },
    },
  );
}
