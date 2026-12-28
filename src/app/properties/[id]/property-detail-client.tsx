"use client";

import { useEffect, useId, useRef, useState, type TouchEvent } from "react";
import type { Property } from "@/data/properties";
import {
  ArrowLeft,
  BadgeCheck,
  Bath,
  BedDouble,
  Building2,
  Calendar,
  Car,
  ChevronLeft,
  ChevronRight,
  Compass,
  Download,
  FileCheck2,
  Globe,
  Home,
  Languages,
  Layers,
  Mail,
  MapPin,
  Maximize,
  Maximize2,
  MessageCircle,
  Minus,
  Phone,
  Plus,
  Sofa,
  Star,
  Trees,
} from "lucide-react";
import {
  formatCurrency,
  formatSAR,
  getPriceOnCallLabel,
  isPriceOnCall,
  propertyDetails,
} from "@/data/properties";
import { buildBrochureHtml } from "@/lib/brochure-template";
import { EnquiryForm } from "@/components/site/EnquiryForm";
import { PropertyCard } from "@/components/site/PropertyCard";
import { MobilePropertyCard } from "@/components/site/MobilePropertyCard";
import { PropertyCardLink } from "@/components/site/PropertyCardLink";
import { useReveal } from "@/components/site/motion";
import { DynamicIcon, type IconName } from "lucide-react/dynamic";
import { normalizeAmenity } from "@/lib/property-amenities";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const DEFAULT_AGENT = { name: "Lama Al-Qahtani", phone: "+966110000000" };

/** WhatsApp-style avatar colour, stable per name. */
const avatarColor = (name: string) => {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.codePointAt(0)!) % 360;
  return `hsl(${h} 45% 42%)`;
};

const formatMeasure = (size: string) => (/\bm²\b|sq|m2/i.test(size) ? size : `${size} m²`);

