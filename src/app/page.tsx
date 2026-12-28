"use client";
import Link from "next/link";
import { DetailLink } from "@/components/site/DetailLink";
import { LoadingLink } from "@/components/site/LoadingLink";
import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  BedDouble,
  MapPin,
  Plus,
  Minus,
  Search,
  Wallet,
} from "lucide-react";
const hero = "/images/heroanother.jpeg";
const heroCut = "/images/hero2-cut.png";
import { GigaProjects, WhyNajm } from "@/components/site/HomeSections";
import {
  type Property,
  formatCurrency,
  getPriceOnCallLabel,
  isPriceOnCall,
} from "@/data/properties";
import type { AdminProperty } from "@/lib/admin-store";
import type { HomeSearchOptions } from "@/lib/home-search-options";
// import { CATEGORY_GROUPS, PROPERTY_CATEGORIES } from "@/lib/home-search-options";
// import { CATEGORY_LABELS, type PropertyCategoryKey } from "@/lib/property-categories";
import { CATEGORY_GROUPS } from "@/lib/home-search-options";
import { type PropertyCategoryKey } from "@/lib/property-categories";
import { PropertyCard } from "@/components/site/PropertyCard";
import { SectionTitle } from "@/components/site/Layout";
import { EnquiryForm } from "@/components/site/EnquiryForm";
import { toListingApiParams } from "@/lib/listing-search-params";
// import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  HeroDropdown,
  HeroPropertyType,
  type HeroOption,
} from "@/components/site/HeroSearchControls";
import { useReveal } from "@/components/site/motion";
import { introDone } from "@/components/site/PageTransition";

// type HeroOption = { value: string; label: string };

// function withAny(options: HeroOption[] | undefined, label: string): HeroOption[] {
//   const seen = new Set<string>();
//   const uniqueOptions = (options ?? []).filter((option) => {
//     const value = option.value.trim();
//     if (!value || seen.has(value.toLowerCase())) return false;
//     seen.add(value.toLowerCase());
//     return true;
//   });
//   return [{ value: "", label }, ...uniqueOptions];
// }

function cleanOptions(options: HeroOption[] | undefined): HeroOption[] {
  const seen = new Set<string>();
  return (options ?? []).filter((option) => {
    const value = option.value.trim();
    if (!value || seen.has(value.toLowerCase())) return false;
    seen.add(value.toLowerCase());
    return true;
  });
}

type HomeFilters = {
  country: string;
  city: string;
  type: string;
  refinement: string;
  category: PropertyCategoryKey | undefined;
  budget: string;
  beds: string;
};
const HomeFiltersContext = createContext<HomeFilters>({
  country: "",
  city: "",
  type: "",
  refinement: "",
  category: undefined,
  budget: "",
  beds: "",
});

function useHomeFilters() {
  return useContext(HomeFiltersContext);
}

