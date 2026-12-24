"use client";
import { useEffect, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { formatBudget, formatDeadline, type FutureProject } from "@/lib/future-projects";
import { TeamMembers } from "@/components/site/TeamMembers";
import { DEFAULT_WHY_NAJM, splitAccent, type WhyNajmSettingsData } from "@/lib/why-najm";
import { WhyNajmIcon } from "@/components/site/WhyNajmIcon";
import {
  CATEGORY_GROUPS,
  PROPERTY_CATEGORIES,
  type HomeSearchOptions,
} from "@/lib/home-search-options";
import { CATEGORY_LABELS, CATEGORY_TYPES } from "@/lib/property-categories";

/** Giga projects: a responsive image accordion, with details on the active project. */
export function GigaProjects({ filters = {} }: { filters?: { country?: string; city?: string } }) {
  const [projects, setProjects] = useState<FutureProject[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/future-projects", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load projects.");
        return response.json() as Promise<FutureProject[]>;
      })
      .then((items) => {
        if (!cancelled) setProjects(items);
      })
      .catch(() => {
        if (!cancelled) setProjects([]);
      })
      .finally(() => {
        if (!cancelled) setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const matchesRegion = (project: FutureProject) => {
    const region = project.region.toLowerCase();
    const cityMatch = !filters.city || region.includes(filters.city.toLowerCase());
    const countryMatch = !filters.country || region.includes(filters.country.toLowerCase());
    return cityMatch && countryMatch;
  };
  const exactProjects = projects.filter(matchesRegion);
  const cityProjects = filters.city
    ? projects.filter((project) =>
        project.region.toLowerCase().includes(filters.city!.toLowerCase()),
      )
    : [];
  const countryProjects = filters.country
    ? projects.filter((project) =>
        project.region.toLowerCase().includes(filters.country!.toLowerCase()),
      )
    : [];
  const visibleProjects = (
    exactProjects.length
      ? exactProjects
      : cityProjects.length
        ? cityProjects
        : countryProjects.length
          ? countryProjects
          : projects
  ).slice(0, 5);
  useEffect(() => {
    setActiveIndex(0);
  }, [filters.country, filters.city, visibleProjects.length]);
  const activeProject = visibleProjects[activeIndex];
  if (loaded && visibleProjects.length === 0) return null;

  return (
    <section id="projects" className="relative bg-ink text-ink-foreground">
      <div className="py-16 lg:py-20">
        <div className="mx-auto w-full max-w-[1440px] px-6">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <p className="mb-4 text-lg opacity-60">Upcoming & under construction</p>
              {/* <h2 className="display-lg">The <span className="fancy">Sovereign</span> Giga Projects</h2> */}
              <h2 className="display-lg">
                Upcoming <span className="fancy">Projects</span>
              </h2>
            </div>
          </div>
        </div>
        <div className="mx-auto mt-10 w-full max-w-[1440px] px-6">
          {!loaded ? (
            <div
              aria-hidden
              className="h-[520px] animate-pulse rounded-[2.5rem] bg-ink-foreground/10"
            />
          ) : (
            <div
              className="flex h-[520px] gap-3 overflow-x-auto pb-2 md:h-[580px] md:overflow-hidden"
              aria-label="Upcoming projects"
            >
              {visibleProjects.map((project, index) => {
                const isActive = index === activeIndex;
                return (
                  <button
                    key={project.id}
                    type="button"
                    aria-pressed={isActive}
                    aria-label={`${project.name}${isActive ? ", selected" : ", show project details"}`}
                    onMouseEnter={() => setActiveIndex(index)}
                    onFocus={() => setActiveIndex(index)}
                    onClick={() => setActiveIndex(index)}
                    className={`group relative h-full min-w-[64px] shrink-0 overflow-hidden rounded-[2rem] text-left transition-[flex-grow,flex-basis] duration-1000 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-[flex-grow] md:min-w-0 ${isActive ? "basis-[78vw] grow-[10] md:basis-0" : "basis-[64px] grow md:basis-0"}`}
                  >
                    <img
                      src={project.image}
                      alt={project.imageAlt || project.name}
                      loading={index === activeIndex ? "eager" : "lazy"}
                      className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                    />
                    <span className="absolute inset-0 bg-black/25 transition-colors duration-500 group-hover:bg-black/15" />
                    <span
                      className={`absolute left-6 top-5 text-6xl font-medium tracking-tighter text-white/90 transition-opacity md:text-8xl ${isActive ? "opacity-100" : "opacity-0"}`}
                    >
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span
                      className={`absolute z-10 whitespace-nowrap text-base font-semibold text-white transition-all duration-500 ${isActive ? "bottom-6 left-6 rotate-0 md:bottom-8 md:left-8" : "bottom-16 left-1/2 -translate-x-1/2 rotate-90 md:bottom-20"}`}
                    >
                      {project.name}
                    </span>
                    {isActive && (
                      <span className="absolute inset-x-2 bottom-2 z-10 grid gap-5 rounded-[1.5rem] bg-ink/65 p-5 text-white backdrop-blur-xl md:inset-x-5 md:bottom-5 md:grid-cols-[1.4fr_1fr] md:gap-6 md:p-8">
                        <span className="block min-w-0">
                          <span className="block text-sm opacity-80">
                            {project.status}
                            {project.region ? ` · ${project.region}` : ""}
                          </span>
                          <span className="mt-2 block text-2xl font-medium tracking-tight md:text-4xl">
                            {project.name}
                          </span>
                          {project.text && (
                            <span className="mt-3 line-clamp-3 block max-w-xl text-sm opacity-85 md:text-base">
                              {project.text}
                            </span>
                          )}
                        </span>
                        <span className="flex flex-col justify-between gap-4">
                          <span className="grid grid-cols-2 gap-3">
                            <span>
                              <span className="block text-xs opacity-70 md:text-sm">
                                Est. deadline
                              </span>
                              <span className="mt-1 block text-sm font-medium md:text-base">
                                {formatDeadline(project)}
                              </span>
                            </span>
                            <span>
                              <span className="block text-xs opacity-70 md:text-sm">Budget</span>
                              <span className="mt-1 block text-sm font-medium md:text-base">
                                {project.budget === null
                                  ? "Not disclosed"
                                  : formatBudget(project.budget)}
                              </span>
                            </span>
                          </span>
                          <a
                            href="#contact"
                            onClick={(event) => event.stopPropagation()}
                            className="inline-flex w-fit items-center gap-2 rounded-full bg-primary px-5 py-3 text-sm text-primary-foreground transition-colors hover:bg-background hover:text-foreground"
                          >
                            Register interest <ArrowUpRight className="h-4 w-4" />
                          </a>
                        </span>
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

const CATEGORY_IMAGES = { residential: "/images/p2.jpg", commercial: "/images/p3.jpg" } as const;
const MAX_TYPES_SHOWN = 5;

/** Residential / Commercial cards. Their property types come from Admin → Search filters (the homepage Property type options). */
function PropertyTypeCards() {
  const [options, setOptions] = useState<Pick<
    HomeSearchOptions,
    "residentialTypes" | "commercialTypes"
  > | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/home-search-options", { cache: "no-store" })
      .then((response) =>
        response.ok
          ? (response.json() as Promise<HomeSearchOptions>)
          : Promise.reject(new Error("Could not load property types.")),
      )
      .then((data) => {
        if (!cancelled) setOptions(data);
      })
      .catch((error) => console.error("Property types could not be loaded", error));
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {PROPERTY_CATEGORIES.map((category) => {
        const items = options
          ? options[CATEGORY_GROUPS[category]]
          : CATEGORY_TYPES[category].map((value) => ({ value, label: value }));
        const extra = items.length - MAX_TYPES_SHOWN;
        const href = `/properties?category=${category}`;
        const pill =
          "rounded-full bg-background px-4 py-0.5 text-sm text-foreground transition-colors hover:bg-primary hover:text-primary-foreground";
        return (
          <div key={category} className="flex gap-5 rounded-[2rem] bg-cream p-3" data-reveal>
            <Link
              href={href}
              aria-label={`Browse ${CATEGORY_LABELS[category]} properties`}
              className="shrink-0"
            >
              <img
                src={CATEGORY_IMAGES[category]}
                alt={CATEGORY_LABELS[category]}
                loading="lazy"
                className="h-32 w-32 rounded-[1.5rem] object-cover md:h-40 md:w-40"
              />
            </Link>
            <div className="flex-1 py-3 pr-3">
              <Link
                href={href}
                className="group flex items-center justify-between gap-3 text-xl font-medium"
              >
                {CATEGORY_LABELS[category]}
                <ArrowUpRight className="h-5 w-5 text-primary opacity-60 transition-opacity group-hover:opacity-100" />
              </Link>
              {items.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {items.slice(0, MAX_TYPES_SHOWN).map((item) => (
                    <Link
                      key={item.value}
                      href={`${href}&type=${encodeURIComponent(item.value)}`}
                      className={pill}
                    >
                      {item.label}
                    </Link>
                  ))}
                  {extra > 0 && (
                    <Link href={href} className={`${pill} text-primary`}>
                      +{extra} more
                    </Link>
                  )}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Why Najm: green intro + stats, cream service pillars, white features + team. Intro, stats and promises are managed in Admin → Why Najm / Promises. */
export function WhyNajm() {
  const [s, setS] = useState<WhyNajmSettingsData | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/why-najm", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load Why Najm.");
        return response.json() as Promise<WhyNajmSettingsData>;
      })
      .then((data) => {
        if (!cancelled) setS(data);
      })
      .catch((error) => {
        console.error("Why Najm could not be loaded", error);
        if (!cancelled) setS(DEFAULT_WHY_NAJM);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Hold the space until the admin's content arrives, so default text never flashes first.
  if (!s) return <section id="why-najm" aria-hidden className="min-h-[70vh]" />;

  return (
    <section id="why-najm" className="scroll-mt-24">
      <div className="overflow-hidden bg-[#073e31] pt-10 text-[#fff9ed] md:pt-14">
        <div className="mx-auto w-full px-5 md:px-[4vw]">
          <div className="flex flex-col items-center text-center">
            <div aria-hidden="true" className="mb-3 flex items-center gap-3 text-[#e5c895]">
              <span className="h-px w-12 bg-current md:w-20" />
              <svg viewBox="0 0 24 24" className="h-6 w-6 fill-current"><path d="M12 0c1.6 6.9 4.1 9.4 12 12-7.9 2.6-10.4 5.1-12 12C10.4 17.1 7.9 14.6 0 12 7.9 9.4 10.4 6.9 12 0Z" /></svg>
              <span className="h-px w-12 bg-current md:w-20" />
            </div>
            <h2 className="font-[family-name:var(--font-display)] text-[clamp(2rem,4.4vw,4.5rem)] font-normal leading-tight" data-reveal>
              {s.headingAccent}{s.headingAccent && " "}<span className="italic">{s.heading}</span>
            </h2>
            {s.intro && (
              <p className="mt-4 max-w-3xl text-base leading-relaxed text-[#fff9ed]/80 md:text-lg" data-reveal>{s.intro}</p>
            )}
          </div>
          {s.stats.length > 0 && (
            <div className="mt-8 grid grid-cols-2 md:mt-12 lg:grid-cols-3" aria-label="Why Najm highlights">
              {s.stats.map((stat, i) => (
                <article key={`${stat.value}-${i}`} data-reveal
                  className={`flex min-w-0 flex-col items-center gap-2 border-[#e5c895]/30 px-3 py-4 text-center lg:flex-row lg:gap-4 lg:px-6 lg:py-5 lg:text-left ${i >= 2 ? "max-lg:border-t" : ""} ${i >= 3 ? "lg:border-t" : ""} ${i % 2 === 1 ? "max-lg:border-l" : ""} ${i % 3 !== 0 ? "lg:border-l" : ""}`}>
                  <WhyNajmIcon name={stat.icon} aria-hidden="true" className="h-8 w-8 shrink-0 text-[#e5c895] lg:h-11 lg:w-11" strokeWidth={1.5} />
                  <div className="min-w-0">
                    <h3 className="text-base font-semibold leading-tight md:text-xl lg:text-2xl">{stat.value}</h3>
                    <p className="mt-1 text-xs leading-snug text-[#fff9ed]/80 md:text-base">{stat.label}</p>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
        <img src="/images/OutlinerBuilding.png" alt="" aria-hidden="true" width={2305} height={416} loading="lazy"
          className="mt-5 block h-24 w-full object-cover object-center opacity-40 md:mt-8 md:h-auto" />
      </div>

      {(s.pillarsTitle || s.pillars.length > 0) && (
        <div className="bg-cream px-6 py-16 md:py-24">
          <div className="mx-auto max-w-[1440px]">
            {s.pillarsTitle && (() => {
              const [before, accent, after] = splitAccent(s.pillarsTitle, s.pillarsAccent);
              return (
                <h3 className="text-[clamp(1.8rem,2.8vw,2.75rem)] font-medium leading-tight tracking-tight" data-reveal>
                  {before}<span className="text-primary">{accent}</span>{after}
                </h3>
              );
            })()}
            <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {s.pillars.map((p, i) => (
                <article key={`${p.title}-${i}`} className="rounded-[2rem] bg-background p-7 md:p-8" data-reveal>
                  <span className="flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground">
                    <WhyNajmIcon name={p.icon} aria-hidden="true" className="h-6 w-6" />
                  </span>
                  <h4 className="mt-10 text-2xl font-medium leading-tight tracking-tight">{p.title}</h4>
                  {p.description && <p className="mt-3 text-base leading-relaxed text-muted-foreground">{p.description}</p>}
                </article>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* <div className="bg-background px-6 py-12">
        <div className="mx-auto max-w-[1440px]">
          <PropertyTypeCards />

          <div className="mt-12 flex flex-wrap items-end justify-between gap-6">
            <h3 className="display-md" data-reveal>The <span className="fancy">people</span> behind Najm</h3>
            <Link href="/about" className="flex items-center gap-2 text-lg text-primary hover:opacity-70" data-reveal>Meet the full team <ArrowUpRight className="h-5 w-5" /></Link>
          </div>
          <div className="mt-10">
            <TeamMembers />
          </div>
        </div>
      </div> */}
    </section>
  );
}
