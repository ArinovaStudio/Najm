"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  BadgeCheck,
  BriefcaseBusiness,
  Building2,
  Compass,
  Globe,
  Languages,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  Sparkles,
  UserRound,
} from "lucide-react";
import { LoadingLink } from "@/components/site/LoadingLink";
import { useReveal } from "@/components/site/motion";

type AssignedListing = { id: string; title: string; slug: string; city: string };
type Agent = {
  id: string;
  name: string;
  role: string;
  phone: string;
  whatsapp: string | null;
  experienceYears: number;
  verified: boolean;
  address: string;
  languages: string[];
  specialization: string;
  markets: string[];
  qualifications: string[];
  description: string | null;
  image: string | null;
  isLeadership: boolean;
  sortOrder: number;
  listings: AssignedListing[];
};

const STANDARDS = [
  {
    icon: Compass,
    title: "Knowledge Before Advice",
    description: "Continuous training and a thorough understanding of the markets we serve.",
  },
  {
    icon: Sparkles,
    title: "Analysis Before Recommendation",
    description: "Property recommendations guided by research, value and suitability.",
  },
  {
    icon: ShieldCheck,
    title: "Clients Before Transactions",
    description: "Your requirements and long-term objectives remain central to our approach.",
  },
  {
    icon: Globe,
    title: "Relationships Beyond Ownership",
    description: "Responsive communication and continued support beyond the purchase.",
  },
];

function phoneLink(phone: string) {
  return `tel:${phone.replace(/[^+\d]/g, "")}`;
}

function whatsappLink(number: string, text = "") {
  const digits = number.replace(/\D/g, "");
  return digits ? `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ""}` : "";
}