function Hero({
  filters,
  onFilterChange,
}: {
  filters: HomeFilters;
  onFilterChange: (filters: HomeFilters) => void;
}) {
  const router = useRouter();
  const [homeSearchOptions, setHomeSearchOptions] = useState<HomeSearchOptions>({
    locations: [],
    residentialTypes: [],
    commercialTypes: [],
    bedrooms: [],
    budgets: [],
    statuses: [],
    quickFilters: {
      countries: [],
      citiesByCountry: {},
      propertyTypes: [],
      budgetCurrencyByCountry: {},
    },
  });

  const { country, city, type, refinement, category, budget, beds } = filters;
  const updateFilters = (change: Partial<HomeFilters>) => onFilterChange({ ...filters, ...change });
  const citiesByCountry = homeSearchOptions.quickFilters?.citiesByCountry ?? {};
  const allCityEntries = Object.entries(citiesByCountry).flatMap(([cityCountry, cities]) =>
    cleanOptions(cities).map((option) => ({ ...option, country: cityCountry })),
  );
  const allCities = cleanOptions(allCityEntries);
  const cityCountry = (selectedCity: string) =>
    allCityEntries.find((option) => option.value.toLowerCase() === selectedCity.toLowerCase())
      ?.country ?? "";
  const visibleCities = country ? cleanOptions(citiesByCountry[country]) : allCities;

  // Load filter options (unchanged)
  useEffect(() => {
    let cancelled = false;
    fetch("/api/home-search-options", { cache: "no-store" })
      .then((response) =>
        response.ok
          ? (response.json() as Promise<HomeSearchOptions>)
          : Promise.reject(new Error("Could not load homepage search filters.")),
      )
      .then((options) => {
        if (!cancelled) setHomeSearchOptions(options);
      })
      .catch((error) => console.error("Homepage search filters could not be loaded", error));
    return () => {
      cancelled = true;
    };
  }, []);

  // Submit search (unchanged logic)
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (country) params.set("country", country);
    if (city) params.set("city", city);
    if (type) params.set("type", type);
    if (refinement) params.set("refinement", refinement);
    if (category) params.set("category", category);
    if (budget) params.set("budget", budget);
    if (beds) params.set("beds", beds);
    const query = params.toString();
    router.push(query ? `/properties?${query}` : "/properties");
  };

  return (
    <section className="relative isolate flex min-h-[70svh] items-center justify-center overflow-hidden px-4 pb-16 pt-28 rounded-xl mx-1.5 mt-1.5">
      {/* Background image + dark overlay */}
      <img
        src={hero}
        alt=""
        width={1920}
        height={1280}
        className="absolute inset-0 -z-20 h-full w-full object-cover"
      />
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-black/60 via-black/35 to-black/65" />

      <div className="mx-auto flex w-full max-w-6xl flex-col items-center text-center">
        <h1 className="text-4xl font-medium leading-tight tracking-tight text-white sm:text-5xl md:text-6xl">
          Find Home. Invest Smart. Build Wealth.
        </h1>
        <p className="mt-4 max-w-xl text-base text-white/80 sm:text-lg">
          Curated residences and investment property across the Kingdom.
        </p>

        {/* Search bar */}
        <form onSubmit={handleSubmit} className="mt-10 w-full">
          <div className="grid grid-cols-2 gap-1 rounded-md border border-border/50 bg-cream p-2 shadow-xl lg:grid-cols-[1fr_1fr_1.2fr_0.9fr_1fr_auto] lg:items-center lg:gap-0 lg:rounded-xl lg:border-white/25 lg:bg-ink/55 lg:px-2.5 lg:py-2 lg:text-left lg:backdrop-blur-xl">
            <HeroDropdown
              icon={MapPin}
              label="Country"
              separator={false}
              options={cleanOptions(homeSearchOptions.quickFilters?.countries)}
              anyLabel="Any country"
              values={country ? [country] : []}
              onChange={(next) => {
                const nextCountry = next[0] ?? "";
                const cityIsInCountry = Boolean(
                  city &&
                  cleanOptions(citiesByCountry[nextCountry]).some(
                    (option) => option.value.toLowerCase() === city.toLowerCase(),
                  ),
                );
                updateFilters({ country: nextCountry, city: cityIsInCountry ? city : "" });
              }}
            />
            <HeroDropdown
              icon={MapPin}
              label="City"
              options={visibleCities}
              anyLabel="Any city"
              values={city ? [city] : []}
              onChange={(next) => {
                const nextCity = next[0] ?? "";
                updateFilters({
                  city: nextCity,
                  ...(nextCity && !country ? { country: cityCountry(nextCity) } : {}),
                });
              }}
            />
            <div className="col-span-2 min-w-0 lg:col-span-1">
              <HeroPropertyType
                category={category}
                type={type}
                refinement={refinement}
                typesByCategory={{
                  residential: cleanOptions(homeSearchOptions[CATEGORY_GROUPS.residential]),
                  commercial: cleanOptions(homeSearchOptions[CATEGORY_GROUPS.commercial]),
                }}
                onChange={(nextCategory, nextType, nextRefinement) => {
                  updateFilters({
                    category: nextCategory,
                    type: nextType,
                    refinement: nextRefinement,
                  });
                }}
              />
            </div>
            <HeroDropdown
              icon={BedDouble}
              label="Bedrooms"
              options={cleanOptions(homeSearchOptions.bedrooms)}
              anyLabel="Any bedrooms"
              values={beds ? [beds] : []}
              onChange={(next) => updateFilters({ beds: next[0] ?? "" })}
            />
            <HeroDropdown
              icon={Wallet}
              label="Budget"
              options={cleanOptions(homeSearchOptions.budgets).map((option) => ({
                ...option,
                label: option.label.replace(
                  /SAR/gi,
                  country
                    ? (homeSearchOptions.quickFilters?.budgetCurrencyByCountry[country] ?? "SAR")
                    : "currency",
                ),
              }))}
              anyLabel="Any price"
              values={budget ? [budget] : []}
              onChange={(next) => updateFilters({ budget: next[0] ?? "" })}
            />

            <button
              type="submit"
              className="col-span-2 flex items-center justify-center gap-2 rounded-md bg-primary px-6 py-3 text-sm font-medium text-primary-foreground transition-colors hover:bg-background hover:text-foreground lg:col-span-1 lg:my-0.5 lg:mr-0.5"
            >
              <Search className="h-4 w-4" />
              <span>Search</span>
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}

export default Home;

const STEPS = [
  { t: "Discover", d: "A private consultation to understand your lifestyle, goals and budget." },
  { t: "Curate", d: "A hand-picked shortlist of verified properties, including off-market homes." },
  { t: "Visit", d: "Chauffeured private viewings — or immersive virtual tours from anywhere." },
  { t: "Own", d: "Negotiation, REGA-compliant contracts, financing and handover, all managed." },
];

