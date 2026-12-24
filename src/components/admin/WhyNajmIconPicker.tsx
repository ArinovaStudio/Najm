"use client";

import { useMemo, useState } from "react";
import * as Lucide from "lucide-react";
import { BadgeCheck, Check, ChevronsUpDown, Search, type LucideIcon } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { WHY_NAJM_ICON_KEYS } from "@/lib/why-najm";

const icons = Lucide as unknown as Record<string, LucideIcon>;
const PAGE_SIZE = 60;

export function WhyNajmIconPicker({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(PAGE_SIZE);
  const matches = useMemo(() => {
    const needle = query.toLowerCase().replace(/[^a-z0-9]/g, "");
    return WHY_NAJM_ICON_KEYS.filter((name) => name.toLowerCase().includes(needle));
  }, [query]);
  const Selected = icons[value] ?? BadgeCheck;

  return (
    <Popover open={open} onOpenChange={(next) => {
      setOpen(next);
      if (!next) { setQuery(""); setLimit(PAGE_SIZE); }
    }}>
      <PopoverTrigger asChild>
        <button type="button" aria-label={`Choose icon, current icon ${value}`} className="field !bg-background flex w-full items-center gap-2 text-left">
          <Selected className="h-5 w-5 shrink-0 text-primary" />
          <span className="min-w-0 flex-1 truncate">{value}</span>
          <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-60" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="z-[80] w-[min(22rem,calc(100vw-2rem))] p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input autoFocus value={query} onChange={(event) => { setQuery(event.target.value); setLimit(PAGE_SIZE); }} placeholder="Search Lucide icons…" aria-label="Search Lucide icons" className="field w-full pl-9" />
        </div>
        <p className="my-2 text-xs text-muted-foreground">{matches.length} icons</p>
        <div className="max-h-72 overflow-y-auto overscroll-contain">
          <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-5">
            {matches.slice(0, limit).map((name) => {
              const Icon = icons[name];
              if (!Icon) return null;
              return (
                <button key={name} type="button" aria-label={name} aria-pressed={value === name} title={name}
                  onClick={() => { onChange(name); setOpen(false); setQuery(""); setLimit(PAGE_SIZE); }}
                  className={`relative flex min-h-16 min-w-0 flex-col items-center justify-center gap-1 rounded-lg border p-1 hover:bg-primary/10 ${value === name ? "border-primary bg-primary/10 text-primary" : "border-border"}`}>
                  <Icon className="h-5 w-5 shrink-0" />
                  <span className="w-full truncate text-center text-[9px]">{name}</span>
                  {value === name && <Check className="absolute right-1 top-1 h-3 w-3" />}
                </button>
              );
            })}
          </div>
          {matches.length === 0 && <p className="py-4 text-center text-sm text-muted-foreground">No matching icons.</p>}
          {limit < matches.length && <button type="button" onClick={() => setLimit((n) => n + PAGE_SIZE)} className="mt-3 w-full rounded-lg bg-cream py-2 text-sm">Show more</button>}
        </div>
      </PopoverContent>
    </Popover>
  );
}
