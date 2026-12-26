"use client";
import { useState } from "react";
import { Check, ChevronDown, Home, Search, X, type LucideIcon } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { CATEGORY_LABELS, type PropertyCategoryKey } from "@/lib/property-categories";
import { useBottomSheetResize } from "@/hooks/use-bottom-sheet-resize";

export type HeroOption = { value: string; label: string; refinements?: string[] };

const TRIGGER =
  "group relative flex w-full min-w-0 items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-background/60 md:rounded-full md:px-3 md:py-2 md:hover:bg-white/10";
const SEPARATOR =
  "md:before:absolute md:before:left-0 md:before:top-1/4 md:before:h-1/2 md:before:w-px md:before:bg-white/25";
const CONTENT =
  "z-[80] w-[var(--radix-popover-trigger-width)] min-w-60 rounded-xl border-border bg-background p-1.5 shadow-soft";
const ROW =
  "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2.5 text-left text-[13px] hover:bg-primary/10";

function Trigger({
  icon: Icon,
  label,
  summary,
  open,
  separator,
}: {
  icon: LucideIcon;
  label: string;
  summary: string;
  open: boolean;
  separator: boolean;
}) {
  return (
    <PopoverTrigger asChild>
      <button
        type="button"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`${TRIGGER} ${separator ? SEPARATOR : ""}`}
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-background text-primary">
          <Icon className="h-3.5 w-3.5" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col justify-center">
          <span className="text-[10px] leading-none text-muted-foreground md:text-ink-foreground/75">
            {label}
          </span>
          <span className="mt-1 truncate text-xs font-medium text-foreground md:text-ink-foreground">
            {summary}
          </span>
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 opacity-70 transition-transform md:text-ink-foreground ${open ? "rotate-180" : ""}`}
        />
      </button>
    </PopoverTrigger>
  );
}

function SearchBox({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <div className="relative mb-1.5">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
      <input
        type="text"
        autoFocus
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="w-full rounded-lg bg-cream py-2 pl-8 pr-3 text-[13px] outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-primary/30"
      />
    </div>
  );
}

function MobileOptionSheet({
  label,
  summary,
  open,
  onOpenChange,
  options,
  anyLabel,
  values,
  onChange,
  multiple = false,
  searchable = false,
  searchPlaceholder = "Search…",
}: {
  label: string;
  summary: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  options: HeroOption[];
  anyLabel: string;
  values: string[];
  onChange: (next: string[]) => void;
  multiple?: boolean;
  searchable?: boolean;
  searchPlaceholder?: string;
}) {
  const [query, setQuery] = useState("");
  const sheetResize = useBottomSheetResize();
  const needle = query.trim().toLowerCase();
  const visible = needle
    ? options.filter(
        (option) =>
          option.label.toLowerCase().includes(needle) ||
          option.value.toLowerCase().includes(needle),
      )
    : options;
  const isSelected = (value: string) =>
    values.some((item) => item.toLowerCase() === value.toLowerCase());
  const pick = (value: string) => {
    if (multiple)
      onChange(
        isSelected(value)
          ? values.filter((item) => item.toLowerCase() !== value.toLowerCase())
          : [...values, value],
      );
    else {
      onChange(isSelected(value) ? [] : [value]);
      onOpenChange(false);
    }
  };
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) setQuery("");
      }}
    >
      <button
        type="button"
        aria-label={label}
        onClick={() => onOpenChange(true)}
        className="flex w-full items-center justify-between gap-2 rounded-xl border border-border/70 bg-background px-4 py-3 text-left md:hidden"
      >
        <span className="min-w-0">
          <span className="block text-xs text-muted-foreground">{label}</span>
          <span className="mt-1 block truncate text-base font-semibold">{summary}</span>
        </span>
        <ChevronDown className="h-4 w-4 shrink-0" />
      </button>
      <DialogContent
        style={{ height: `${sheetResize.height}dvh` }}
        className="mobile-sheet fixed inset-x-0 bottom-0 top-auto z-[100] flex min-h-[280px] max-h-[86dvh] w-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-t-[1.75rem] border-0 bg-background p-0 shadow-2xl md:hidden [&>button]:hidden"
      >
        <div
          {...sheetResize.handleProps}
          role="slider"
          aria-label="Resize filter options"
          aria-orientation="vertical"
          aria-valuemin={40}
          aria-valuemax={86}
          aria-valuenow={sheetResize.height}
          tabIndex={0}
          className="mx-auto mt-3 flex h-6 w-full shrink-0 touch-none items-center justify-center"
        >
          <span className="h-1.5 w-14 rounded-full bg-border" />
        </div>
        <div className="flex items-center justify-between px-5 pb-3 pt-7">
          <DialogTitle className="font-[family-name:var(--font-display)] text-xl font-normal text-primary">
            Select {label}
          </DialogTitle>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Close"
            className="rounded-full p-2 text-muted-foreground"
          >
            <X className="h-7 w-7" />
          </button>
        </div>
        {searchable && (
          <div className="px-5 pb-3">
            <SearchBox value={query} onChange={setQuery} placeholder={searchPlaceholder} />
          </div>
        )}
        <div
          role="listbox"
          aria-multiselectable={multiple}
          className="min-h-0 flex-1 space-y-2 overflow-y-auto px-4 pb-8"
        >
          {!multiple && !needle && (
            <button
              type="button"
              role="option"
              aria-selected={values.length === 0}
              onClick={() => {
                onChange([]);
                onOpenChange(false);
              }}
              className={`flex min-h-[3.75rem] w-full items-center rounded-xl border-2 px-4 text-left text-base ${values.length === 0 ? "border-primary bg-primary font-semibold text-primary-foreground" : "border-border/70"}`}
            >
              {anyLabel}
              {values.length === 0 && <Check className="ml-auto h-5 w-5" />}
            </button>
          )}
          {visible.map((option) => {
            const checked = isSelected(option.value);
            return (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={checked}
                onClick={() => pick(option.value)}
                className={`flex min-h-[3.75rem] w-full items-center rounded-xl border-2 px-4 text-left text-base ${checked ? "border-primary bg-primary font-semibold text-primary-foreground" : "border-border/70"}`}
              >
                {option.label}
                {checked && <Check className="ml-auto h-5 w-5" />}
              </button>
            );
          })}
          {visible.length === 0 && (
            <p className="px-2 py-5 text-muted-foreground">No options available</p>
          )}
        </div>
        {multiple && (
          <div className="border-t p-4">
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="w-full rounded-xl bg-primary py-4 text-lg font-semibold text-primary-foreground"
            >
              Apply
            </button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function HeroDropdown({
  icon,
  label,
  options,
  anyLabel,
  values,
  onChange,
  multiple = false,
  searchable = false,
  searchPlaceholder = "Search…",
  noun = "selected",
  separator = true,
}: {
  icon: LucideIcon;
  label: string;
  options: HeroOption[];
  anyLabel: string;
  values: string[];
  onChange: (next: string[]) => void;
  multiple?: boolean;
  searchable?: boolean;
  searchPlaceholder?: string;
  noun?: string;
  separator?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [query, setQuery] = useState("");
  const has = (value: string) => values.some((item) => item.toLowerCase() === value.toLowerCase());
  const labelOf = (value: string) =>
    options.find((option) => option.value.toLowerCase() === value.toLowerCase())?.label ?? value;
  const summary =
    values.length === 0
      ? anyLabel
      : values.length <= 2
        ? values.map(labelOf).join(", ")
        : `${values.length} ${noun}`;
  const needle = query.trim().toLowerCase();
  const visible = needle
    ? options.filter(
        (option) =>
          option.label.toLowerCase().includes(needle) ||
          option.value.toLowerCase().includes(needle),
      )
    : options;

  const pick = (value: string) => {
    if (multiple) {
      onChange(
        has(value)
          ? values.filter((item) => item.toLowerCase() !== value.toLowerCase())
          : [...values, value],
      );
    } else {
      onChange(has(value) ? [] : [value]);
      setOpen(false);
    }
  };

  return (
    <>
      <div className="hidden md:block">
        <Popover
          open={open}
          onOpenChange={(next) => {
            setOpen(next);
            if (!next) setQuery("");
          }}
        >
          <Trigger icon={icon} label={label} summary={summary} open={open} separator={separator} />
          <PopoverContent align="start" sideOffset={10} className={CONTENT}>
            {searchable && (
              <SearchBox value={query} onChange={setQuery} placeholder={searchPlaceholder} />
            )}
            <div
              role="listbox"
              aria-multiselectable={multiple}
              className="max-h-56 overflow-y-auto overscroll-contain"
            >
              {!multiple && !needle && (
                <button
                  type="button"
                  role="option"
                  aria-selected={values.length === 0}
                  onClick={() => {
                    onChange([]);
                    setOpen(false);
                  }}
                  className={`${ROW} ${values.length === 0 ? "font-medium" : ""}`}
                >
                  <span className="flex-1 truncate">{anyLabel}</span>
                  {values.length === 0 && <Check className="h-3.5 w-3.5 shrink-0" />}
                </button>
              )}
              {visible.length === 0 && (
                <p className="px-3 py-2 text-[13px] text-muted-foreground">
                  {options.length === 0
                    ? "No options available"
                    : `Nothing matches “${query.trim()}”`}
                </p>
              )}
              {visible.map((option) => {
                const checked = has(option.value);
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="option"
                    aria-selected={checked}
                    onClick={() => pick(option.value)}
                    className={`${ROW} ${!multiple && checked ? "font-medium" : ""}`}
                  >
                    {multiple && (
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${checked ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background"}`}
                      >
                        {checked && <Check className="h-3 w-3" />}
                      </span>
                    )}
                    <span className="flex-1 truncate">{option.label}</span>
                    {!multiple && checked && <Check className="h-3.5 w-3.5 shrink-0" />}
                  </button>
                );
              })}
            </div>
            {multiple && values.length > 0 && (
              <button
                type="button"
                onClick={() => onChange([])}
                className="mt-1 w-full rounded-lg border-t border-border px-2.5 pb-1 pt-2 text-left text-xs text-primary hover:underline"
              >
                Clear selection
              </button>
            )}
          </PopoverContent>
        </Popover>
      </div>
      <div className="md:hidden">
        <MobileOptionSheet
          label={label}
          summary={summary}
          open={mobileOpen}
          onOpenChange={setMobileOpen}
          options={options}
          anyLabel={anyLabel}
          values={values}
          onChange={onChange}
          multiple={multiple}
          searchable={searchable}
          searchPlaceholder={searchPlaceholder}
        />
      </div>
    </>
  );
}