const FAQ = [
  {
    q: "Can foreigners buy property in Saudi Arabia?",
    a: "Yes. Under the updated real estate ownership law, non-Saudis can own property in designated zones. Our advisors guide you through every eligibility requirement.",
  },
  {
    q: "Do you help with mortgage financing?",
    a: "We work with leading Saudi banks to secure competitive, Sharia-compliant financing for residents and eligible non-residents.",
  },
  {
    q: "What returns can investment properties offer?",
    a: "Our Investment Vault properties typically yield between 6% and 9% annually, depending on location and property type.",
  },
  {
    q: "Can I buy off-plan?",
    a: "Yes — we offer early access to off-plan releases from trusted developers, with escrow-protected payment plans.",
  },
  {
    q: "Are there any hidden fees?",
    a: "No. We share a full cost breakdown upfront, including the 5% real estate transaction tax where applicable.",
  },
];

type HomeArticle = {
  id: string;
  slug: string;
  title: string;
  categoryLabel: string;
  coverImage: string | null;
  readMinutes: number;
  country: { id: string; name: string } | null;
  city: { id: string; name: string } | null;
};

type DestinationSummary = {
  id: string;
  slug: string;
  name: string;
  image: string | null;
  description: string;
  views: number;
  propertyCount: number;
  country?: string;
  city?: string;
};
type FeaturedCity = {
  id: string;
  name: string;
  image: string | null;
  country?: string;
  featured?: boolean;
};
type FeaturedProject = {
  id: string;
  slug: string;
  name: string;
  description: string;
  city: string;
  country?: string;
  featured?: boolean;
  image: string | null;
};

type FeaturedProjectResult = FeaturedProject & { featured: boolean };

