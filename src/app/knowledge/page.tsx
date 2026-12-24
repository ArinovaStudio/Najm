"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, BookOpen, Clock3, Search, X } from "lucide-react";
import { DetailLink } from "@/components/site/DetailLink";
import { useReveal } from "@/components/site/motion";

type Article = {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  categoryLabel: string;
  coverImage: string | null;
  readMinutes: number;
  publishedAt: string | null;
  country: { id: string; name: string } | null;
  city: { id: string; name: string } | null;
};

const FALLBACK_IMG = "/images/p1.jpg";

function formatPublishedDate(iso: string | null) {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

function Knowledge() {
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [cat, setCat] = useState("All");
  const [query, setQuery] = useState("");

  useEffect(() => {
    let active = true;

    async function fetchArticles() {
      try {
        const response = await fetch("/api/articles", {
          cache: "no-store",
        });

        if (!response.ok) {
          throw new Error("Failed to fetch articles.");
        }

        const rows: Article[] = await response.json();

        if (active) {
          setArticles(Array.isArray(rows) ? rows : []);
        }
      } catch (err) {
        console.error("Knowledge Hub fetch failed:", err);

        if (active) {
          setError(true);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void fetchArticles();

    return () => {
      active = false;
    };
  }, []);

  const cats = useMemo(
    () => ["All", ...Array.from(new Set(articles.map((article) => article.categoryLabel)))],
    [articles],
  );

  const countByCategory = useMemo(() => {
    const counts: Record<string, number> = { All: articles.length };
    for (const article of articles) {
      counts[article.categoryLabel] = (counts[article.categoryLabel] ?? 0) + 1;
    }
    return counts;
  }, [articles]);

  const needle = query.trim().toLowerCase();
  const filteredArticles = useMemo(
    () =>
      articles.filter((article) => {
        if (cat !== "All" && article.categoryLabel !== cat) return false;
        if (!needle) return true;
        return (
          article.title.toLowerCase().includes(needle) ||
          (article.excerpt ?? "").toLowerCase().includes(needle) ||
          article.categoryLabel.toLowerCase().includes(needle)
        );
      }),
    [articles, cat, needle],
  );

  // Only feature the first article when there are enough others to fill
  // the grid below it; with fewer, every article uses the same card size.
  const showLead = filteredArticles.length >= 4 && !needle;
  const lead = showLead ? filteredArticles[0] : undefined;
  const rest = showLead ? filteredArticles.slice(1) : filteredArticles;

  const gridCols =
    rest.length === 1
      ? "sm:grid-cols-1 max-w-md"
      : rest.length === 2
        ? "sm:grid-cols-2"
        : "sm:grid-cols-2 lg:grid-cols-3";

  useReveal([cat, needle, articles.length, loading]);

  return (
    <main className="px-4 pb-24 pt-28 md:px-6 md:pt-32">
      <div className="mx-auto max-w-[1280px]">
        {/* Editorial Bento Hero */}
        <header className="grid gap-4 lg:grid-cols-[1.4fr_0.8fr]" data-reveal>
          <div className="relative flex flex-col justify-between overflow-hidden rounded-[1.75rem] bg-gradient-to-br from-[#123329] via-[#183B32] to-[#1E4F40] p-7 text-white sm:p-11 lg:p-12">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-white/[0.04] blur-3xl"
            />
            <div className="relative">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/65">
                Najm Insights · Editorial
              </p>
              <h1 className="mt-3 max-w-2xl text-3xl font-medium leading-[1.12] tracking-tight sm:text-4xl lg:text-[3.1rem]">
                Knowledge Hub
              </h1>
              <p className="mt-4 max-w-xl text-sm leading-relaxed text-white/80 sm:text-base lg:text-lg">
                Clear, practical insight on buying, investing and living in Saudi Arabia.
              </p>
            </div>

            <div className="relative mt-8 flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-xs font-medium text-white/90">
                <BookOpen className="h-3.5 w-3.5" strokeWidth={1.75} />
                Market reports, buyer guides &amp; legal briefings
              </span>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-[1.75rem] bg-[#F6F3EC] p-6 sm:p-7">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">
                Explore library
              </p>
              <div className="mt-4 grid grid-cols-2 gap-4">
                <div>
                  <p className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                    {loading ? "—" : articles.length}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">Published articles</p>
                </div>
                <div>
                  <p className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                    {loading ? "—" : Math.max(0, cats.length - 1)}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">Covered topics</p>
                </div>
              </div>
            </div>

            <div className="mt-6 space-y-3">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  strokeWidth={1.75}
                />
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search guides, topics…"
                  aria-label="Search articles"
                  className="w-full rounded-full bg-white py-2.5 pl-10 pr-9 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-primary/30"
                />
                {query && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => setQuery("")}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    <X className="h-4 w-4" strokeWidth={1.75} />
                  </button>
                )}
              </div>
              <Link
                href="/contact"
                className="inline-flex items-center gap-1.5 px-1 text-xs font-semibold text-primary hover:underline"
              >
                Looking for tailored advisory? Speak to our team
                <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
              </Link>
            </div>
          </div>
        </header>

        {/* Category Filter Strip */}
        {!loading && articles.length > 0 && (
          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-b border-black/[0.08] pb-5">
            <div className="flex flex-wrap gap-2">
              {cats.map((category) => {
                const active = cat === category;
                return (
                  <button
                    key={category}
                    type="button"
                    onClick={() => setCat(category)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                      active
                        ? "bg-primary text-primary-foreground"
                        : "bg-[#F6F3EC] text-foreground/80 hover:bg-primary/15 hover:text-primary"
                    }`}
                  >
                    <span>{category}</span>
                    <span
                      className={`text-[11px] ${active ? "text-primary-foreground/75" : "text-muted-foreground"}`}
                    >
                      {countByCategory[category] ?? 0}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="text-xs font-medium text-muted-foreground">
              {filteredArticles.length} {filteredArticles.length === 1 ? "article" : "articles"}
            </p>
          </div>
        )}

        {/* Loading Skeletons */}
        {loading && (
          <div className="mt-10 space-y-8">
            <div className="h-72 animate-pulse rounded-[1.75rem] bg-[#F6F3EC]" />
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              <div className="h-80 animate-pulse rounded-[1.5rem] bg-[#F6F3EC]" />
              <div className="h-80 animate-pulse rounded-[1.5rem] bg-[#F6F3EC]" />
              <div className="hidden h-80 animate-pulse rounded-[1.5rem] bg-[#F6F3EC] lg:block" />
            </div>
          </div>
        )}

        {!loading && error && (
          <p className="mt-10 rounded-2xl bg-[#F6F3EC] p-6 text-sm text-muted-foreground">
            Articles are temporarily unavailable. Please try again later.
          </p>
        )}

        {!loading && !error && articles.length === 0 && (
          <div className="mt-10 rounded-[1.75rem] bg-[#F6F3EC] p-10 text-center">
            <h2 className="text-2xl font-medium">No articles published yet</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Our latest insights and guides will appear here once published.
            </p>
          </div>
        )}

        {!loading && !error && articles.length > 0 && filteredArticles.length === 0 && (
          <div className="mt-10 rounded-[1.75rem] bg-[#F6F3EC] p-10 text-center">
            <h2 className="text-xl font-medium">No matching articles</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Try a different keyword or reset your category filter.
            </p>
            <button
              type="button"
              onClick={() => {
                setCat("All");
                setQuery("");
              }}
              className="mt-5 rounded-full bg-primary px-5 py-2.5 text-xs font-semibold text-primary-foreground transition-colors hover:bg-ink"
            >
              Reset filters
            </button>
          </div>
        )}

        {/* Featured Lead Article */}
        {!loading && !error && lead && (
          <DetailLink
            href={`/knowledge/${lead.slug}`}
            className="group mt-10 grid gap-6 md:grid-cols-[1.25fr_1fr] md:items-center md:gap-10"
            data-reveal
          >
            <div className="aspect-[16/10] overflow-hidden rounded-[1.35rem] bg-[#F6F3EC]">
              <img
                src={lead.coverImage || FALLBACK_IMG}
                alt={lead.title}
                className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
              />
            </div>

            <div className="flex flex-col justify-center py-1">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
                Featured <span className="mx-1.5 text-muted-foreground/50">·</span>{" "}
                {lead.categoryLabel}
              </p>
              {(lead.country || lead.city) && <div className="mt-3 flex flex-wrap gap-2">{lead.country && <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">{lead.country.name}</span>}{lead.city && <span className="rounded-full bg-cream px-3 py-1 text-xs font-medium text-foreground">{lead.city.name}</span>}</div>}

              <h2 className="mt-3 text-2xl font-medium leading-[1.2] tracking-tight text-foreground transition-colors group-hover:text-primary sm:text-3xl lg:text-[2rem]">
                {lead.title}
              </h2>

              {lead.excerpt && (
                <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
                  {lead.excerpt}
                </p>
              )}

              <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
                <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Clock3 className="h-3.5 w-3.5 text-primary" strokeWidth={1.75} />
                  <span>{lead.readMinutes} min read</span>
                  {formatPublishedDate(lead.publishedAt) && (
                    <span>· {formatPublishedDate(lead.publishedAt)}</span>
                  )}
                </p>
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
                  Read article
                  <ArrowUpRight
                    className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                    strokeWidth={1.75}
                  />
                </span>
              </div>
            </div>
          </DetailLink>
        )}

        {/* Article Grid */}
        {!loading && !error && rest.length > 0 && (
          <div
            className={`grid items-start gap-x-7 gap-y-10 ${
              showLead ? "mt-14 border-t border-black/[0.08] pt-12" : "mt-10"
            } ${gridCols}`}
          >
            {rest.map((article) => {
              const published = formatPublishedDate(article.publishedAt);
              return (
                <DetailLink
                  key={article.id}
                  href={`/knowledge/${article.slug}`}
                  className="group flex flex-col"
                  data-reveal
                >
                  <div className="aspect-[16/10] w-full overflow-hidden rounded-[1.25rem] bg-[#F6F3EC]">
                    <img
                      src={article.coverImage || FALLBACK_IMG}
                      alt={article.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                    />
                  </div>

                  <div className="pt-4">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold uppercase tracking-[0.12em] text-primary">
                        {article.categoryLabel}
                      </span>
                      <span className="inline-flex items-center gap-1 text-muted-foreground">
                        · {article.readMinutes} min read
                      </span>
                    </div>
                    {(article.country || article.city) && <div className="mt-2 flex flex-wrap gap-1.5">{article.country && <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-medium text-primary">{article.country.name}</span>}{article.city && <span className="rounded-full bg-[#F6F3EC] px-2.5 py-1 text-[11px] font-medium text-foreground">{article.city.name}</span>}</div>}

                    <h2 className="mt-2 line-clamp-2 text-lg font-semibold leading-snug tracking-tight text-foreground transition-colors group-hover:text-primary sm:text-xl">
                      {article.title}
                    </h2>

                    {article.excerpt && (
                      <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
                        {article.excerpt}
                      </p>
                    )}

                    <div className="mt-3.5 flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">{published ?? ""}</span>
                      <span className="inline-flex items-center gap-1 font-semibold text-primary">
                        Read article
                        <ArrowUpRight
                          className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                          strokeWidth={1.75}
                        />
                      </span>
                    </div>
                  </div>
                </DetailLink>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}

export default Knowledge;
