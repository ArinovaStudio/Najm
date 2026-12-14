import type { Property } from "@/data/properties";

export const moneyUSD = (sar: number) =>
  `USD ${new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Math.round(sar / 3.75))} approx.`;

/** Derive normalized display metadata shared by vertical and mobile horizontal property cards. */
export function getPropertyCardMeta(p: Property, cityOnly = false) {
  const href = `/properties/${p.id}`;
  const location = cityOnly
    ? p.city
    : p.district
      ? [p.district, p.city].filter(Boolean).join(", ")
      : [p.city, p.country].filter(Boolean).join(", ");
  const details = p.details;
  const plan = details?.plan?.filter(([label, value]) => label.trim() && value.trim()) ?? [];
  const downPayment =
    plan.find(([label]) => /down payment/i.test(label))?.[1] ??
    plan.find(([, value]) => /%/.test(value))?.[1];
  const duration = p.years ? `${p.years}-Year Plan` : "";
  const parking = details?.parking;
  const highlights = (p.short || "")
    .split(/[.!;|\u2022]+/)
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 3);
  const advisor = p.assignedAgent;
  const phone = advisor?.phone?.replace(/[^+\d]/g, "") ?? "";
  const whatsapp = (advisor?.whatsapp || advisor?.phone || "").replace(/\D/g, "");
  const message = encodeURIComponent(
    `Hello, I’m interested in ${p.title} (${p.id}): ${typeof window === "undefined" ? "" : window.location.origin + href}`,
  );

  return {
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
    hasPropertyDetails: !!(
      p.beds > 0 ||
      p.area > 0 ||
      p.baths > 0 ||
      (typeof parking === "number" && parking > 0)
    ),
    hasPaymentDetails: !!(downPayment || duration),
    hasHighlights: highlights.length > 0,
  };
}