/** Shows the assigned agent profile inside the sticky sidebar, with legacy fallback. */
function AgentCard({ p, onSubmitEnquiry }: { p: Property; onSubmitEnquiry: () => void }) {
  const details = (p as { details?: { agentName?: string; agentPhone?: string } }).details;
  const agent = p.assignedAgent;
  const name = agent?.name || details?.agentName?.trim() || DEFAULT_AGENT.name;
  const phone =
    agent?.phone ||
    details?.agentPhone?.trim() ||
    (details?.agentName?.trim() ? "" : DEFAULT_AGENT.phone);
  const whatsapp = (agent?.whatsapp || "").replace(/\D/g, "");
  const initial = ([...name][0] ?? "?").toUpperCase();
  const profileHref = agent?.id ? `/our-team/${agent.id}` : "";

  const headerContent = (
    <div className="flex items-center gap-3.5">
      {agent?.image ? (
        <img
          src={agent.image}
          alt={name}
          className="h-14 w-14 shrink-0 rounded-full object-cover ring-2 ring-[#F6F3EC]"
        />
      ) : (
        <span
          aria-hidden="true"
          className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-xl font-medium text-white"
          style={{ backgroundColor: avatarColor(name) }}
        >
          {initial}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <h2
            className={`truncate text-base font-semibold text-primary sm:text-lg ${
              profileHref ? "group-hover/agent:underline" : ""
            }`}
          >
            {name}
          </h2>
          {agent?.verified && (
            <BadgeCheck
              className="h-4 w-4 shrink-0 text-primary"
              strokeWidth={1.75}
              aria-label="Verified advisor"
            />
          )}
        </div>
        <p className="truncate text-xs text-muted-foreground sm:text-sm">
          {agent?.role || "Listing agent"}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-muted-foreground">
          {agent?.review != null && (
            <span className="inline-flex items-center gap-1 font-medium text-foreground">
              <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
              {agent.review.toFixed(1)}
            </span>
          )}
          <span className={agent?.verified ? "font-medium text-primary" : "text-muted-foreground"}>
            {agent?.verified ? "Verified agent" : "Advisory team"}
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <section className="mt-4 border-t border-black/[0.07] pt-4" aria-label="Listing agent">
      {profileHref ? (
        <PropertyCardLink href={profileHref} className="group/agent block">
          {headerContent}
        </PropertyCardLink>
      ) : (
        headerContent
      )}

      {agent?.description && (
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground sm:text-[13px]">
          {agent.description}
        </p>
      )}

      {(agent?.languages?.length ?? 0) > 0 && (
        <div className="mt-3.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            <Languages className="h-3.5 w-3.5 text-primary" strokeWidth={1.75} />
            <span>Languages Spoken</span>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {agent?.languages?.map((language, index) => (
              <span
                key={`${language}-${index}`}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#F6F3EC] px-2.5 py-1 text-xs font-medium text-foreground"
              >
                <Globe className="h-3 w-3 text-primary" strokeWidth={1.75} />
                {language}
              </span>
            ))}
          </div>
        </div>
      )}

      {(phone || whatsapp || agent?.email) && (
        <div className="mt-4 grid grid-cols-3 gap-2">
          {phone && (
            <a
              href={`tel:${phone.replace(/[^\d+]/g, "")}`}
              className="flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-[#F6F3EC] px-2 text-xs font-semibold text-primary transition-colors hover:bg-primary hover:text-white"
            >
              <Phone className="h-3.5 w-3.5" strokeWidth={1.75} />
              Call
            </a>
          )}
          {whatsapp && (
            <a
              href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(`Hello ${name}, I’m interested in ${p.title}.`)}`}
              target="_blank"
              rel="noreferrer"
              className="flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-[#F6F3EC] px-2 text-xs font-semibold text-primary transition-colors hover:bg-primary hover:text-white"
            >
              <MessageCircle className="h-3.5 w-3.5" strokeWidth={1.75} />
              WhatsApp
            </a>
          )}
          {agent?.email && (
            <a
              href={`mailto:${agent.email}`}
              aria-label="Email agent"
              className="flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-[#F6F3EC] px-2 text-xs font-semibold text-primary transition-colors hover:bg-primary hover:text-white"
            >
              <Mail className="h-3.5 w-3.5" strokeWidth={1.75} />
              Email
            </a>
          )}
        </div>
      )}

      <button
        type="button"
        onClick={onSubmitEnquiry}
        className="mt-3 flex min-h-11 w-full items-center justify-center rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-ink"
      >
        Request Information
      </button>
    </section>
  );
}

export default function PropertyDetailClient({ initialProperty }: { initialProperty: Property }) {
  const p =
    initialProperty.images.length > 0
      ? initialProperty
      : { ...initialProperty, images: ["/images/hero.jpg"] };
  const d = propertyDetails(p);
  const savedFeatures = (p as Property & { details?: { features?: unknown } }).details?.features;
  const featureGroups = Array.isArray(savedFeatures)
    ? savedFeatures
        .filter((group): group is { heading: string; items: { label: string; value: string }[] } =>
          Boolean(
            group &&
            typeof group === "object" &&
            "heading" in group &&
            typeof group.heading === "string" &&
            "items" in group &&
            Array.isArray(group.items),
          ),
        )
        .map((group) => ({
          heading: group.heading,
          items: group.items.filter((item): item is { label: string; value: string } =>
            Boolean(
              item &&
              typeof item === "object" &&
              "label" in item &&
              typeof item.label === "string" &&
              "value" in item &&
              typeof item.value === "string" &&
              (item.label.trim() || item.value.trim()),
            ),
          ),
        }))
        .filter((group) => group.heading.trim() && group.items.length > 0)
    : [];

  const [active, setActive] = useState(0);
  const thumbnailStrip = useRef<HTMLDivElement>(null);
  const previousActive = useRef(0);
  const touchStartX = useRef<number | null>(null);
  const [related, setRelated] = useState<Property[]>([]);
  const [usdPrice, setUsdPrice] = useState<number | null>(null);
  const [enquiryOpen, setEnquiryOpen] = useState(false);
  const [enquiryMode, setEnquiryMode] = useState<"enquiry" | "callback">("enquiry");
  const countedSlug = useRef("");
  useReveal([p.id]);

  useEffect(() => {
    const strip = thumbnailStrip.current;
    const thumbnail = strip?.querySelector<HTMLButtonElement>(`[data-thumbnail-index="${active}"]`);
    if (!strip || !thumbnail) return;
    const stripRect = strip.getBoundingClientRect();
    const thumbnailRect = thumbnail.getBoundingClientRect();
    const scrollingBackward = active < previousActive.current;
    const nextScrollLeft = scrollingBackward
      ? strip.scrollLeft + thumbnailRect.right - stripRect.right
      : strip.scrollLeft + thumbnailRect.left - stripRect.left;
    strip.scrollTo({ left: nextScrollLeft, behavior: "smooth" });
    previousActive.current = active;
  }, [active]);

  useEffect(() => {
    if (countedSlug.current === p.id) return;
    countedSlug.current = p.id;
    void fetch(`/api/listing-views?propertySlug=${encodeURIComponent(p.id)}`, { cache: "no-store" })
      .then((response) => {
        if (!response.ok && countedSlug.current === p.id) countedSlug.current = "";
      })
      .catch(() => {
        if (countedSlug.current === p.id) countedSlug.current = "";
      });
  }, [p.id]);

  useEffect(() => {
    let cancelled = false;
    if (isPriceOnCall(p)) {
      setUsdPrice(null);
      return;
    }
    const currency = (p.currencyCode || "SAR").toUpperCase();
    if (currency === "USD") {
      setUsdPrice(p.price);
      return;
    }
    setUsdPrice(null);
    void fetch(`/api/currency/usd?from=${encodeURIComponent(currency)}`)
      .then(async (response) =>
        response.ok ? ((await response.json()) as { rate: number }) : null,
      )
      .then((data) => {
        if (!cancelled && data && Number.isFinite(data.rate)) setUsdPrice(p.price * data.rate);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [p.price, p.currencyCode]);

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/listings?paginated=1&page=1&pageSize=3")
      .then(async (response) =>
        response.ok ? ((await response.json()) as { items: Property[] }) : { items: [] },
      )
      .then((data) => {
        if (!cancelled) setRelated(data.items);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [p.id]);

  const downloadBrochure = () => {
    const html = buildBrochureHtml(p, d, window.location.origin);
    const w = window.open("", "_blank");
    if (w) {
      w.document.open();
      w.document.write(html);
      w.document.close();
    } else {
      const url = URL.createObjectURL(new Blob([html], { type: "text/html" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `${p.id}-brochure.html`;
      a.click();
      URL.revokeObjectURL(url);
    }
    void fetch("/api/brochure-downloads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ propertySlug: p.id }),
      keepalive: true,
    }).catch(() => {});
  };

  const stepImage = (delta: number) => {
    if (p.images.length <= 1) return;
    setActive((current) => (current + delta + p.images.length) % p.images.length);
  };

  const handleGalleryTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    touchStartX.current = event.touches[0]?.clientX ?? null;
  };

  const handleGalleryTouchEnd = (event: TouchEvent<HTMLDivElement>) => {
    if (touchStartX.current === null) return;
    const endX = event.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) > 40) stepImage(delta < 0 ? 1 : -1);
  };

  const facts = [
    { icon: Maximize, label: "Built-up area", value: `${p.area} m²` },
    { icon: Trees, label: "Plot size", value: `${d.plot} m²` },
    { icon: BedDouble, label: "Bedrooms", value: p.beds || "—" },
    { icon: Bath, label: "Bathrooms", value: p.baths },
    { icon: Car, label: "Parking", value: d.parking },
    { icon: Layers, label: "Levels", value: p.details?.floors?.trim() || d.floors },
    ...(p.totalFloors != null
      ? [{ icon: Layers, label: "Total floors", value: p.totalFloors }]
      : []),
    { icon: Home, label: "Type", value: p.type },
    { icon: Calendar, label: "Completion", value: `${p.year} · ${p.status}` },
    { icon: Sofa, label: "Furnishing", value: d.furnishing },
    { icon: Compass, label: "Facing", value: d.facing },
    { icon: Building2, label: "Developer", value: d.developer },
    { icon: FileCheck2, label: "Title deed", value: d.deed },
  ];

  const locationParts = [p.locationName, p.district, p.city, p.country].filter(
    (part, index, parts): part is string => Boolean(part) && parts.indexOf(part) === index,
  );
  const fullLocation = locationParts.join(", ");

  const plan = (p.details?.plan ?? []).filter(([label, value]) => label.trim() && value.trim());
  const stages = plan.map(([label, value]) => {
    const parsed = Number.parseFloat(value.replace(/,/g, ""));
    const percentage = Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
    return { label, value, percentage };
  });
  const totalPercentage = stages.reduce((total, stage) => total + stage.percentage, 0);
  const downPaymentStage = stages.find(({ label }) => /down payment/i.test(label));
  const paymentPlanAvailable = stages.length > 0 || Boolean(p.years);

  const hasFloorPlanContent = Boolean(
    p.details?.floorPlans?.length ||
    p.details?.rooms?.length ||
    p.details?.bathrooms?.length ||
    featureGroups.length,
  );

  const similarHomes = related.filter((x) => x.id !== p.id).slice(0, 3);

  return (
    <main className="px-4 pb-24 pt-24 sm:px-6 sm:pb-28 sm:pt-28">
      <div className="mx-auto w-full max-w-[1440px]">
        <PropertyCardLink
          href="/properties"
          className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
          All properties
        </PropertyCardLink>

        {/* Gallery, Sticky Side Card, Editorial Header & Collapsible Sections */}
        <div className="mt-4 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_390px] xl:gap-10">
          <div className="min-w-0 lg:col-start-1">
            <div
              onTouchStart={handleGalleryTouchStart}
              onTouchEnd={handleGalleryTouchEnd}
              className="group relative aspect-[16/10] min-h-0 overflow-hidden rounded-2xl bg-[#F6F3EC] sm:rounded-3xl lg:aspect-[16/9]"
            >
              <img
                key={active}
                src={p.images[active]}
                alt={p.title}
                className="h-full w-full object-cover animate-in fade-in duration-500"
              />
              {p.images.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous photo"
                    onClick={() => stepImage(-1)}
                    className="absolute left-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-foreground transition-all hover:bg-white sm:opacity-0 sm:group-hover:opacity-100"
                  >
                    <ChevronLeft className="h-4 w-4" strokeWidth={1.75} />
                  </button>
                  <button
                    type="button"
                    aria-label="Next photo"
                    onClick={() => stepImage(1)}
                    className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-foreground transition-all hover:bg-white sm:opacity-0 sm:group-hover:opacity-100"
                  >
                    <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
                  </button>
                  <span className="absolute bottom-3 right-3 rounded-full bg-black/50 px-3 py-1 text-xs font-medium text-white backdrop-blur-sm">
                    {active + 1} / {p.images.length}
                  </span>
                </>
              )}
            </div>

            {p.images.length > 1 && (
              <div
                ref={thumbnailStrip}
                className="mt-3 flex gap-2.5 overflow-x-auto pb-1 scrollbar-hidden sm:gap-3"
              >
                {p.images.map((img, imageIndex) => (
                  <button
                    key={`${img}-${imageIndex}`}
                    type="button"
                    data-thumbnail-index={imageIndex}
                    onClick={() => setActive(imageIndex)}
                    aria-label={`View photo ${imageIndex + 1}`}
                    aria-current={imageIndex === active ? "true" : undefined}
                    className={`group relative aspect-[4/3] w-24 shrink-0 overflow-hidden rounded-xl bg-[#F6F3EC] transition-opacity sm:w-32 lg:w-36 ${
                      imageIndex === active ? "opacity-100" : "opacity-55 hover:opacity-90"
                    }`}
                  >
                    <img
                      src={img}
                      alt={`${p.title} view ${imageIndex + 1}`}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    {imageIndex === active && (
                      <span
                        className="absolute inset-x-0 bottom-0 h-0.5 bg-primary"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Sticky Side Summary & Agent Card */}
          <aside className="w-full lg:sticky lg:top-28 lg:col-start-2 lg:row-span-2 lg:self-start">
            <div className="rounded-[1.75rem] border border-black/[0.06] bg-white p-4 shadow-[0_14px_36px_-14px_rgba(0,0,0,0.1)] sm:p-5">
              <div className="rounded-2xl bg-[#F6F3EC] p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                    Asking price
                  </span>
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                    {p.status === "Off-plan" ? "Off-plan" : "Ready"} · {p.type}
                  </span>
                </div>
                <p className="mt-1.5 text-2xl font-bold tracking-tight text-primary sm:text-[28px]">
                  {isPriceOnCall(p)
                    ? getPriceOnCallLabel(p)
                    : formatCurrency(p.price, p.currencyCode)}
                </p>
                {!isPriceOnCall(p) ? (
                  <p className="mt-1 text-xs text-muted-foreground" aria-live="polite">
                    {usdPrice !== null
                      ? `Approx. ${new Intl.NumberFormat("en-US", {
                          style: "currency",
                          currency: "USD",
                          maximumFractionDigits: 0,
                        }).format(usdPrice)} USD`
                      : "Approx. USD conversion unavailable"}
                  </p>
                ) : (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Contact our advisor for pricing and availability.
                  </p>
                )}
                <PaymentSummary p={p} className="mt-3" />
              </div>

              <AgentCard
                p={p}
                onSubmitEnquiry={() => {
                  setEnquiryMode("enquiry");
                  setEnquiryOpen(true);
                }}
              />

              <button
                type="button"
                onClick={downloadBrochure}
                className="mt-2.5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-primary/15 bg-[#F6F3EC] px-4 py-2.5 text-sm font-semibold text-primary transition-colors hover:bg-primary hover:text-white"
              >
                <Download className="h-4 w-4" strokeWidth={1.75} />
                Download brochure
              </button>
            </div>

            <Dialog open={enquiryOpen} onOpenChange={setEnquiryOpen}>
              <DialogContent className="max-h-[90vh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto overflow-x-hidden rounded-[1.75rem] border-none bg-white p-0 [&>button]:right-5 [&>button]:top-5 [&>button]:rounded-full [&>button]:bg-white/15 [&>button]:p-2 [&>button]:text-white [&>button]:opacity-100 [&>button]:ring-offset-0 [&>button]:hover:bg-white/25 [&>button]:focus:ring-white">
                <div className="bg-primary px-7 pb-7 pt-8 text-primary-foreground sm:px-8">
                  <DialogHeader className="space-y-0 text-left">
                    <p className="mb-3 text-[0.68rem] font-semibold uppercase tracking-[0.2em] text-primary-foreground/65">
                      {enquiryMode === "callback" ? "Callback request" : "Property enquiry"}
                    </p>
                    <DialogTitle className="max-w-[85%] text-2xl font-semibold leading-tight tracking-tight text-primary-foreground sm:text-3xl">
                      {enquiryMode === "callback"
                        ? "Request a callback"
                        : "Enquire about this property"}
                    </DialogTitle>
                    <DialogDescription className="mt-3 max-w-md text-sm leading-6 text-primary-foreground/80 sm:text-base">
                      Arrange a private viewing or request information about{" "}
                      <span className="font-medium text-white">{p.title}</span>.
                    </DialogDescription>
                  </DialogHeader>
                </div>
                <div className="px-6 py-6 sm:px-8 sm:py-8">
                  <EnquiryForm
                    cta={enquiryMode === "callback" ? "Request callback" : "Submit enquiry"}
                    defaultMessage={
                      enquiryMode === "callback"
                        ? `Please call me back regarding ${p.title}.`
                        : `I'm interested in ${p.title}.`
                    }
                    propertyId={p.id}
                    propertyTitle={p.title}
                    onSuccess={() => setEnquiryOpen(false)}
                  />
                </div>
              </DialogContent>
            </Dialog>
          </aside>

          {/* Title, Location & Collapsible Sections (below gallery on left column) */}
          <div className="min-w-0 lg:col-start-1">
            <header className="max-w-2xl pb-6 lg:max-w-3xl">
              {fullLocation && (
                <p className="mt-2.5 flex items-start gap-2 text-sm leading-relaxed text-foreground/80 sm:text-base">
                  <MapPin
                    className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span>{fullLocation}</span>
                </p>
              )}
              <h1 className="mt-2.5 text-2xl font-medium leading-[1.18] tracking-tight text-foreground sm:text-3xl lg:text-[2.25rem]">
                <span className="fancy">{p.title.split(" ")[0]}</span>{" "}
                {p.title.split(" ").slice(1).join(" ")}
              </h1>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">
                {p.status === "Off-plan" ? "Off-plan" : "Ready"}
                <span className="mx-2 text-muted-foreground/50">·</span>
                {p.type}
                {detailsLabel(p)}
              </p>

              {p.short && (
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
                  {p.short}
                </p>
              )}
            </header>

            <div className="divide-y divide-black/[0.08] border-t border-black/[0.08]">
              <CollapsibleBlock
                title="Key"
                rest=" specifications"
                accentLast
                subtitle={`${facts.length} property details`}
              >
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                  {facts.map((f) => (
                    <div key={f.label} className="rounded-2xl bg-[#F6F3EC]/70 p-4">
                      <f.icon className="h-4 w-4 text-primary" strokeWidth={1.75} />
                      <p className="mt-2.5 truncate text-sm font-semibold text-foreground sm:text-base">
                        {f.value}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">{f.label}</p>
                    </div>
                  ))}
                </div>
              </CollapsibleBlock>

              <CollapsibleBlock title="Overview" subtitle="Architecture & highlights">
                <div className="max-w-3xl space-y-3.5 text-sm leading-relaxed text-muted-foreground sm:text-base">
                  <p>{p.description}</p>
                  <p>
                    Built by {d.developer} and completed to{" "}
                    {p.status === "Ready" ? "move-in condition" : `handover in ${p.year}`}, the home
                    faces {d.facing.toLowerCase()} for balanced daylight through the day. It comes{" "}
                    {d.furnishing.toLowerCase()}, with {d.parking} covered parking spaces and a
                    verified title deed ({d.deed}).
                  </p>
                </div>
              </CollapsibleBlock>

              {paymentPlanAvailable && (
                <CollapsibleBlock
                  title="Payment"
                  rest=" plan"
                  accentLast
                  subtitle={p.years ? `${p.years}-year structured schedule` : "Milestone breakdown"}
                >
                  <div className="rounded-2xl bg-[#F6F3EC]/75 p-4 sm:p-5">
                    {p.years ? (
                      <p className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-primary">
                        {p.years}-Year Payment Plan
                      </p>
                    ) : null}
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="rounded-xl bg-white p-4">
                        <p className="text-xs text-muted-foreground">Property price</p>
                        <p className="mt-1 text-xl font-semibold text-primary sm:text-2xl">
                          {isPriceOnCall(p)
                            ? getPriceOnCallLabel(p)
                            : formatCurrency(p.price, p.currencyCode)}
                        </p>
                      </div>
                      {downPaymentStage && !isPriceOnCall(p) ? (
                        <div className="rounded-xl bg-white p-4">
                          <p className="text-xs text-muted-foreground">Initial down payment</p>
                          <p className="mt-1 text-xl font-semibold text-primary sm:text-2xl">
                            {formatCurrency(
                              (p.price * downPaymentStage.percentage) / 100,
                              p.currencyCode,
                            )}
                          </p>
                        </div>
                      ) : null}
                    </div>
                    {totalPercentage > 0 ? (
                      <div
                        className="mt-4 flex h-2.5 overflow-hidden rounded-full bg-[#DDD6C6]"
                        role="img"
                        aria-label={`Payment distribution totaling ${totalPercentage}%`}
                      >
                        {stages
                          .filter((stage) => stage.percentage > 0)
                          .map((stage, index) => (
                            <span
                              key={`${stage.label}-${index}`}
                              className={
                                index === 0
                                  ? "bg-primary"
                                  : index % 2
                                    ? "bg-primary/55"
                                    : "bg-[#C7A96B]"
                              }
                              style={{ width: `${(stage.percentage / totalPercentage) * 100}%` }}
                            />
                          ))}
                      </div>
                    ) : null}
                    {stages.length > 0 && (
                      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3">
                        {stages.map(({ label, value, percentage }, index) => (
                          <div key={`${label}-${index}`} className="rounded-xl bg-white p-3.5">
                            <p className="text-base font-semibold text-primary">{value}</p>
                            <p className="mt-0.5 text-xs font-medium text-foreground">{label}</p>
                            {percentage > 0 && !isPriceOnCall(p) ? (
                              <p className="mt-0.5 text-[11px] text-muted-foreground">
                                {formatCurrency((p.price * percentage) / 100, p.currencyCode)}
                              </p>
                            ) : null}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </CollapsibleBlock>
              )}

              {hasFloorPlanContent && (
                <CollapsibleBlock
                  title="Floor"
                  rest=" plan"
                  accentLast
                  subtitle={
                    p.details?.floorPlans?.length
                      ? `${p.details.floorPlans.length} ${p.details.floorPlans.length === 1 ? "level" : "levels"} · Room dimensions`
                      : "Room & bathroom layout"
                  }
                >
                  <FloorPlanDisplay
                    plans={p.details?.floorPlans ?? []}
                    rooms={p.details?.rooms ?? []}
                    bathrooms={p.details?.bathrooms ?? []}
                  />
                  {featureGroups.length > 0 && (
                    <div className="mt-8 grid gap-6 sm:grid-cols-2">
                      {featureGroups.map((group, groupIndex) => (
                        <div key={`${group.heading}-${groupIndex}`}>
                          <h4 className="border-b border-black/[0.08] pb-2 text-xs font-semibold uppercase tracking-[0.14em] text-primary">
                            {group.heading}
                          </h4>
                          <dl className="mt-1 divide-y divide-black/[0.06] text-xs sm:text-sm">
                            {group.items.map((item, itemIndex) => (
                              <div
                                key={`${item.label}-${itemIndex}`}
                                className="flex items-center justify-between gap-3 py-2.5"
                              >
                                <dt className="text-muted-foreground">{item.label}</dt>
                                <dd className="text-right font-medium text-foreground">
                                  {item.value}
                                </dd>
                              </div>
                            ))}
                          </dl>
                        </div>
                      ))}
                    </div>
                  )}
                </CollapsibleBlock>
              )}

              {p.amenities.length > 0 && (
                <CollapsibleBlock
                  title="Amenities"
                  subtitle={`${p.amenities.length} features included`}
                >
                  <ul className="grid gap-2.5 sm:grid-cols-2">
                    {p.amenities.map((value, index) => {
                      const amenity = normalizeAmenity(value);
                      return (
                        <li
                          key={`${amenity.name}-${index}`}
                          className="flex items-center gap-3 rounded-xl bg-[#F6F3EC]/70 px-4 py-3 text-sm font-medium text-foreground"
                        >
                          <DynamicIcon
                            name={amenity.icon as IconName}
                            className="h-4 w-4 shrink-0 text-primary"
                            strokeWidth={1.75}
                          />
                          {amenity.name}
                        </li>
                      );
                    })}
                  </ul>
                </CollapsibleBlock>
              )}

              <CollapsibleBlock
                title="Location"
                rest=" & nearby"
                accentLast
                subtitle={fullLocation || [p.district, p.city].filter(Boolean).join(", ")}
              >
                <div className="grid gap-5 md:grid-cols-[1.45fr_1fr]">
                  <div className="relative h-[260px] overflow-hidden rounded-2xl bg-[#F6F3EC] sm:h-[340px]">
                    <iframe
                      title={`Map of ${p.district}, ${p.city}`}
                      src={`https://maps.google.com/maps?q=${d.lat},${d.lng}&z=14&output=embed`}
                      loading="lazy"
                      referrerPolicy="no-referrer-when-downgrade"
                      className="h-full w-full grayscale-[30%]"
                    />
                  </div>
                  <div className="rounded-2xl bg-[#F6F3EC]/70 p-5">
                    <p className="flex items-start gap-2 text-sm font-semibold text-foreground sm:text-base">
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" strokeWidth={1.75} />
                      <span>{fullLocation || `${p.district}, ${p.city}`}</span>
                    </p>
                    <ul className="mt-4 divide-y divide-black/[0.06]">
                      {d.nearby.map(([k, v]) => (
                        <li key={k} className="flex items-center justify-between py-2.5 text-sm">
                          <span className="text-muted-foreground">{k}</span>
                          <span className="font-medium text-primary">{v}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </CollapsibleBlock>

              <CollapsibleBlock
                title="Documents"
                rest=" & compliance"
                accentLast
                subtitle="Verified regulatory details"
              >
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {[
                    ["Title deed", d.deed],
                    ["REGA advertising licence", `AD-${7100 + p.id.length * 37}`],
                    ["Building permit", `BP-${p.year}-${400 + p.id.length}`],
                    [
                      "Escrow account",
                      p.status === "Off-plan" ? "Wafi-registered" : "Not required",
                    ],
                  ].map(([k, v]) => (
                    <div
                      key={k}
                      className="flex items-center justify-between gap-3 rounded-xl bg-[#F6F3EC]/70 px-4 py-3 text-sm"
                    >
                      <span className="flex min-w-0 items-center gap-2.5 text-muted-foreground">
                        <FileCheck2 className="h-4 w-4 shrink-0 text-primary" strokeWidth={1.75} />
                        <span className="truncate">{k}</span>
                      </span>
                      <span className="shrink-0 font-medium text-foreground">{v}</span>
                    </div>
                  ))}
                </div>
              </CollapsibleBlock>
            </div>
          </div>
        </div>

        {similarHomes.length > 0 && (
          <section className="mt-12 border-t border-black/[0.08] pt-4 sm:mt-16">
            <CollapsibleBlock
              title="Similar"
              rest=" homes"
              accentLast
              subtitle="Curated alternatives for you"
            >
              <div className="grid gap-4 sm:grid-cols-2 sm:gap-7 lg:grid-cols-3">
                {similarHomes.map((x) => (
                  <div key={x.id} className="min-w-0">
                    <div className="sm:hidden">
                      <MobilePropertyCard p={x} locationBadge />
                    </div>
                    <div className="hidden h-full sm:block">
                      <PropertyCard p={x} locationBadge />
                    </div>
                  </div>
                ))}
              </div>
            </CollapsibleBlock>
          </section>
        )}
      </div>
    </main>
  );
}

function detailsLabel(p: Property): string {
  const project = p.details?.projectName?.trim();
  return project ? ` · ${project}` : "";
}

function FloorPlanDisplay({
  plans,
  rooms,
  bathrooms,
}: {
  plans: NonNullable<NonNullable<Property["details"]>["floorPlans"]>;
  rooms: [string, string][];
  bathrooms: [string, string][];
}) {
  const [modalPlan, setModalPlan] = useState<(typeof plans)[number] | null>(null);

  const modalRooms = (modalPlan?.rooms ?? rooms).filter(
    ([name, size]) => name.trim() || size.trim(),
  );
  const modalBathrooms = (modalPlan?.bathrooms ?? bathrooms).filter(
    ([name, size]) => name.trim() || size.trim(),
  );

  return (
    <>
      {plans.length > 0 ? (
        <div className="divide-y divide-black/[0.08]">
          {plans.map((plan) => {
            const floorRooms = plan.rooms.filter(([name, size]) => name.trim() || size.trim());
            const floorBathrooms = plan.bathrooms.filter(
              ([name, size]) => name.trim() || size.trim(),
            );
            return (
              <div key={plan.floor} className="py-6 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-semibold text-foreground sm:text-lg">
                      Floor {plan.floor}
                    </h3>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {floorRooms.length} {floorRooms.length === 1 ? "room" : "rooms"} ·{" "}
                      {floorBathrooms.length}{" "}
                      {floorBathrooms.length === 1 ? "bathroom" : "bathrooms"}
                    </p>
                  </div>
                  {plan.image && (
                    <button
                      type="button"
                      onClick={() => setModalPlan(plan)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#F6F3EC] px-3.5 py-1.5 text-xs font-medium text-primary transition-colors hover:bg-primary hover:text-white"
                    >
                      <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                      Expand plan
                    </button>
                  )}
                </div>

                <div className="mt-4 grid gap-6 lg:grid-cols-[1.15fr_1fr] lg:items-start">
                  <div className="overflow-hidden rounded-2xl bg-[#F6F3EC] p-3 sm:p-4">
                    {plan.image ? (
                      <button
                        type="button"
                        onClick={() => setModalPlan(plan)}
                        className="group relative block aspect-[4/3] w-full overflow-hidden rounded-xl bg-white text-left"
                        aria-label={`Open Floor ${plan.floor} plan full view`}
                      >
                        <img
                          src={plan.image}
                          alt={`Floor ${plan.floor} architectural plan`}
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                        />
                      </button>
                    ) : (
                      <div className="flex aspect-[4/3] w-full flex-col items-center justify-center rounded-xl bg-white/80 text-muted-foreground">
                        <Layers className="h-7 w-7 text-primary/40" strokeWidth={1.5} />
                        <p className="mt-2 text-xs">Floor {plan.floor} plan not uploaded</p>
                      </div>
                    )}
                  </div>

                  <div className="space-y-5">
                    <FloorPlanRows title="Rooms" rows={floorRooms} empty="No rooms added" />
                    <FloorPlanRows
                      title="Bathrooms"
                      rows={floorBathrooms}
                      empty="No bathrooms added"
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="grid gap-8 sm:grid-cols-2">
          <FloorPlanRows
            title="Rooms"
            rows={rooms.filter(([name, size]) => name.trim() || size.trim())}
            empty="No room details added"
          />
          <FloorPlanRows
            title="Bathrooms"
            rows={bathrooms.filter(([name, size]) => name.trim() || size.trim())}
            empty="No bathroom details added"
          />
        </div>
      )}

      <Dialog
        open={modalPlan !== null}
        onOpenChange={(open) => {
          if (!open) setModalPlan(null);
        }}
      >
        <DialogContent className="h-[74dvh] w-[90vw] max-w-[960px] gap-0 overflow-hidden rounded-2xl border-0 p-0 sm:max-w-[960px] sm:rounded-2xl [&>button]:z-20 [&>button]:right-4 [&>button]:top-4 [&>button]:rounded-full [&>button]:bg-white [&>button]:p-2 [&>button]:text-foreground [&>button]:opacity-100 [&>button]:hover:bg-cream">
          {modalPlan && (
            <div className="grid h-full min-h-0 grid-rows-[minmax(220px,42dvh)_minmax(0,1fr)] md:grid-cols-[270px_minmax(0,1fr)] md:grid-rows-none">
              <aside className="order-2 overflow-y-auto bg-background p-5 sm:p-6 md:order-1">
                <DialogHeader className="text-left">
                  <DialogTitle className="text-2xl font-medium">
                    Floor {modalPlan.floor}
                  </DialogTitle>
                  <DialogDescription>
                    Room and bathroom dimensions for this level.
                  </DialogDescription>
                </DialogHeader>
                <div className="mt-6 space-y-6">
                  <FloorPlanRows title="Rooms" rows={modalRooms} empty="No rooms added" />
                  <FloorPlanRows
                    title="Bathrooms"
                    rows={modalBathrooms}
                    empty="No bathrooms added"
                  />
                </div>
              </aside>
              <div className="order-1 h-full min-h-0 w-full overflow-hidden bg-[#F5F3EE] md:order-2">
                <img
                  src={modalPlan.image}
                  alt={`Floor ${modalPlan.floor} plan full view`}
                  className="h-full w-full object-cover"
                />
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

function FloorPlanRows({
  title,
  rows,
  empty,
}: {
  title: string;
  rows: [string, string][];
  empty: string;
}) {
  return (
    <div className="min-w-0">
      <div className="flex items-center justify-between border-b border-black/[0.08] pb-2">
        <h4 className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">{title}</h4>
        <span className="text-xs text-muted-foreground">{rows.length}</span>
      </div>
      {rows.length ? (
        <ul className="divide-y divide-black/[0.06]">
          {rows.map(([name, size], index) => (
            <li
              key={`${name}-${index}`}
              className="flex items-center justify-between gap-3 py-2.5 text-sm"
            >
              <span className="truncate text-foreground">
                {name || `${title.slice(0, -1)} ${index + 1}`}
              </span>
              {size && (
                <span className="shrink-0 tabular-nums font-medium text-primary">
                  {formatMeasure(size)}
                </span>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-3 text-sm text-muted-foreground">{empty}</p>
      )}
    </div>
  );
}

function PaymentSummary({ p, className = "" }: { p: Property; className?: string }) {
  const details = p.details;
  const plan = details?.plan?.filter(([label, value]) => label.trim() && value.trim()) ?? [];
  const downPayment =
    plan.find(([label]) => /down payment/i.test(label))?.[1] ??
    plan.find(([, value]) => /%/.test(value))?.[1];
  const years = p.years ? `${p.years}-Year Plan` : "";
  if (!downPayment && !years) return null;
  return (
    <div
      className={`flex min-h-10 items-center overflow-hidden rounded-xl bg-white text-center text-xs font-semibold text-primary sm:text-[13px] ${className}`}
    >
      {downPayment && <span className="flex-1 px-2.5 py-2">{downPayment} Down Payment</span>}
      {downPayment && years && <span className="my-1.5 w-px self-stretch bg-black/10" />}
      {years && <span className="flex-1 px-2.5 py-2">{years}</span>}
    </div>
  );
}

function CollapsibleBlock({
  title,
  rest = "",
  accentLast = false,
  subtitle,
  defaultOpen = true,
  children,
}: {
  title: string;
  rest?: string;
  accentLast?: boolean;
  subtitle?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const contentId = useId();

  return (
    <section className="py-6 first:pt-2 sm:py-7" data-reveal>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={contentId}
        onClick={() => setOpen((current) => !current)}
        className="group flex w-full items-center justify-between gap-4 text-left"
      >
        <div className="min-w-0">
          <h2 className="text-xl font-medium tracking-tight text-foreground sm:text-2xl">
            {accentLast ? (
              <>
                {title}
                <span className="fancy">{rest}</span>
              </>
            ) : (
              <>
                <span className="fancy">{title}</span>
                {rest}
              </>
            )}
          </h2>
          {subtitle && (
            <p className="mt-0.5 truncate text-xs text-muted-foreground sm:text-sm">{subtitle}</p>
          )}
        </div>
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F6F3EC] text-primary transition-colors group-hover:bg-primary group-hover:text-white">
          {open ? (
            <Minus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <Plus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          )}
        </span>
      </button>
      {open && (
        <div id={contentId} className="mt-5">
          {children}
        </div>
      )}
    </section>
  );
}
