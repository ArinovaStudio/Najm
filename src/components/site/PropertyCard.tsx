import {
  BadgeCheck,
  Bath,
  BedDouble,
  CarFront,
  Maximize,
  MessageCircle,
  Phone,
} from "lucide-react";
import {
  formatCurrency,
  getPriceOnCallLabel,
  isPriceOnCall,
  type Property,
} from "@/data/properties";
import { PropertyCardLink } from "@/components/site/PropertyCardLink";
import { PropertyCardGallery } from "@/components/site/PropertyCardGallery";
import { getPropertyCardMeta, moneyUSD } from "@/components/site/property-card-meta";

export function PropertyCard({
  p,
  locationBadge = false,
  cityOnly = false,
}: {
  p: Property;
  locationBadge?: boolean;
  cityOnly?: boolean;
  showPaymentSummary?: boolean;
}) {
  const {
    href,
    location,
    details,
    downPayment,
    duration,
    parking,
    highlights,
    advisor,
    phone,
    whatsapp,
    message,
    hasPropertyDetails,
    hasPaymentDetails,
    hasHighlights,
  } = getPropertyCardMeta(p, cityOnly);

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-[1.5rem] border border-black/[0.06] bg-white p-2.5 shadow-[0_12px_32px_-12px_rgba(0,0,0,0.1)] transition-shadow hover:shadow-[0_16px_40px_-12px_rgba(0,0,0,0.16)] sm:p-3">
      <PropertyCardGallery
        images={p.images}
        title={p.title}
        href={href}
        className="aspect-[1.6/1] w-full rounded-[1.125rem]"
      >
        <div className="pointer-events-none absolute inset-x-3.5 top-3.5 z-10 flex items-start justify-between gap-2">
          <span
            className={`rounded-full px-3.5 py-1 text-[11px] font-semibold shadow-sm backdrop-blur-sm ${
              p.status === "Ready" ? "bg-white/95 text-primary" : "bg-[#F7F3EA]/95 text-[#2F2B1E]"
            }`}
          >
            {p.status === "Off-plan" ? "Off-plan" : "Ready"}
          </span>
          {locationBadge && location && (
            <span className="max-w-[70%] truncate rounded-full bg-white/95 px-3.5 py-1 text-[11px] font-semibold text-primary shadow-sm backdrop-blur-sm">
              {location}
            </span>
          )}
        </div>
      </PropertyCardGallery>

      <div className="flex flex-1 flex-col bg-white px-1.5 pb-1 pt-3 sm:px-2 sm:pt-3.5">
        <PropertyCardLink href={href} className="block">
          <div className="flex items-baseline justify-between gap-2">
            <p className="truncate text-[22px] font-bold leading-none tracking-tight text-primary sm:text-[25px]">
              {isPriceOnCall(p) ? getPriceOnCallLabel(p) : formatCurrency(p.price, p.currencyCode)}
            </p>
            <span className="shrink-0 text-[13px] text-muted-foreground">{p.type}</span>
          </div>
          {!isPriceOnCall(p) && (!p.currencyCode || p.currencyCode === "SAR") && (
            <p className="mt-1 text-[12px] leading-tight text-muted-foreground">
              {moneyUSD(p.price)}
            </p>
          )}
          <h3 className="mt-2.5 line-clamp-1 text-[16px] font-semibold leading-snug tracking-tight text-foreground sm:text-[17px]">
            {p.title}
          </h3>
          {details?.projectName && (
            <p className="mt-0.5 line-clamp-1 text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground">
              {details.projectName}
            </p>
          )}
        </PropertyCardLink>

        {hasPropertyDetails && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[12px] font-medium text-foreground/85">
            {p.beds > 0 && (
              <span className="flex items-center gap-1.5 whitespace-nowrap">
                <BedDouble className="h-3.5 w-3.5 shrink-0 text-primary" strokeWidth={1.75} />
                {p.beds} Beds
              </span>
            )}
            {p.area > 0 && (
              <span className="flex items-center gap-1.5 whitespace-nowrap">
                <Maximize className="h-3.5 w-3.5 shrink-0 text-primary" strokeWidth={1.75} />
                {p.area} m²
              </span>
            )}
            {p.baths > 0 && (
              <span className="flex items-center gap-1.5 whitespace-nowrap">
                <Bath className="h-3.5 w-3.5 shrink-0 text-primary" strokeWidth={1.75} />
                {p.baths} Baths
              </span>
            )}
            {typeof parking === "number" && parking > 0 && (
              <span className="flex items-center gap-1.5 whitespace-nowrap">
                <CarFront className="h-3.5 w-3.5 shrink-0 text-primary" strokeWidth={1.75} />
                {parking} Parking
              </span>
            )}
          </div>
        )}

        {hasPaymentDetails && (
          <div className="mt-3 flex items-center overflow-hidden rounded-xl bg-[#F6F3EC] text-center text-[12px] font-semibold text-primary sm:text-[13px]">
            {downPayment && <span className="flex-1 px-2.5 py-2">{downPayment} Down Payment</span>}
            {downPayment && duration && <span className="my-1.5 w-px self-stretch bg-black/10" />}
            {duration && <span className="flex-1 px-2.5 py-2">{duration}</span>}
          </div>
        )}

        {hasHighlights && (
          <div className="mt-2.5 flex flex-wrap items-center gap-y-0.5 text-[12px] leading-snug text-muted-foreground">
            {highlights.map((highlight, idx) => (
              <span key={`${highlight}-${idx}`} className="inline-flex items-center">
                {idx > 0 && (
                  <span className="mx-1.5 select-none text-muted-foreground/70" aria-hidden="true">
                    •
                  </span>
                )}
                <span>{highlight}</span>
              </span>
            ))}
          </div>
        )}

        <div className="mt-auto pt-2.5">
          <div className="flex items-center gap-2.5 border-t border-black/[0.07] pt-2.5">
            {advisor ? (
              <PropertyCardLink
                href={`/our-team/${advisor.id}`}
                className="group/advisor flex min-w-0 flex-1 items-center gap-2.5"
              >
                {advisor.image ? (
                  <img
                    src={advisor.image}
                    alt={advisor.name}
                    loading="lazy"
                    className="h-10 w-10 shrink-0 rounded-full object-cover"
                  />
                ) : (
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
                    {advisor.name.slice(0, 1)}
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1 truncate text-[14px] font-semibold leading-tight text-primary group-hover/advisor:underline">
                    {advisor.name}
                    {advisor.verified && (
                      <BadgeCheck
                        className="h-3.5 w-3.5 shrink-0"
                        strokeWidth={1.75}
                        aria-label="Verified"
                      />
                    )}
                  </span>
                  <span className="mt-0.5 block truncate text-[12px] leading-tight text-muted-foreground">
                    {advisor.role}
                  </span>
                </span>
              </PropertyCardLink>
            ) : (
              <span className="flex-1 text-[12px] text-muted-foreground">Contact Najm Estates</span>
            )}
            {whatsapp && (
              <a
                href={`https://wa.me/${whatsapp}?text=${message}`}
                target="_blank"
                rel="noreferrer"
                aria-label={`WhatsApp ${advisor?.name ?? "advisor"} about ${p.title}`}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F6F3EC] text-primary transition-colors hover:bg-primary hover:text-white"
              >
                <MessageCircle
                  className="h-[18px] w-[18px]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </a>
            )}
            {phone && (
              <a
                href={`tel:${phone}`}
                aria-label={`Call ${advisor?.name ?? "advisor"}`}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F6F3EC] text-primary transition-colors hover:bg-primary hover:text-white"
              >
                <Phone className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
