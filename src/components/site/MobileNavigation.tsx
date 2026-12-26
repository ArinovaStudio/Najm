"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowDownRight,
  ArrowUpRight,
  BookOpen,
  Building2,
  ChevronDown,
  Globe2,
  Home,
  Info,
  Mail,
  Phone,
  Users,
  Video,
  X,
} from "lucide-react";
import { WhatsappLogo } from "@phosphor-icons/react";

type Props = {
  pathname: string;
  countries: { name: string; cities: string[] }[];
  phone: string;
  whatsapp: string;
  onClose: () => void;
  onNavigate: (href: string) => void;
};

const primaryLinks = [
  { label: "Home", href: "/", icon: Home },
  { label: "Properties", href: "/properties", icon: Building2 },
];
const secondaryLinks = [
  { label: "Knowledge Hub", href: "/knowledge", icon: BookOpen },
  { label: "Our Team", href: "/our-team", icon: Users },
  { label: "About Us", href: "/about", icon: Info },
  { label: "Contact", href: "/contact", icon: Mail },
];

export function MobileNavigation({
  pathname,
  countries,
  phone,
  whatsapp,
  onClose,
  onNavigate,
}: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [internationalOpen, setInternationalOpen] = useState(false);
  const [advisorOpen, setAdvisorOpen] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = "hidden";
    const desktop = window.matchMedia("(min-width: 1280px)");
    const onResize = () => {
      if (desktop.matches) onClose();
    };
    desktop.addEventListener("change", onResize);
    onResize();
    return () => {
      desktop.removeEventListener("change", onResize);
      dialog.close();
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, [onClose]);

  const navLink = (item: (typeof primaryLinks)[number], prominent = false) => {
    const Icon = item.icon;
    const active =
      pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href + "/"));
    return (
      <Link
        key={item.href}
        href={item.href}
        aria-current={active ? "page" : undefined}
        onClick={(event) => {
          event.preventDefault();
          onNavigate(item.href);
        }}
        className={`group flex items-center gap-3 rounded-2xl px-3 py-3 transition-colors hover:bg-cream focus-visible:outline-2 focus-visible:outline-primary ${active ? "bg-primary text-primary-foreground hover:bg-primary" : "text-foreground"}`}
      >
        <span
          className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${active ? "bg-white/15" : "bg-cream text-primary"}`}
        >
          <Icon size={20} strokeWidth={1.7} aria-hidden="true" />
        </span>
        <span
          className={
            prominent ? "flex-1 text-xl font-medium tracking-tight" : "flex-1 text-base font-medium"
          }
        >
          {item.label}
        </span>
        <ArrowUpRight
          size={18}
          className={active ? "opacity-80" : "text-muted-foreground"}
          aria-hidden="true"
        />
      </Link>
    );
  };
  const whatsappHref = `https://wa.me/${whatsapp.replace(/\D/g, "")}`;
  return (
    <dialog
      ref={dialogRef}
      data-lenis-prevent=""
      aria-label="Website navigation"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="mobile-navigation fixed inset-0 m-0 h-[100dvh] overflow-y-auto overscroll-contain max-h-none w-full max-w-none border-0 bg-background p-0 text-foreground backdrop:bg-black/40"
    >
      <div className="flex min-h-full flex-col bg-[radial-gradient(ellipse_at_top_right,var(--cream),transparent_52%)] px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))] sm:px-8">
        <div className="mx-auto flex w-full max-w-xl flex-1 flex-col">
          <div className="flex items-center justify-between border-b border-border pb-4">
            <span className="text-xl font-medium tracking-tight">
              <span className="text-primary">Najm</span> Estates
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close navigation"
              className="grid h-11 w-11 place-items-center rounded-full border border-border bg-background text-primary shadow-sm"
            >
              <X size={21} aria-hidden="true" />
            </button>
          </div>
          <div className="pb-3 pt-6">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
              Explore Najm
            </p>
            <h2 className="mt-1 text-3xl font-medium tracking-tight">Navigation</h2>
          </div>
          <nav aria-label="Mobile navigation" className="space-y-1">
            {primaryLinks.map((item) => navLink(item, true))}
            <button
              type="button"
              aria-expanded={internationalOpen}
              aria-controls="mobile-international"
              onClick={() => setInternationalOpen(!internationalOpen)}
              className="flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left hover:bg-cream"
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-cream text-primary">
                <Globe2 size={20} strokeWidth={1.7} />
              </span>
              <span className="flex-1 text-xl font-medium tracking-tight">International</span>
              <ChevronDown size={18} className={internationalOpen ? "rotate-180" : ""} />
            </button>
            {internationalOpen && (
              <div
                id="mobile-international"
                className="ml-6 space-y-3 border-l border-border pl-4 pb-3"
              >
                {countries.length ? (
                  countries.map((country) => (
                    <div key={country.name}>
                      <Link
                        href={`/properties?country=${encodeURIComponent(country.name)}`}
                        onClick={(event) => {
                          event.preventDefault();
                          onNavigate(`/properties?country=${encodeURIComponent(country.name)}`);
                        }}
                        className="inline-flex min-h-10 items-center gap-2 font-semibold text-primary"
                      >
                        {country.name}
                        <ArrowDownRight size={15} />
                      </Link>
                      <div className="flex flex-wrap gap-2">
                        {country.cities.map((city) => {
                          const href = `/properties?country=${encodeURIComponent(country.name)}&city=${encodeURIComponent(city)}`;
                          return (
                            <Link
                              key={city}
                              href={href}
                              onClick={(event) => {
                                event.preventDefault();
                                onNavigate(href);
                              }}
                              className="rounded-full border border-border bg-background px-3 py-2 text-sm"
                            >
                              {city}
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground">No active countries</p>
                )}
              </div>
            )}
            <div className="my-3 border-t border-border" />
            {secondaryLinks.map((item) => navLink(item))}
          </nav>
          {(phone || whatsapp) && (
            <section className="mt-6 rounded-3xl bg-primary p-4 text-primary-foreground">
              <button
                type="button"
                aria-expanded={advisorOpen}
                aria-controls="mobile-advisor"
                onClick={() => setAdvisorOpen(!advisorOpen)}
                className="flex w-full items-center gap-3 text-left"
              >
                <span className="flex-1">
                  <span className="block text-xs uppercase tracking-[0.16em] opacity-80">
                    Personal assistance
                  </span>
                  <span className="mt-1 block text-lg font-medium">Speak to an Advisor</span>
                </span>
                <span className="grid h-10 w-10 place-items-center rounded-full bg-white/15">
                  <ChevronDown size={19} className={advisorOpen ? "rotate-180" : ""} />
                </span>
              </button>
              {advisorOpen && (
                <div
                  id="mobile-advisor"
                  className="mt-4 space-y-1 border-t border-white/20 pt-2 text-sm"
                >
                  {whatsapp && (
                    <a
                      href={whatsappHref}
                      target="_blank"
                      rel="noreferrer"
                      className="flex min-h-11 items-center gap-3"
                    >
                      <WhatsappLogo size={20} /> WhatsApp{" "}
                      <ArrowUpRight size={15} className="ml-auto" />
                    </a>
                  )}
                  {phone && (
                    <a
                      href={`tel:${phone.replace(/[^+\d]/g, "")}`}
                      className="flex min-h-11 items-center gap-3"
                    >
                      <Phone size={19} /> Call us
                    </a>
                  )}
                  {whatsapp ? (
                    <a
                      href={`${whatsappHref}?text=${encodeURIComponent("Hello, I would like to arrange an online meeting with a Najm Estates advisor.")}`}
                      target="_blank"
                      rel="noreferrer"
                      className="flex min-h-11 items-center gap-3"
                    >
                      <Video size={19} /> Book online meeting
                    </a>
                  ) : (
                    <Link
                      href="/contact?meeting=1"
                      onClick={(event) => {
                        event.preventDefault();
                        onNavigate("/contact?meeting=1");
                      }}
                      className="flex min-h-11 items-center gap-3"
                    >
                      <Video size={19} /> Book online meeting
                    </Link>
                  )}
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </dialog>
  );
}