function ProfileCard({ agent }: { agent: Agent }) {
  const whatsApp = agent.whatsapp || "";
  const profileHref = `/our-team/${agent.id}`;
  const listingCount = agent.listings.length;

  return (
    <article
      className="group/card flex flex-col overflow-hidden rounded-[1.5rem] bg-[#F6F3EC]/75 p-2.5 transition-colors duration-300 hover:bg-[#F6F3EC] sm:p-3"
      data-reveal
    >
      <LoadingLink
        href={profileHref}
        className="group relative block aspect-[4/3.2] w-full overflow-hidden rounded-[1.15rem] bg-[#e8eee8]"
      >
        {agent.image ? (
          <img
            src={agent.image}
            alt={agent.name}
            loading="lazy"
            className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center text-[#a9bbb0]">
            <UserRound className="h-14 w-14" strokeWidth={1.5} />
            <span className="mt-2 text-xs text-muted-foreground">Portrait not added</span>
          </div>
        )}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover/card:opacity-100"
        />
        <div className="pointer-events-none absolute inset-x-3 top-3 flex items-start justify-between gap-2">
          {listingCount > 0 ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-primary backdrop-blur-sm">
              <Building2 className="h-3 w-3" strokeWidth={1.75} />
              {listingCount} {listingCount === 1 ? "property" : "properties"}
            </span>
          ) : (
            <span />
          )}
          {agent.verified && (
            <span className="inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-primary backdrop-blur-sm">
              <BadgeCheck className="h-3.5 w-3.5" strokeWidth={1.75} />
              Verified
            </span>
          )}
        </div>
      </LoadingLink>

      <div className="flex flex-col px-1.5 pb-1 pt-3.5 sm:px-2">
        <LoadingLink href={profileHref} className="group/name block">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-lg font-semibold tracking-tight text-foreground transition-colors group-hover/name:text-primary sm:text-xl">
              {agent.name}
            </h3>
            {agent.experienceYears > 0 && (
              <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-foreground/80">
                {agent.experienceYears} {agent.experienceYears === 1 ? "yr" : "yrs"} exp
              </span>
            )}
          </div>
          <p className="mt-1 text-xs font-semibold uppercase tracking-[0.08em] text-primary">
            {agent.role}
          </p>
        </LoadingLink>

        {(agent.specialization || agent.markets.length > 0 || agent.languages.length > 0) && (
          <div className="mt-3 space-y-2.5 border-t border-black/[0.06] pt-3 text-xs text-muted-foreground sm:text-[13px]">
            {agent.specialization && (
              <p className="flex items-start gap-2">
                <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" strokeWidth={1.75} />
                <span className="line-clamp-2 leading-relaxed text-foreground/85">
                  {agent.specialization}
                </span>
              </p>
            )}
            {agent.markets.length > 0 && (
              <p className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" strokeWidth={1.75} />
                <span className="line-clamp-1">{agent.markets.join(", ")}</span>
              </p>
            )}
            {agent.languages.length > 0 && (
              <div className="rounded-xl bg-white px-3.5 py-2.5">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
                  <Languages className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                  Speaks
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {agent.languages.map((language, index) => (
                    <span
                      key={`${language}-${index}`}
                      className="inline-flex items-center rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary sm:text-[13px]"
                    >
                      {language}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="pt-4">
          <div className="flex items-center gap-2 border-t border-black/[0.06] pt-3">
            <LoadingLink
              href={profileHref}
              className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-semibold text-primary-foreground transition-colors hover:bg-ink sm:text-sm"
            >
              View Profile
              <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
            </LoadingLink>
            {whatsApp && (
              <a
                href={whatsappLink(
                  whatsApp,
                  `Hello ${agent.name}, I would like to connect regarding properties at Najm Estates.`,
                )}
                target="_blank"
                rel="noreferrer"
                aria-label={`WhatsApp ${agent.name}`}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-primary transition-colors hover:bg-primary hover:text-white"
              >
                <MessageCircle className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </a>
            )}
            {agent.phone && (
              <a
                href={phoneLink(agent.phone)}
                aria-label={`Call ${agent.name}`}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-primary transition-colors hover:bg-primary hover:text-white"
              >
                <Phone className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

export default function OurTeamPage() {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [selectedLanguage, setSelectedLanguage] = useState<string>("All");

  useEffect(() => {
    let active = true;
    fetch("/api/agents", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load team profiles.");
        return response.json() as Promise<Agent[]>;
      })
      .then((rows) => {
        if (active && Array.isArray(rows))
          setAgents(
            rows.map((agent) => ({
              ...agent,
              languages: agent.languages ?? [],
              markets: agent.markets ?? [],
              qualifications: agent.qualifications ?? [],
              listings: agent.listings ?? [],
            })),
          );
      })
      .catch(() => {
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const leadership = useMemo(() => agents.filter((agent) => agent.isLeadership), [agents]);
  const advisors = useMemo(() => agents.filter((agent) => !agent.isLeadership), [agents]);
  const advisorLanguages = useMemo(
    () =>
      Array.from(new Set(advisors.flatMap((agent) => agent.languages).filter(Boolean))).sort(
        (a, b) => a.localeCompare(b),
      ),
    [advisors],
  );
  const visibleAdvisors = useMemo(
    () =>
      selectedLanguage === "All"
        ? advisors
        : advisors.filter((agent) =>
            agent.languages.some((lang) => lang.toLowerCase() === selectedLanguage.toLowerCase()),
          ),
    [advisors, selectedLanguage],
  );
  const totalLanguages = useMemo(
    () => new Set(agents.flatMap((agent) => agent.languages).filter(Boolean)).size,
    [agents],
  );
  const totalMarkets = useMemo(
    () => new Set(agents.flatMap((agent) => agent.markets).filter(Boolean)).size,
    [agents],
  );
  const totalListings = useMemo(
    () => agents.reduce((sum, agent) => sum + agent.listings.length, 0),
    [agents],
  );

  useReveal([agents.length, loading, visibleAdvisors.length]);

  return (
    <main className="px-4 pb-20 pt-28 md:px-6 md:pt-32">
      <div className="mx-auto max-w-[1280px]">
        {/* Editorial Bento Hero */}
        <header className="grid gap-4 lg:grid-cols-[1.45fr_0.75fr]" data-reveal>
          <div className="relative flex flex-col justify-between overflow-hidden rounded-[1.75rem] bg-gradient-to-br from-[#123329] via-[#183B32] to-[#1E4F40] p-7 text-white sm:p-11 lg:p-12">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-white/[0.04] blur-3xl"
            />
            <div className="relative">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/65">
                Najm Estates Advisory
              </p>
              <h1 className="mt-4 max-w-2xl text-3xl font-medium leading-[1.12] tracking-tight sm:text-4xl lg:text-[3.1rem]">
                The People Behind Your Property Journey.
              </h1>
              <p className="mt-5 max-w-xl text-sm leading-relaxed text-white/75 sm:text-base">
                Real estate decisions deserve more than a sales conversation. Our team combines
                market knowledge, analytical thinking and personal attention to help you discover
                opportunities that align with your ambitions.
              </p>
            </div>

            <div className="relative mt-8 flex flex-wrap items-center gap-3">
              {leadership.length > 0 && (
                <a
                  href="#leadership-title"
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-white px-5 text-xs font-semibold text-primary transition-colors hover:bg-[#F6F3EC] sm:text-sm"
                >
                  Meet Leadership
                </a>
              )}
              {advisors.length > 0 && (
                <a
                  href="#advisors-title"
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-white/12 px-5 text-xs font-semibold text-white transition-colors hover:bg-white/20 sm:text-sm"
                >
                  Browse Advisors
                </a>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
            <div className="flex flex-col justify-between rounded-[1.75rem] bg-[#F6F3EC] p-6 sm:p-7">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">
                Advisory at a glance
              </p>
              <div className="mt-5 grid grid-cols-2 gap-4">
                <div>
                  <p className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                    {loading ? "—" : agents.length}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">Team specialists</p>
                </div>
                <div>
                  <p className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                    {loading ? "—" : totalListings}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">Active listings</p>
                </div>
                <div>
                  <p className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                    {loading ? "—" : totalLanguages}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">Languages spoken</p>
                </div>
                <div>
                  <p className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                    {loading ? "—" : totalMarkets}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">Markets covered</p>
                </div>
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-[1.75rem] bg-[#F6F3EC]/70 p-6 sm:p-7">
              <p className="text-base font-medium leading-snug text-foreground sm:text-lg">
                “Professional expertise. Personal commitment.”
              </p>
              <Link
                href="/contact"
                className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline sm:text-sm"
              >
                Arrange a private consultation
                <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
              </Link>
            </div>
          </div>
        </header>

        {loading && (
          <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <div className="h-96 animate-pulse rounded-[1.5rem] bg-[#F6F3EC]" />
            <div className="h-96 animate-pulse rounded-[1.5rem] bg-[#F6F3EC]" />
            <div className="hidden h-96 animate-pulse rounded-[1.5rem] bg-[#F6F3EC] lg:block" />
          </div>
        )}
        {error && (
          <p className="mt-10 rounded-2xl bg-[#F6F3EC] p-6 text-sm text-muted-foreground">
            Team profiles are temporarily unavailable. Please try again later.
          </p>
        )}
        {!loading && !error && agents.length === 0 && (
          <p className="mt-10 rounded-2xl bg-[#F6F3EC] p-8 text-center text-sm text-muted-foreground">
            Team profiles will appear here when confirmed profiles are added.
          </p>
        )}

        {/* 01 Leadership — Sticky Left Intro + 2-Col Cards */}
        {!loading && !error && leadership.length > 0 && (
          <section
            className="mt-16 border-t border-black/[0.08] pt-12 sm:mt-20 sm:pt-14"
            aria-labelledby="leadership-title"
          >
            <div className="grid gap-8 lg:grid-cols-[310px_minmax(0,1fr)] lg:gap-10">
              <div className="lg:sticky lg:top-28 lg:self-start">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
                  01 · Leadership
                </p>
                <h2
                  id="leadership-title"
                  className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl"
                >
                  Leadership Team
                </h2>
                <p className="mt-2 text-sm font-medium text-primary">
                  Setting the direction. Defining the standards.
                </p>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  Our leadership is driven by a shared commitment to intelligent property
                  acquisition, professional excellence and lasting client relationships.
                </p>
                <span className="mt-5 inline-flex rounded-full bg-[#F6F3EC] px-3.5 py-1 text-xs font-semibold text-primary">
                  {leadership.length} {leadership.length === 1 ? "Leader" : "Leaders"}
                </span>
              </div>

              <div className="grid items-start gap-5 sm:grid-cols-2">
                {leadership.map((agent) => (
                  <ProfileCard key={agent.id} agent={agent} />
                ))}
              </div>
            </div>
          </section>
        )}

        {/* 02 Advisors — Split Header with Language Filter + 3-Col Grid */}
        {!loading && !error && advisors.length > 0 && (
          <section
            className="mt-16 border-t border-black/[0.08] pt-12 sm:mt-20 sm:pt-14"
            aria-labelledby="advisors-title"
          >
            <div className="grid gap-6 pb-8 lg:grid-cols-[1fr_1.1fr] lg:items-end">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
                  02 · Advisory
                </p>
                <h2
                  id="advisors-title"
                  className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl"
                >
                  Property &amp; Investment Advisors
                </h2>
                <p className="mt-2 text-sm font-medium text-primary sm:text-base">
                  Understanding your ambitions. Finding the right opportunities.
                </p>
              </div>
              <div className="space-y-4">
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Our advisors focus on understanding your requirements, simplifying complex
                  property decisions and guiding you through every stage of your acquisition
                  journey—locally or internationally.
                </p>
                {advisorLanguages.length > 1 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="mr-1 inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                      <Languages className="h-3.5 w-3.5 text-primary" strokeWidth={1.75} />
                      Filter by language
                    </span>
                    {["All", ...advisorLanguages].map((lang) => {
                      const active = selectedLanguage === lang;
                      return (
                        <button
                          key={lang}
                          type="button"
                          onClick={() => setSelectedLanguage(lang)}
                          className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                            active
                              ? "bg-primary text-primary-foreground"
                              : "bg-[#F6F3EC] text-foreground/80 hover:bg-primary/15 hover:text-primary"
                          }`}
                        >
                          {lang}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <div className="grid items-start gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {visibleAdvisors.map((agent) => (
                <ProfileCard key={agent.id} agent={agent} />
              ))}
            </div>
          </section>
        )}

        {/* 03 Standards — Sticky Left Summary Card + 2x2 Grid */}
        <section
          className="mt-16 border-t border-black/[0.08] pt-12 sm:mt-20 sm:pt-14"
          aria-labelledby="standards-title"
        >
          <div className="grid gap-8 lg:grid-cols-[340px_minmax(0,1fr)] lg:items-start">
            <div className="rounded-[1.75rem] bg-[#F6F3EC] p-6 sm:p-8 lg:sticky lg:top-28">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
                03 · Standards
              </p>
              <h2
                id="standards-title"
                className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl"
              >
                Our Professional Standards
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                The principles that guide every conversation, market analysis, and long-term client
                partnership at Najm Estates.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {STANDARDS.map((standard, index) => (
                <article
                  key={standard.title}
                  className="rounded-2xl bg-[#F6F3EC]/75 p-6 transition-colors hover:bg-[#F6F3EC]"
                  data-reveal
                >
                  <div className="flex items-center justify-between">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-primary">
                      <standard.icon className="h-4 w-4" strokeWidth={1.75} />
                    </span>
                    <span className="text-xs font-semibold tracking-[0.16em] text-primary/55">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                  </div>
                  <h3 className="mt-5 text-base font-semibold text-foreground sm:text-lg">
                    {standard.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {standard.description}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Bottom Split CTA Banner */}
        <section
          className="relative mt-16 overflow-hidden rounded-[1.75rem] bg-gradient-to-br from-[#14392F] via-[#18523f] to-[#1E624C] p-7 text-white sm:mt-20 sm:p-12"
          aria-labelledby="team-contact-title"
          data-reveal
        >
          <div className="grid gap-8 lg:grid-cols-[1.3fr_0.7fr] lg:items-center">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-white/85">
                <BriefcaseBusiness className="h-3.5 w-3.5" strokeWidth={1.75} />
                Private Consultation
              </span>
              <h2
                id="team-contact-title"
                className="mt-4 text-2xl font-medium sm:text-3xl lg:text-4xl"
              >
                Good Decisions Begin With Good Conversations.
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/80 sm:text-base">
                Wherever you are in your property journey, our team is here to help you take the
                next step with confidence.
              </p>
            </div>

            <div className="flex flex-wrap gap-3 lg:justify-end">
              <Link
                href="/contact"
                className="inline-flex min-h-12 items-center gap-2 rounded-full bg-white px-6 text-sm font-semibold text-primary transition-colors hover:bg-[#F6F3EC]"
              >
                Speak to an Advisor
                <ArrowUpRight className="h-4 w-4" strokeWidth={1.75} />
              </Link>
              <Link
                href="/properties"
                className="inline-flex min-h-12 items-center gap-2 rounded-full bg-white/12 px-6 text-sm font-semibold text-white transition-colors hover:bg-white/20"
              >
                Explore Properties
              </Link>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
