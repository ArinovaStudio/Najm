"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight, Clock3, Mail, MapPin, MessageCircle, Phone, Video } from "lucide-react";
import { EnquiryForm } from "@/components/site/EnquiryForm";
import {
  DEFAULT_CONTACT_SETTINGS,
  getMapLink,
  getMapUrl,
  type ContactSettingsData,
} from "@/lib/contact-settings";

const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;
const whatsappHref = (phone: string, message = "") => {
  const number = phone.replace(/\D/g, "");
  return number
    ? `https://wa.me/${number}${message ? `?text=${encodeURIComponent(message)}` : ""}`
    : "";
};

function Contact() {
  const [settings, setSettings] = useState<ContactSettingsData>(DEFAULT_CONTACT_SETTINGS);

  useEffect(() => {
    fetch("/api/contact-settings", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: ContactSettingsData | null) => data && setSettings(data))
      .catch(() => {});
  }, []);

  const mapUrl = getMapUrl(settings);
  const mapLink = getMapLink(settings);
  const phone = settings.phone.trim();
  const whatsapp = settings.whatsapp.trim();
  const email = settings.email.trim();
  const socials = [
    { label: "Instagram", href: settings.instagramUrl },
    { label: "LinkedIn", href: settings.linkedinUrl },
    { label: "X", href: settings.xUrl },
  ].filter((item) => item.href && /^https:\/\//i.test(item.href));

  const hasQuickActions = Boolean(whatsapp || phone);
  const hasCompanyDetails = Boolean(phone || email || settings.hours);

  return (
    <main className="px-4 pb-20 pt-28 md:px-6 md:pt-32">
      <div className="mx-auto max-w-[1240px]">
        {/* Editorial Bento Hero */}
        <header className={`grid gap-4 ${hasQuickActions ? "lg:grid-cols-[1.35fr_0.85fr]" : ""}`}>
          <div className="relative flex flex-col justify-between overflow-hidden rounded-[1.75rem] bg-gradient-to-br from-[#123329] via-[#183B32] to-[#1E4F40] p-7 text-white sm:p-10 lg:p-12">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-white/[0.04] blur-3xl"
            />
            <div className="relative">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-white/65">
                Najm Estates
              </p>
              <h1 className="mt-3 max-w-xl text-3xl font-medium leading-[1.12] tracking-tight sm:text-4xl lg:text-[3rem]">
                Let’s Talk Real Estate.
              </h1>
              <p className="mt-4 max-w-lg text-sm leading-relaxed text-white/80 sm:text-base lg:text-lg">
                Wherever you are in the world, your next property journey begins with a
                conversation.
              </p>
            </div>
            <p className="relative mt-8 inline-flex w-fit items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-xs font-medium tracking-wide text-white/90">
              Private advisory · Personal consultation
            </p>
          </div>

          {hasQuickActions && (
            <div className="flex flex-col justify-between rounded-[1.75rem] bg-[#F6F3EC] p-5 sm:p-6">
              <p className="px-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">
                Direct channels
              </p>
              <div className="mt-3 grid gap-2.5 sm:grid-cols-3 lg:grid-cols-1">
                {whatsapp && (
                  <a
                    href={whatsappHref(whatsapp)}
                    target="_blank"
                    rel="noreferrer"
                    className="group flex items-center gap-3.5 rounded-2xl bg-white p-3.5 transition-colors hover:bg-primary hover:text-white"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F6F3EC] text-primary transition-colors group-hover:bg-white/15 group-hover:text-white">
                      <MessageCircle className="h-4 w-4" strokeWidth={1.75} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold">WhatsApp</span>
                      <span className="block truncate text-xs text-muted-foreground group-hover:text-white/80">
                        Chat with an advisor
                      </span>
                    </span>
                    <ArrowUpRight
                      className="h-4 w-4 shrink-0 text-primary/60 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-white"
                      strokeWidth={1.75}
                    />
                  </a>
                )}
                {phone && (
                  <a
                    href={telHref(phone)}
                    className="group flex items-center gap-3.5 rounded-2xl bg-white p-3.5 transition-colors hover:bg-primary hover:text-white"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F6F3EC] text-primary transition-colors group-hover:bg-white/15 group-hover:text-white">
                      <Phone className="h-4 w-4" strokeWidth={1.75} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold">Call Us</span>
                      <span className="block truncate text-xs text-muted-foreground group-hover:text-white/80">
                        Speak directly
                      </span>
                    </span>
                    <ArrowUpRight
                      className="h-4 w-4 shrink-0 text-primary/60 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-white"
                      strokeWidth={1.75}
                    />
                  </a>
                )}
                {whatsapp && (
                  <a
                    href={whatsappHref(
                      whatsapp,
                      "Hello, I would like to arrange an online meeting with a Najm Estates advisor.",
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="group flex items-center gap-3.5 rounded-2xl bg-white p-3.5 transition-colors hover:bg-primary hover:text-white"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F6F3EC] text-primary transition-colors group-hover:bg-white/15 group-hover:text-white">
                      <Video className="h-4 w-4" strokeWidth={1.75} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold">Online Meeting</span>
                      <span className="block truncate text-xs text-muted-foreground group-hover:text-white/80">
                        Personal consultation
                      </span>
                    </span>
                    <ArrowUpRight
                      className="h-4 w-4 shrink-0 text-primary/60 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-white"
                      strokeWidth={1.75}
                    />
                  </a>
                )}
              </div>
            </div>
          )}
        </header>

        {/* Enquiry Form + Sticky Contact Details & Socials */}
        <div
          className={`mt-12 grid gap-8 lg:items-start lg:gap-10 ${
            hasCompanyDetails || socials.length > 0 ? "lg:grid-cols-[1.2fr_0.8fr]" : "lg:max-w-3xl"
          }`}
        >
          <section
            className="rounded-[1.75rem] bg-white p-2 sm:p-4"
            aria-labelledby="contact-form-title"
          >
            <div className="mb-7">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
                01 · Client enquiry
              </p>
              <h2
                id="contact-form-title"
                className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl"
              >
                Tell us how we can help.
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Share your property criteria and an advisor will reach out via your preferred
                method.
              </p>
            </div>
            <EnquiryForm contactMode cta="Submit Enquiry" />
          </section>

          {(hasCompanyDetails || socials.length > 0) && (
            <aside className="space-y-5 lg:sticky lg:top-28">
              {hasCompanyDetails && (
                <section
                  className="rounded-[1.75rem] bg-[#F6F3EC] p-6 sm:p-7"
                  aria-labelledby="company-contact-title"
                >
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
                    02 · Direct contact
                  </p>
                  <h2
                    id="company-contact-title"
                    className="mt-1.5 text-xl font-semibold tracking-tight sm:text-2xl"
                  >
                    Company contact details
                  </h2>

                  <div className="mt-5 divide-y divide-black/[0.07]">
                    {phone && (
                      <a
                        href={telHref(phone)}
                        className="group flex items-center gap-3.5 py-3.5 first:pt-0 last:pb-0"
                      >
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-primary transition-colors group-hover:bg-primary group-hover:text-white">
                          <Phone className="h-4 w-4" strokeWidth={1.75} />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-xs text-muted-foreground">Telephone</span>
                          <span className="font-semibold text-foreground transition-colors group-hover:text-primary">
                            {phone}
                          </span>
                        </span>
                      </a>
                    )}
                    {email && (
                      <a
                        href={`mailto:${email}`}
                        className="group flex min-w-0 items-center gap-3.5 py-3.5 first:pt-0 last:pb-0"
                      >
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-primary transition-colors group-hover:bg-primary group-hover:text-white">
                          <Mail className="h-4 w-4" strokeWidth={1.75} />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-xs text-muted-foreground">Email</span>
                          <span className="break-all font-semibold text-foreground transition-colors group-hover:text-primary">
                            {email}
                          </span>
                        </span>
                      </a>
                    )}
                    {settings.hours && (
                      <div className="flex items-center gap-3.5 py-3.5 first:pt-0 last:pb-0">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-primary">
                          <Clock3 className="h-4 w-4" strokeWidth={1.75} />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-xs text-muted-foreground">
                            Business hours · Saudi time
                          </span>
                          <span className="font-semibold text-foreground">{settings.hours}</span>
                        </span>
                      </div>
                    )}
                  </div>
                </section>
              )}

              {socials.length > 0 && (
                <section
                  className="rounded-[1.75rem] bg-[#F6F3EC]/75 p-6 sm:p-7"
                  aria-labelledby="social-title"
                >
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
                    Connect
                  </p>
                  <h2 id="social-title" className="mt-1.5 text-lg font-semibold tracking-tight">
                    Social media
                  </h2>
                  <div className="mt-4 flex flex-wrap gap-2.5">
                    {socials.map((social) => (
                      <a
                        key={social.label}
                        href={social.href}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-primary hover:text-primary-foreground sm:text-sm"
                      >
                        {social.label}
                        <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                      </a>
                    ))}
                  </div>
                </section>
              )}
            </aside>
          )}
        </div>

        {/* Office Locations & Interactive Map */}
        {(settings.offices.length > 0 || mapUrl) && (
          <section
            className="mt-14 border-t border-black/[0.08] pt-12 sm:mt-16 sm:pt-14"
            aria-labelledby="office-title"
          >
            <div className="flex flex-wrap items-end justify-between gap-4 pb-6">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
                  03 · Visit us
                </p>
                <h2
                  id="office-title"
                  className="mt-1.5 text-2xl font-semibold tracking-tight sm:text-3xl"
                >
                  Office location
                </h2>
              </div>
              {mapLink && (
                <a
                  href={mapLink}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-full bg-[#F6F3EC] px-4 py-2 text-xs font-semibold text-primary transition-colors hover:bg-primary hover:text-white sm:text-sm"
                >
                  Open location in Google Maps
                  <ArrowUpRight className="h-4 w-4" strokeWidth={1.75} />
                </a>
              )}
            </div>

            <div
              className={`grid gap-6 ${
                settings.offices.length > 0 && mapUrl ? "lg:grid-cols-[0.85fr_1.15fr]" : ""
              }`}
            >
              {settings.offices.length > 0 && (
                <div
                  className={`grid gap-3 ${
                    mapUrl ? "content-start" : "sm:grid-cols-2 lg:grid-cols-3"
                  }`}
                >
                  {settings.offices.map((office, index) => (
                    <article
                      key={`${office.city}-${index}`}
                      className="rounded-2xl bg-[#F6F3EC]/80 p-5 transition-colors hover:bg-[#F6F3EC]"
                    >
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-primary">
                        <MapPin className="h-4 w-4" strokeWidth={1.75} />
                      </span>
                      <h3 className="mt-4 text-base font-semibold text-foreground">
                        {office.city}
                      </h3>
                      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                        {office.address}
                      </p>
                    </article>
                  ))}
                </div>
              )}

              {mapUrl && (
                <div className="min-h-[320px] overflow-hidden rounded-[1.5rem] bg-[#F6F3EC] sm:min-h-[380px]">
                  <iframe
                    title={settings.mapTitle}
                    src={mapUrl}
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    allowFullScreen
                    className="h-full min-h-[320px] w-full border-0 sm:min-h-[380px]"
                  />
                </div>
              )}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

export default Contact;
