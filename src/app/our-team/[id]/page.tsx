import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Award,
  BadgeCheck,
  BriefcaseBusiness,
  Globe,
  Languages,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Star,
  UserRound,
} from "lucide-react";
import { PropertyCard } from "@/components/site/PropertyCard";
import { MobilePropertyCard } from "@/components/site/MobilePropertyCard";
import { listingToProperty } from "@/lib/listing-property";
import { safeReturnTo } from "@/lib/navigation-return";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const agent = await prisma.agent.findUnique({
    where: { id },
    select: { name: true, role: true, description: true },
  });
  if (!agent) return { title: "Advisor Not Found" };
  return {
    title: `${agent.name} — ${agent.role}`,
    description:
      agent.description ||
      `${agent.name}, ${agent.role} at Najm Estates. View advisor profile and curated listings.`,
  };
}

export default async function AgentProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ from?: string | string[] }>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const returnTo = safeReturnTo(query.from, "/our-team");

  const agent = await prisma.agent.findUnique({
    where: { id },
    include: {
      listings: {
        where: { status: "LIVE" },
        orderBy: [{ featured: "desc" }, { publishedAt: "desc" }, { createdAt: "desc" }],
        include: {
          media: {
            where: { kind: "IMAGE", status: "READY" },
            orderBy: { position: "asc" },
            take: 10,
          },
          agent: true,
          project: { select: { name: true } },
          location: {
            select: {
              id: true,
              name: true,
              countryId: true,
              cityId: true,
              country: { select: { name: true } },
            },
          },
        },
      },
    },
  });

  if (!agent) notFound();

  const properties = agent.listings.map(listingToProperty);
  const phoneHref = agent.phone ? `tel:${agent.phone.replace(/[^+\d]/g, "")}` : "";
  const whatsappDigits = (agent.whatsapp || "").replace(/\D/g, "");
  const whatsappHref = whatsappDigits
    ? `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(`Hello ${agent.name}, I would like to connect regarding properties at Najm Estates.`)}`
    : "";
  const languages = agent.languages ?? [];
  const markets = agent.markets ?? [];
  const qualifications = agent.qualifications ?? [];

  return (
    <main className="px-4 pb-20 pt-28 md:px-6 md:pt-32">
      <div className="mx-auto max-w-[1320px]">
        <Link
          href={returnTo}
          className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
          Back
        </Link>

        <section className="overflow-hidden rounded-[1.75rem] border border-black/[0.06] bg-white p-4 shadow-[0_12px_32px_-12px_rgba(0,0,0,0.08)] sm:p-6 lg:p-8">
          <div className="grid gap-6 lg:grid-cols-[340px_minmax(0,1fr)] lg:gap-10">
            <div className="relative aspect-[4/4.5] overflow-hidden rounded-[1.25rem] bg-[#e8eee8] lg:aspect-auto lg:min-h-[400px]">
              {agent.image ? (
                <img
                  src={agent.image}
                  alt={agent.name}
                  className="h-full w-full object-cover object-top"
                />
              ) : (
                <div className="flex h-full min-h-[280px] flex-col items-center justify-center text-[#a9bbb0]">
                  <UserRound className="h-20 w-20" strokeWidth={1.5} />
                  <span className="mt-2 text-xs text-muted-foreground">Portrait not added</span>
                </div>
              )}
              {agent.verified && (
                <span className="absolute right-3.5 top-3.5 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3.5 py-1.5 text-xs font-semibold text-primary shadow-sm backdrop-blur-sm">
                  <BadgeCheck className="h-4 w-4" strokeWidth={1.75} />
                  Verified Advisor
                </span>
              )}
            </div>

            <div className="flex min-w-0 flex-col justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-cream px-3 py-1 text-xs font-semibold text-primary">
                    {agent.isLeadership ? "Leadership Team" : "Property & Investment Advisor"}
                  </span>
                  {agent.review != null && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-cream px-3 py-1 text-xs font-semibold text-foreground">
                      <Star className="h-3.5 w-3.5 text-amber-500" strokeWidth={1.75} />
                      {agent.review.toFixed(1)} Rating
                    </span>
                  )}
                </div>

                <h1 className="mt-4 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
                  {agent.name}
                </h1>
                <p className="mt-1.5 text-base font-medium text-primary sm:text-lg">{agent.role}</p>

                {agent.description && (
                  <p className="mt-4 max-w-3xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                    {agent.description}
                  </p>
                )}

                <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  <DetailTile
                    icon={<BriefcaseBusiness className="h-4 w-4 text-primary" strokeWidth={1.75} />}
                    label="Experience"
                    value={`${agent.experienceYears} ${agent.experienceYears === 1 ? "year" : "years"}`}
                  />
                  {agent.age > 0 && (
                    <DetailTile
                      icon={<UserRound className="h-4 w-4 text-primary" strokeWidth={1.75} />}
                      label="Age"
                      value={`${agent.age} years`}
                    />
                  )}
                  {agent.specialization && (
                    <DetailTile
                      icon={<Award className="h-4 w-4 text-primary" strokeWidth={1.75} />}
                      label="Specialization"
                      value={agent.specialization}
                    />
                  )}
                  {markets.length > 0 && (
                    <DetailTile
                      icon={<Globe className="h-4 w-4 text-primary" strokeWidth={1.75} />}
                      label="Markets Covered"
                      value={markets.join(", ")}
                    />
                  )}
                  {languages.length > 0 && (
                    <div className="rounded-xl border border-border/70 bg-cream/45 p-3.5">
                      <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                        <Languages className="h-4 w-4 text-primary" strokeWidth={1.75} />
                        <span>Languages</span>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {languages.map((language, index) => (
                          <span
                            key={`${language}-${index}`}
                            className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-primary"
                          >
                            {language}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                  {qualifications.length > 0 && (
                    <DetailTile
                      icon={<BadgeCheck className="h-4 w-4 text-primary" strokeWidth={1.75} />}
                      label="Qualifications"
                      value={qualifications.join(" · ")}
                    />
                  )}
                  {agent.address && (
                    <DetailTile
                      icon={<MapPin className="h-4 w-4 text-primary" strokeWidth={1.75} />}
                      label="Office Address"
                      value={agent.address}
                    />
                  )}
                  {agent.email && (
                    <DetailTile
                      icon={<Mail className="h-4 w-4 text-primary" strokeWidth={1.75} />}
                      label="Email"
                      value={agent.email}
                    />
                  )}
                  {agent.phone && (
                    <DetailTile
                      icon={<Phone className="h-4 w-4 text-primary" strokeWidth={1.75} />}
                      label="Phone"
                      value={agent.phone}
                    />
                  )}
                </div>
              </div>

              {(whatsappHref || phoneHref || agent.email) && (
                <div className="mt-6 flex flex-wrap gap-3 border-t border-black/[0.07] pt-5">
                  {whatsappHref && (
                    <a
                      href={whatsappHref}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-6 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
                    >
                      <MessageCircle className="h-4 w-4" strokeWidth={1.75} />
                      WhatsApp
                    </a>
                  )}
                  {phoneHref && (
                    <a
                      href={phoneHref}
                      className="inline-flex min-h-11 items-center gap-2 rounded-full bg-cream px-6 text-sm font-medium text-primary transition-colors hover:bg-primary hover:text-white"
                    >
                      <Phone className="h-4 w-4" strokeWidth={1.75} />
                      Call Advisor
                    </a>
                  )}
                  {agent.email && (
                    <a
                      href={`mailto:${agent.email}`}
                      className="inline-flex min-h-11 items-center gap-2 rounded-full bg-cream px-6 text-sm font-medium text-primary transition-colors hover:bg-primary hover:text-white"
                    >
                      <Mail className="h-4 w-4" strokeWidth={1.75} />
                      Send Email
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>

        <section className="mt-14" aria-labelledby="agent-properties-title">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-sm text-muted-foreground">Curated portfolio</p>
              <h2
                id="agent-properties-title"
                className="mt-1 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl"
              >
                Properties by {agent.name}
              </h2>
            </div>
            <span className="text-sm text-muted-foreground">
              {properties.length} {properties.length === 1 ? "property" : "properties"}
            </span>
          </div>

          {properties.length > 0 ? (
            <div className="mt-6 grid gap-4 sm:grid-cols-2 sm:gap-x-7 sm:gap-y-10 xl:grid-cols-3">
              {properties.map((property) => (
                <div key={property.id} className="min-w-0">
                  <div className="sm:hidden">
                    <MobilePropertyCard p={property} locationBadge />
                  </div>
                  <div className="hidden h-full sm:block">
                    <PropertyCard p={property} locationBadge />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-6 rounded-[1.5rem] bg-cream p-10 text-center">
              <p className="text-lg font-medium text-foreground">No active listings right now.</p>
              <p className="mt-2 text-sm text-muted-foreground">
                Contact {agent.name} directly for private or off-market opportunities.
              </p>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

function DetailTile({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl border border-border/70 bg-cream/45 p-3.5">
      <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
        {icon}
        <span>{label}</span>
      </div>
      <p className="mt-1.5 break-words text-sm font-medium leading-snug text-foreground">{value}</p>
    </div>
  );
}