export function HeroPropertyType({
  category,
  type,
  refinement,
  typesByCategory,
  onChange,
  separator = true,
}: {
  category: PropertyCategoryKey | undefined;
  type: string;
  refinement: string;
  typesByCategory: Record<PropertyCategoryKey, HeroOption[]>;
  onChange: (category: PropertyCategoryKey | undefined, type: string, refinement: string) => void;
  separator?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const sheetResize = useBottomSheetResize();
  const [hoveredType, setHoveredType] = useState("");
  const keys = Object.keys(typesByCategory) as PropertyCategoryKey[];
  const options = category ? typesByCategory[category] : [];
  const selectedOption = [...typesByCategory.residential, ...typesByCategory.commercial].find(
    (option) => option.value === type,
  );
  const typeLabel = selectedOption?.label ?? type;
  const selectedRefinement = selectedOption?.refinements?.find(
    (option) => option.toLowerCase() === refinement.toLowerCase(),
  );
  const summary = type
    ? `${typeLabel}${selectedRefinement ? ` · ${selectedRefinement}` : ""}`
    : category
      ? `All ${CATEGORY_LABELS[category].toLowerCase()} types`
      : "All types";
  const hoveredOption = options.find((option) => option.value === hoveredType);

  return (
    <>
      <div className="hidden md:block">
        <Popover
          open={open}
          onOpenChange={(next) => {
            setOpen(next);
            if (next) setHoveredType(refinement ? type : "");
          }}
        >
          <Trigger
            icon={Home}
            label="Property type"
            summary={summary}
            open={open}
            separator={separator}
          />
          <PopoverContent
            align="start"
            sideOffset={10}
            className="z-[80] w-[min(520px,calc(100vw-2rem))] rounded-xl border-border bg-background p-1.5 shadow-soft"
          >
            <div className="flex min-h-56" onMouseLeave={() => setHoveredType("")}>
              <div className="min-w-0 flex-1">
                <div className="flex gap-1 rounded-full bg-cream p-1">
                  {keys.map((key) => (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={category === key}
                      onClick={() => {
                        onChange(category === key ? undefined : key, "", "");
                        setHoveredType("");
                      }}
                      className={`flex flex-1 items-center justify-center gap-1.5 rounded-full py-1.5 text-[13px] transition-colors ${category === key ? "bg-primary text-primary-foreground" : "hover:bg-background"}`}
                    >
                      {CATEGORY_LABELS[key]}
                    </button>
                  ))}
                </div>
                <div role="listbox" className="mt-1.5 max-h-56 overflow-y-auto overscroll-contain">
                  {!category ? (
                    <p className="px-3 py-2 text-[13px] text-muted-foreground">
                      Choose Residential or Commercial to pick a type.
                    </p>
                  ) : (
                    <>
                      <button
                        type="button"
                        role="option"
                        aria-selected={!type}
                        onClick={() => {
                          onChange(category, "", "");
                          setOpen(false);
                        }}
                        className={`${ROW} ${!type ? "font-medium" : ""}`}
                      >
                        <span className="flex-1 truncate">
                          All {CATEGORY_LABELS[category].toLowerCase()} types
                        </span>
                        {!type && <Check className="h-3.5 w-3.5 shrink-0" />}
                      </button>
                      {options.map((option) => (
                        <button
                          key={option.value}
                          type="button"
                          role="option"
                          aria-selected={type === option.value}
                          onMouseEnter={() =>
                            setHoveredType(option.refinements?.length ? option.value : "")
                          }
                          onFocus={() =>
                            setHoveredType(option.refinements?.length ? option.value : "")
                          }
                          onClick={() => {
                            onChange(category, option.value, "");
                            setOpen(false);
                          }}
                          className={`${ROW} ${type === option.value ? "font-medium" : ""}`}
                        >
                          <span className="flex-1 truncate">{option.label}</span>
                          {option.refinements?.length ? (
                            <ChevronDown className="h-3.5 w-3.5 -rotate-90" />
                          ) : null}
                          {type === option.value && !refinement && (
                            <Check className="h-3.5 w-3.5 shrink-0" />
                          )}
                        </button>
                      ))}
                    </>
                  )}
                </div>
              </div>
              {hoveredOption?.refinements?.length ? (
                <div className="ml-1.5 w-1/2 border-l border-border/60 pl-1.5">
                  <p className="px-2.5 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                    {hoveredOption.label} refinements
                  </p>
                  <div
                    role="listbox"
                    aria-label={`${hoveredOption.label} refinements`}
                    className="max-h-56 overflow-y-auto"
                  >
                    {hoveredOption.refinements.map((option) => (
                      <button
                        key={option}
                        type="button"
                        role="option"
                        aria-selected={type === hoveredOption.value && refinement === option}
                        onClick={() => {
                          onChange(category, hoveredOption.value, option);
                          setHoveredType("");
                          setOpen(false);
                        }}
                        className={`${ROW} ${type === hoveredOption.value && refinement === option ? "font-medium text-primary" : ""}`}
                      >
                        <span className="flex-1 truncate">{option}</span>
                        {type === hoveredOption.value && refinement === option && (
                          <Check className="h-3.5 w-3.5 shrink-0" />
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          </PopoverContent>
        </Popover>
      </div>
      <Dialog open={mobileOpen} onOpenChange={setMobileOpen}>
        <button
          type="button"
          aria-label="Property type"
          onClick={() => setMobileOpen(true)}
          className="flex w-full items-center justify-between gap-2 rounded-xl border border-border/70 bg-background px-4 py-3 text-left md:hidden"
        >
          <span>
            <span className="block text-xs text-muted-foreground">Property type</span>
            <span className="mt-1 block text-base font-semibold">{summary}</span>
          </span>
          <ChevronDown className="h-4 w-4" />
        </button>
        <DialogContent
          style={{ height: `${sheetResize.height}dvh` }}
          className="mobile-sheet fixed inset-x-0 bottom-0 top-auto z-[100] flex min-h-[280px] max-h-[86dvh] w-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-t-[1.75rem] border-0 bg-background p-0 shadow-2xl md:hidden [&>button]:hidden"
        >
          <div
            {...sheetResize.handleProps}
            role="slider"
            aria-label="Resize filter options"
            aria-orientation="vertical"
            aria-valuemin={40}
            aria-valuemax={86}
            aria-valuenow={sheetResize.height}
            tabIndex={0}
            className="mx-auto mt-3 flex h-6 w-full shrink-0 touch-none items-center justify-center"
          >
            <span className="h-1.5 w-14 rounded-full bg-border" />
          </div>
          <div className="flex items-center justify-between px-5 pb-4 pt-7">
            <DialogTitle className="font-[family-name:var(--font-display)] text-xl font-normal text-primary">
              Property type
            </DialogTitle>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close"
              className="p-2 text-muted-foreground"
            >
              <X className="h-7 w-7" />
            </button>
          </div>
          <div className="flex gap-2 px-4 pb-4">
            {keys.map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={category === key}
                onClick={() => {
                  onChange(category === key ? undefined : key, "", "");
                  setHoveredType("");
                }}
                className={`flex-1 rounded-xl border-2 px-3 py-3 font-semibold ${category === key ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}
              >
                {CATEGORY_LABELS[key]}
              </button>
            ))}
          </div>
          <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-4 pb-8">
            {!category ? (
              <p className="p-4 text-muted-foreground">
                Choose Residential or Commercial to pick a type.
              </p>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onChange(category, "", "");
                    setMobileOpen(false);
                  }}
                  className="w-full rounded-xl border-2 border-border px-4 py-4 text-left"
                >
                  All {CATEGORY_LABELS[category].toLowerCase()} types
                </button>
                {options.map((option) => (
                  <div key={option.value} className="rounded-xl border-2 border-border p-3">
                    <button
                      type="button"
                      onClick={() => {
                        if (option.refinements?.length)
                          setHoveredType(hoveredType === option.value ? "" : option.value);
                        else {
                          onChange(category, option.value, "");
                          setMobileOpen(false);
                        }
                      }}
                      className="flex w-full items-center justify-between px-1 py-2 text-left font-medium"
                    >
                      {option.label}
                      <ChevronDown
                        className={`h-4 w-4 ${hoveredType === option.value ? "rotate-180" : ""}`}
                      />
                    </button>
                    {hoveredType === option.value &&
                      option.refinements?.map((item) => (
                        <button
                          key={item}
                          type="button"
                          onClick={() => {
                            onChange(category, option.value, item);
                            setMobileOpen(false);
                          }}
                          className="mt-2 block w-full rounded-lg bg-cream px-3 py-3 text-left"
                        >
                          {item}
                        </button>
                      ))}
                  </div>
                ))}
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