function Home() {
  useReveal();
  const [homeFilters, setHomeFilters] = useState<HomeFilters>({
    country: "",
    city: "",
    type: "",
    refinement: "",
    category: undefined,
    budget: "",
    beds: "",
  });
  const [articles, setArticles] = useState<HomeArticle[]>([]);
  const [articlesLoaded, setArticlesLoaded] = useState(false);
  const [faq, setFaq] = useState<number | null>(0);
  const [featured, setFeatured] = useState<Property[]>([]);
  const [filteredProperties, setFilteredProperties] = useState<Property[]>([]);
  const [featuredProjects, setFeaturedProjects] = useState<FeaturedProject[]>([]);
  const [featuredCities, setFeaturedCities] = useState<FeaturedCity[]>([]);
  const [topDestinations, setTopDestinations] = useState<DestinationSummary[]>([]);
  const [vault, setVault] = useState<AdminProperty[]>([]);
  const { country, city, type, refinement, category, budget, beds } = homeFilters;
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setHomeFilters({
      country: params.get("country") ?? "",
      city: params.get("city") ?? "",
      type: params.get("type") ?? "",
      refinement: params.get("refinement") ?? "",
      category: (params.get("category") as PropertyCategoryKey | null) ?? undefined,
      budget: params.get("budget") ?? "",
      beds: params.get("beds") ?? "",
    });
  }, []);
  useEffect(() => {
    const params = new URLSearchParams();
    if (country) params.set("country", country);
    if (city) params.set("city", city);
    if (type) params.set("type", type);
    if (refinement) params.set("refinement", refinement);
    if (category) params.set("category", category);
    if (budget) params.set("budget", budget);
    if (beds) params.set("beds", beds);
    const query = params.toString();
    window.history.replaceState(null, "", query ? `/?${query}` : "/");
  }, [country, city, type, refinement, category, budget, beds]);
  const budgetBounds = budget.split("-").map(Number);
  const matchesBudget = (item: Property) => {
    if (!budget || budgetBounds.length !== 2) return true;
    const [minimum, maximum] = budgetBounds;
    return item.price >= (minimum ?? 0) && item.price <= (maximum ?? Number.POSITIVE_INFINITY);
  };
  const matchesLocation = (item: { city?: string; country?: string }, exactCity: boolean) => {
    if (exactCity && city && item.city?.toLowerCase() !== city.toLowerCase()) return false;
    if (country && item.country && item.country.toLowerCase() !== country.toLowerCase())
      return false;
    return true;
  };
  const matchesType = (item: { type?: string }) => {
    const itemType = item.type?.toLowerCase() ?? "";
    if (type && !itemType.includes(type.toLowerCase())) return false;
    if (category && itemType && category === "commercial" && !itemType.includes("commercial"))
      return false;
    if (category && itemType && category === "residential" && itemType.includes("commercial"))
      return false;
    return true;
  };
  const sameCountry = (item: { country?: string }) =>
    !country || item.country?.toLowerCase() === country.toLowerCase();
  const sameCity = (item: { city?: string }) =>
    !city || item.city?.toLowerCase() === city.toLowerCase();
  const filteredFeatured = featured.filter(
    (item) => matchesLocation(item, Boolean(city)) && matchesType(item) && matchesBudget(item),
  );
  const regularProperties = filteredProperties.filter(
    (item) => !item.featured && item.featuredPlacement !== "PROJECTS",
  );
  const featuredProperties = (filteredFeatured.length ? filteredFeatured : regularProperties).slice(
    0,
    3,
  );
  const countryCities = featuredCities.filter(sameCountry);
  const renderCities = (
    city
      ? countryCities.filter((item) => item.name.toLowerCase() === city.toLowerCase())
      : countryCities.filter((item) => item.featured)
  ).slice(0, 4);
  const projectLocationMatches = (item: { city: string; country?: string }) => {
    if (city && item.city.toLowerCase() !== city.toLowerCase()) return false;
    return !country || !item.country || item.country.toLowerCase() === country.toLowerCase();
  };
  const countryScopedProjects = featuredProjects.filter(sameCountry);
  const cityScopedProjects = countryScopedProjects.filter(sameCity);
  const cityFeaturedProjects = cityScopedProjects.filter((project) => project.featured);
  const matchingAnyProjects = filteredProperties
    .filter((property) => projectLocationMatches(property) && property.details?.projectName)
    .map((property) => ({
      id: property.id,
      slug: property.id,
      name: property.details!.projectName!,
      description: property.description,
      city: property.city,
      country: property.country,
      image: property.images[0] ?? null,
    }));
  const matchingFeaturedPropertyProjects = filteredProperties
    .filter((property) => property.featured && property.featuredPlacement === "PROJECTS")
    .map((property) => ({
      id: property.id,
      slug: property.id,
      name: property.details?.projectName || property.title,
      description: property.description,
      city: property.city,
      country: property.country,
      image: property.images[0] ?? null,
    }));
  const visibleProjects = (
    city
      ? featuredProjects.length
        ? featuredProjects
        : matchingFeaturedPropertyProjects.length
          ? matchingFeaturedPropertyProjects
          : matchingAnyProjects
      : country
        ? featuredProjects.length
          ? featuredProjects
          : matchingFeaturedPropertyProjects.length
            ? matchingFeaturedPropertyProjects
            : matchingAnyProjects
        : featuredProjects.filter((project) => project.featured)
  ).slice(0, 3);
  const countryDestinations = topDestinations.filter(sameCountry);
  const cityDestinations = countryDestinations.filter((destination) => sameCity(destination));
  const renderDestinations = (
    city && cityDestinations.length ? cityDestinations : countryDestinations
  ).slice(0, 6);

  const filterQuery = new URLSearchParams();
  if (country) filterQuery.set("country", country);
  if (city) filterQuery.set("city", city);
  if (type) filterQuery.set("type", type);
  if (refinement) filterQuery.set("refinement", refinement);
  if (category) filterQuery.set("category", category);
  if (budget) filterQuery.set("budget", budget);
  if (beds) filterQuery.set("beds", beds);
  const filterKey = filterQuery.toString();

  useEffect(() => {
    if (!filterKey) {
      setFilteredProperties([]);
      return;
    }
    let cancelled = false;
    setFilteredProperties([]);
    const params = toListingApiParams(filterKey, 1, 100);
    void fetch(`/api/listings?${params.toString()}`, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load filtered properties.");
        return response.json() as Promise<{ items?: Property[] } | Property[]>;
      })
      .then((result) => {
        if (!cancelled)
          setFilteredProperties(
            Array.isArray(result) ? result : Array.isArray(result.items) ? result.items : [],
          );
      })
      .catch((error) => console.error("Filtered homepage properties could not be loaded", error));
    return () => {
      cancelled = true;
    };
  }, [filterKey]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/articles", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load articles.");
        return response.json() as Promise<HomeArticle[]>;
      })
      .then((rows) => {
        if (!cancelled && Array.isArray(rows)) setArticles(rows.slice(0, 4));
      })
      .catch((error) => console.error("Homepage articles could not be loaded", error))
      .finally(() => {
        if (!cancelled) setArticlesLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const sectionParams = new URLSearchParams();
  if (country) sectionParams.set("country", country);
  if (city) sectionParams.set("city", city);
  if (type) sectionParams.set("type", type);
  if (category) sectionParams.set("category", category);
  if (budget) sectionParams.set("budget", budget);
  const sectionQuery = sectionParams.toString();

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/listings/featured${filterKey ? `?${filterKey}` : ""}`, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load properties.");
        return response.json() as Promise<Property[]>;
      })
      .then((listings) => {
        if (!cancelled && Array.isArray(listings)) setFeatured(listings);
      })
      .catch((error) => console.error("Homepage properties could not be loaded", error));
    return () => {
      cancelled = true;
    };
  }, [filterKey]);

  useEffect(() => {
    let cancelled = false;
    const loadProjects = async () => {
      const request = async (params: URLSearchParams) => {
        const response = await fetch(`/api/projects/featured?${params}`, { cache: "no-store" });
        if (!response.ok) throw new Error("Could not load featured projects.");
        return (await response.json()) as FeaturedProjectResult[];
      };

      try {
        const cityParams = new URLSearchParams();
        if (country) cityParams.set("country", country);
        if (city) cityParams.set("city", city);
        const cityResults = await request(cityParams);
        const cityMatches = city
          ? cityResults.filter((project) => project.city.toLowerCase() === city.toLowerCase())
          : cityResults;
        const cityFeatured = cityMatches.filter((project) => project.featured);

        if (!city || cityFeatured.length) {
          if (!cancelled)
            setFeaturedProjects(
              city
                ? cityFeatured
                : cityResults.some((project) => project.featured)
                  ? cityResults.filter((project) => project.featured)
                  : cityResults,
            );
          return;
        }

        const countryParams = new URLSearchParams();
        if (country) countryParams.set("country", country);
        const countryResults = await request(countryParams);
        const countryFeatured = countryResults.filter((project) => project.featured);
        const cityNormal = cityMatches.filter((project) => !project.featured);
        const countryNormal = countryResults.filter((project) => !project.featured);
        const fallback = countryFeatured.length
          ? countryFeatured
          : cityNormal.length
            ? cityNormal
            : countryNormal;
        if (!cancelled) setFeaturedProjects(fallback.length ? fallback : cityMatches);
      } catch (error) {
        if (!cancelled) console.error("Homepage featured projects could not be loaded", error);
      }
    };
    void loadProjects();
    return () => {
      cancelled = true;
    };
  }, [country, city]);

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams();
    if (country) params.set("country", country);
    if (city) params.set("includeAll", "1");
    fetch(`/api/locations/featured${params.size ? `?${params}` : ""}`, {
      cache: "no-store",
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load featured cities.");
        return response.json() as Promise<FeaturedCity[]>;
      })
      .then((cities) => {
        if (!cancelled && Array.isArray(cities)) setFeaturedCities(cities);
      })
      .catch((error) => console.error("Homepage featured cities could not be loaded", error));
    return () => {
      cancelled = true;
    };
  }, [country, city]);

  useEffect(() => {
    let cancelled = false;

    fetch(
      `/api/destinations?limit=6${country || city ? `&${new URLSearchParams({ ...(country ? { country } : {}), ...(city ? { city } : {}) })}` : ""}`,
      { cache: "no-store" },
    )
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load destinations.");
        return response.json() as Promise<DestinationSummary[]>;
      })
      .then((destinations) => {
        if (!cancelled && Array.isArray(destinations)) setTopDestinations(destinations);
      })
      .catch((error) => console.error("Homepage destinations could not be loaded", error));

    return () => {
      cancelled = true;
    };
  }, [country, city]);

  // useEffect(() => {
  //   let cancelled = false;
  //   fetch("/api/listings", { cache: "no-store" })
  //     .then(async (response) => {
  //       if (!response.ok) throw new Error("Could not load listings.");
  //       return response.json() as Promise<Property[]>;
  //     })
  //     .then((listings) => {
  //       if (cancelled || !Array.isArray(listings)) return;
  //       const randomListings = [...listings];
  //       for (let i = randomListings.length - 1; i > 0; i--) {
  //         const j = Math.floor(Math.random() * (i + 1));
  //         [randomListings[i], randomListings[j]] = [randomListings[j]!, randomListings[i]!];
  //       }
  //       setOtherProperties(randomListings.slice(0, 4));
  //     })
  //     .catch((error) => console.error("Other homepage properties could not be loaded", error));
  //   return () => { cancelled = true; };
  // }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/listings/investment-vault", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load investment properties.");
        return response.json() as Promise<AdminProperty[]>;
      })
      .then((listings) => {
        if (!cancelled && Array.isArray(listings)) setVault(listings);
      })
      .catch((error) => console.error("Investment Vault could not be loaded", error));
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main className="w-full overflow-x-clip">
      <HomeFiltersContext.Provider value={homeFilters}>
        <Hero filters={homeFilters} onFilterChange={setHomeFilters} />

        {/* Featured */}
        {/* <section id="featured" className="scroll-mt-24 px-6 py-20">
        <div className="mx-auto max-w-[1400px]">
          <div className="flex flex-wrap items-end justify-between gap-8">
            <SectionTitle word="Featured" rest=" homes" eyebrow="Hand-picked this season" />
            <Link href="/properties" className="flex items-center gap-2 text-lg hover:text-primary" data-reveal>
              View all properties <ArrowUpRight className="h-5 w-5" />
            </Link>
          </div>
          <div className="mt-16 grid gap-x-7 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((p) => <PropertyCard key={p.id} p={p} />)}
          </div>
        </div>
      </section> */}

        {/* Featured cities */}
        {(country || city || renderCities.length > 0) && (
          <section id="featured-cities" className="scroll-mt-24 px-6 py-20">
            <div className="mx-auto max-w-[1400px]">
              <div className="flex flex-wrap items-end justify-between gap-8">
                <SectionTitle
                  word="Featured"
                  rest=" cities"
                  eyebrow="Explore our featured destinations"
                />
                {/* <Link href="/properties" className="flex items-center gap-2 text-lg hover:text-primary" data-reveal>
              Explore properties <ArrowUpRight className="h-5 w-5" />
            </Link> */}
              </div>
              {renderCities.length ? (
                <div className="mt-16 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                  {renderCities.map((city, index) => (
                    <LoadingLink
                      key={city.id}
                      href={`/properties?${new URLSearchParams({ ...(country ? { country } : {}), city: city.name }).toString()}`}
                      className="group relative block aspect-[5/6] overflow-hidden rounded-[1.75rem] bg-secondary"
                      data-reveal
                    >
                      {city.image ? (
                        <img
                          src={city.image}
                          alt={city.name}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.06]"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center bg-gradient-to-br from-primary/20 via-cream to-secondary">
                          <MapPin className="h-10 w-10 text-primary" />
                        </div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute right-5 top-0 text-9xl font-bold leading-none text-white/20 sm:text-9xl"
                      >
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <div className="absolute inset-x-5 bottom-5 flex items-end justify-between gap-3 text-white">
                        <h3 className="text-2xl font-medium tracking-tight">{city.name}</h3>
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/90 text-foreground transition-transform group-hover:-translate-y-1 group-hover:translate-x-1">
                          <ArrowUpRight className="h-5 w-5" />
                        </span>
                      </div>
                    </LoadingLink>
                  ))}
                </div>
              ) : (
                <p className="mt-8 text-muted-foreground">
                  No featured cities found for this location.
                </p>
              )}
            </div>
          </section>
        )}

        {/* Featured properties */}
        {(country || city || type || budget || featuredProperties.length > 0) && (
          <section id="featured-properties" className="scroll-mt-24 px-6 py-20">
            <div className="mx-auto max-w-[1400px]">
              <div className="flex flex-wrap items-end justify-between gap-8">
                <SectionTitle
                  word="Featured"
                  rest=" properties"
                  eyebrow="Hand-picked homes and land"
                />
                <LoadingLink
                  href={sectionQuery ? `/properties?${sectionQuery}` : "/properties"}
                  className="flex items-center gap-2 text-lg hover:text-primary"
                  data-reveal
                >
                  View all properties <ArrowUpRight className="h-5 w-5" />
                </LoadingLink>
              </div>
              {featuredProperties.length ? (
                <div className="mt-16 grid gap-x-7 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
                  {featuredProperties.map((p) => (
                    <PropertyCard key={`property-${p.id}`} p={p} locationBadge showPaymentSummary />
                  ))}
                </div>
              ) : (
                <p className="mt-8 text-muted-foreground">No matching properties found.</p>
              )}
            </div>
          </section>
        )}

        {/* Featured projects */}
        {(country || city || visibleProjects.length > 0) && (
          <section id="featured-projects" className="scroll-mt-24 px-6 py-20">
            <div className="mx-auto max-w-[1400px]">
              <div className="flex flex-wrap items-end justify-between gap-8">
                <SectionTitle
                  word="Featured"
                  rest=" projects"
                  eyebrow="Discover our featured developments"
                />
                <LoadingLink
                  href={sectionQuery ? `/projects?${sectionQuery}` : "/projects"}
                  className="flex items-center gap-2 text-lg hover:text-primary"
                  data-reveal
                >
                  All projects <ArrowUpRight className="h-5 w-5" />
                </LoadingLink>
              </div>
              {visibleProjects.length ? (
                <div className="mt-16 grid gap-x-7 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
                  {visibleProjects.map((project) => (
                    <DetailLink
                      key={project.id}
                      href={`/projects/${project.slug}`}
                      className="group relative block aspect-[5/3] overflow-hidden rounded-[1.75rem] bg-cream shadow-sm"
                    >
                      {project.image ? (
                        <img
                          src={project.image}
                          alt={project.name}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center bg-gradient-to-br from-primary/20 via-cream to-secondary">
                          <MapPin className="h-10 w-10 text-primary" />
                        </div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
                      <div className="absolute inset-x-5 bottom-5 flex items-end justify-between gap-3 text-white">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-white/80">
                            {project.city || "Featured project"}
                          </p>
                          <h3 className="mt-1 line-clamp-1 text-2xl font-medium tracking-tight">
                            {project.name}
                          </h3>
                          {/* {project.description && (
                        <p className="mt-1 line-clamp-2 text-sm text-white/85">
                          {project.description}
                        </p>
                      )} */}
                        </div>
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/90 text-foreground transition-transform group-hover:-translate-y-1 group-hover:translate-x-1">
                          <ArrowUpRight className="h-5 w-5" />
                        </span>
                      </div>
                    </DetailLink>
                  ))}
                </div>
              ) : (
                <p className="mt-8 text-muted-foreground">No projects found for this location.</p>
              )}
            </div>
          </section>
        )}

        {/* Investment Vault */}
        {/* {vault.length > 0 && (
      <section id="vault" className="scroll-mt-24 bg-cream px-6 py-20">
        <div className="mx-auto max-w-7xl">
          <div className="grid gap-10 md:grid-cols-2 md:items-end">
            <SectionTitle word="Investment" rest=" Vault" eyebrow="Income-ready properties" />
            <p className="text-lg text-muted-foreground" data-reveal>
              Tenanted, fully furnished or in high-growth zones — properties selected for strong, dependable returns from day one.
            </p>
          </div>
          <div className="mt-16 grid gap-6 md:grid-cols-2">
            {vault.map((p) => (
              <Link key={p.id} href={`/properties/${p.id}`} data-reveal
                className="group flex items-center gap-6 rounded-[2rem] bg-background p-4 transition-shadow hover:shadow-soft">
                <div className="relative h-28 w-28 shrink-0 overflow-hidden rounded-[1.25rem] md:h-32 md:w-32">
                  <img src={p.images[0]} alt={p.title} loading="lazy" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-110" />
                </div>
                <div className="flex-1">
                  <p className="text-4xl font-medium tracking-tight text-primary">{p.investment!.yield}%</p>
                  <p className="text-sm text-muted-foreground">Est. annual yield · {p.investment!.label}</p>
                  <p className="mt-3 text-lg font-medium">{p.title}</p>
                  <p className="text-sm text-muted-foreground">{isPriceOnCall(p) ? getPriceOnCallLabel(p) : formatCurrency(p.price, p.currencyCode)} · {p.city}</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Est. rent {formatCurrency(p.details?.annualRent ?? 0, p.currencyCode)}/yr
                    {p.details?.priceGrowth5yr != null && <> · {p.details.priceGrowth5yr}% 5-yr growth</>}
                  </p>
                </div>
                <ArrowUpRight className="mr-3 hidden h-7 w-7 transition-transform group-hover:-translate-y-1 group-hover:translate-x-1 md:block" />
              </Link>
            ))}
          </div>
        </div>
      </section>
      )} */}

        {/* Top destinations ranked by combined views across their live properties */}
        {(country || city || renderDestinations.length > 0) && (
          <section className="px-6 py-20">
            <div className="mx-auto max-w-[1400px]">
              <div className="flex flex-wrap items-end justify-between gap-6">
                <SectionTitle
                  word="Explore"
                  rest=" destinations"
                  eyebrow="Ranked by views across their properties"
                />
                <LoadingLink
                  href="/destinations"
                  className="flex items-center gap-2 text-lg hover:text-primary"
                  data-reveal
                >
                  View all destinations <ArrowUpRight className="h-5 w-5" />
                </LoadingLink>
              </div>
              {renderDestinations.length ? (
                <div className="mt-12 grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
                  {renderDestinations.map((destination) => (
                    <DetailLink
                      key={destination.id}
                      href={`/destinations/${destination.slug}${sectionQuery ? `?${sectionQuery}` : ""}`}
                      className="group block"
                      data-reveal
                    >
                      <div className="relative aspect-[16/10] overflow-hidden rounded-[1.75rem] bg-secondary">
                        {destination.image && (
                          <img
                            src={destination.image}
                            alt={destination.name}
                            loading="lazy"
                            className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.05]"
                          />
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                        <div className="absolute inset-x-5 bottom-5 flex items-end justify-between gap-4 text-white">
                          <div>
                            <p className="mb-1 text-xs font-medium uppercase tracking-[0.18em] text-white/75">
                              Explore destination
                            </p>
                            <h3 className="text-3xl font-medium tracking-tight">
                              {destination.name}
                            </h3>
                          </div>
                          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/90 text-foreground transition-transform group-hover:-translate-y-1 group-hover:translate-x-1">
                            <ArrowUpRight className="h-5 w-5" />
                          </span>
                        </div>
                      </div>
                      {/* {destination.description && <p className="mt-4 line-clamp-2 px-1 text-sm text-muted-foreground">{destination.description}</p>} */}
                    </DetailLink>
                  ))}
                </div>
              ) : (
                <p className="mt-8 text-muted-foreground">
                  No destinations found for this location.
                </p>
              )}
            </div>
          </section>
        )}

        {/* Info statement */}
        {/* <section className="px-6 py-20">
        <p className="display-md mx-auto max-w-5xl text-center" data-reveal>
          Vision 2030 is reshaping the Kingdom. We place you at the heart of it — with homes and investments in the{" "}
          <span className="text-primary">fastest-growing real estate market</span> in the region.
        </p>
      </section> */}

        <GigaProjects filters={{ country, city }} />

        {/* Process */}
        {/* <section className="px-6 py-20">
        <div className="mx-auto max-w-7xl">
          <SectionTitle word="How" rest=" we work" eyebrow="Four steps to the keys" />
          <div className="mt-16 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s, i) => (
              <div key={s.t} className="rounded-[2rem] bg-cream p-8" data-reveal>
                <p className="fancy text-5xl">{i + 1}</p>
                <h3 className="mt-10 text-2xl font-medium tracking-tight">{s.t}</h3>
                <p className="mt-3 text-lg text-muted-foreground">{s.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section> */}

        <WhyNajm />

        {/* Knowledge Hub */}
        <section id="insights" className="scroll-mt-28 px-6 py-20">
          <div className="mx-auto max-w-[1400px]">
            <div className="flex flex-wrap items-end justify-between gap-8">
              <SectionTitle
                word="Knowledge"
                rest=" Hub"
                eyebrow="Guides, market reports and buyer insight"
              />
              <Link
                href="/knowledge"
                className="flex items-center gap-2 text-lg hover:text-primary"
                data-reveal
              >
                All articles <ArrowUpRight className="h-5 w-5" />
              </Link>
            </div>
            {articlesLoaded && articles.length === 0 ? (
              <p className="mt-16 text-lg text-muted-foreground">New articles are coming soon.</p>
            ) : (
              <div className="mt-16 grid gap-x-6 gap-y-14 sm:grid-cols-2 lg:grid-cols-4">
                {articles.map((a) => (
                  <DetailLink
                    key={a.id}
                    href={`/knowledge/${a.slug}`}
                    className="group block"
                    data-reveal
                  >
                    <div className="relative aspect-[4/5] overflow-hidden rounded-[1.5rem] bg-cream">
                      <img
                        src={a.coverImage || "/images/p1.jpg"}
                        alt={a.title}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                      />
                      {(a.country || a.city) && (
                        <div className="pointer-events-none absolute inset-x-3.5 top-3.5 z-10 flex items-start justify-between gap-2">
                          {a.country && (
                            <span className="max-w-[45%] truncate rounded-full bg-white/95 px-3.5 py-1 text-[11px] font-semibold text-primary shadow-sm backdrop-blur-sm">
                              {a.country.name}
                            </span>
                          )}
                          {a.city && (
                            <span className="max-w-[55%] truncate rounded-full bg-white/95 px-3.5 py-1 text-[11px] font-semibold text-primary shadow-sm backdrop-blur-sm">
                              {a.city.name}
                            </span>
                          )}
                        </div>
                      )}
                      <span className="glass absolute bottom-4 right-4 flex h-11 w-11 translate-y-2 items-center justify-center rounded-full opacity-0 transition-all duration-500 group-hover:translate-y-0 group-hover:opacity-100">
                        <ArrowUpRight className="h-5 w-5" />
                      </span>
                    </div>
                    <p className="mt-5 text-sm text-muted-foreground">
                      {a.categoryLabel} · {a.readMinutes} min read
                    </p>
                    <p className="mt-2 text-xl font-medium leading-snug tracking-tight">
                      {a.title}
                    </p>
                  </DetailLink>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* FAQ + Contact */}
        <section id="contact" className="scroll-mt-28 px-6 py-20">
          <div className="mx-auto grid max-w-7xl gap-16 lg:grid-cols-2">
            <div>
              <SectionTitle word="Questions" rest="" />
              <div className="mt-12 flex flex-col gap-3">
                {FAQ.map((f, i) => (
                  <div key={f.q} className="rounded-[1.75rem] bg-cream" data-reveal>
                    <button
                      className="flex w-full items-center justify-between gap-6 p-6 text-left text-lg font-medium"
                      onClick={() => setFaq(faq === i ? null : i)}
                    >
                      {f.q}
                      {faq === i ? (
                        <Minus className="h-6 w-6 shrink-0 text-primary" />
                      ) : (
                        <Plus className="h-6 w-6 shrink-0 text-primary" />
                      )}
                    </button>
                    {faq === i && <p className="px-6 pb-6 text-lg text-muted-foreground">{f.a}</p>}
                  </div>
                ))}
              </div>
            </div>
            <div className="rounded-[2.5rem] bg-background p-2 lg:pt-0" data-reveal>
              <h2 className="display-lg">
                <span className="fancy">Talk</span> to us
              </h2>
              <p className="mb-10 mt-5 text-lg text-muted-foreground">
                Tell us what you're looking for — a private advisor will be in touch within 24
                hours.
              </p>
              <EnquiryForm cta="Send message" />
            </div>
          </div>
        </section>

        {/* Banner */}
        <section className="px-6 pb-28">
          <div
            className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-10 overflow-hidden rounded-[2.5rem] bg-cream p-10 md:flex-row md:items-center md:p-16"
            data-reveal
          >
            <h2 className="display-lg max-w-3xl">
              Your next <span className="fancy">address</span> is waiting.
            </h2>
            <Link
              href="/properties"
              className="flex shrink-0 items-center gap-3 rounded-full bg-ink px-8 py-4 text-lg text-ink-foreground transition-colors hover:bg-primary"
            >
              Browse properties <ArrowUpRight className="h-5 w-5" />
            </Link>
          </div>
        </section>
      </HomeFiltersContext.Provider>
    </main>
  );
}
