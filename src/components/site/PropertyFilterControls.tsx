"use client";
import { useEffect, useRef, useState } from "react";
import { Building2, Check, ChevronDown, Home, Search, X } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  CATEGORY_LABELS,
  CATEGORY_TYPES,
  type PropertyCategoryKey,
} from "@/lib/property-categories";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useBottomSheetResize } from "@/hooks/use-bottom-sheet-resize";

function MobileBottomSelect({
  label,
  value,
  options,
  placeholder,
  onChange,
  disabled = false,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  placeholder: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const sheetResize = useBottomSheetResize();
  const selected = options.find((option) => option.value === value)?.label ?? placeholder;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen(true)}
        aria-label={label}
        className="flex h-11 w-full items-center justify-between gap-2 rounded-xl border-0 bg-cream px-3.5 text-left text-[13px] disabled:opacity-60 md:hidden"
      >
        <span className={value ? "font-medium" : "text-muted-foreground"}>{selected}</span>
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
        <div className="flex items-center justify-between px-5 pb-4 pt-7">
          <DialogTitle className="font-[family-name:var(--font-display)] text-xl font-normal text-primary">
            {label}
          </DialogTitle>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close"
            className="p-2 text-muted-foreground"
          >
            <X className="h-7 w-7" />
          </button>
        </div>
        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-4 pb-8">
          {[{ value: "", label: placeholder }, ...options].map((option) => (
            <button
              key={option.value || "__any__"}
              type="button"
              aria-selected={option.value === value}
              onClick={() => {
                onChange(option.value);
                setOpen(false);
              }}
              className={`flex min-h-[3.75rem] w-full items-center rounded-xl border-2 px-4 text-left text-base ${option.value === value ? "border-primary bg-primary font-semibold text-primary-foreground" : "border-border/70"}`}
            >
              {option.label}
              {option.value === value && <Check className="ml-auto h-5 w-5" />}
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Multi-select dropdown with a search box (used for Location). */
export function MultiSelectDropdown({
  options,
  selected,
  onChange,
  placeholder,
  noun,
  searchPlaceholder = "Search location…",
}: {
  options: string[];
  selected: string[];
  onChange: (next: string[]) => void;
  placeholder: string;
  noun: string;
  searchPlaceholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const isSelected = (option: string) =>
    selected.some((item) => item.toLowerCase() === option.toLowerCase());
  const toggle = (option: string) =>
    onChange(
      isSelected(option)
        ? selected.filter((item) => item.toLowerCase() !== option.toLowerCase())
        : [...selected, option],
    );
  const label =
    selected.length === 0
      ? placeholder
      : selected.length <= 2
        ? selected.join(", ")
        : `${selected.length} ${noun} selected`;
  const needle = query.trim().toLowerCase();
  const visible = needle
    ? options.filter((option) => option.toLowerCase().includes(needle))
    : options;

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setQuery("");
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-haspopup="listbox"
          aria-expanded={open}
          className="flex w-full items-center justify-between gap-2 rounded-xl bg-cream px-3.5 py-2.5 text-left text-[13px]"
        >
          <span className={`truncate ${selected.length ? "" : "text-muted-foreground"}`}>
            {label}
          </span>
          <ChevronDown
            className={`h-4 w-4 shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
          />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="z-[80] w-[var(--radix-popover-trigger-width)] min-w-56 rounded-xl p-1.5"
      >
        <div className="relative mb-1.5">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            className="w-full rounded-lg bg-cream py-2 pl-8 pr-3 text-[13px] outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-primary/30"
          />
        </div>
        <div
          role="listbox"
          aria-multiselectable="true"
          className="max-h-56 overflow-y-auto overscroll-contain"
        >
          {visible.length === 0 && (
            <p className="px-3 py-2 text-[13px] text-muted-foreground">
              {options.length === 0 ? "No options available" : `No ${noun} match “${query.trim()}”`}
            </p>
          )}
          {visible.map((option) => {
            const checked = isSelected(option);
            return (
              <button
                key={option}
                type="button"
                role="option"
                aria-selected={checked}
                onClick={() => toggle(option)}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] hover:bg-cream"
              >
                <span
                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${checked ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background"}`}
                >
                  {checked && <Check className="h-3 w-3" />}
                </span>
                {option}
              </button>
            );
          })}
        </div>
        {selected.length > 0 && (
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
  );
}

/** Single-select dropdown. */
/** Single-select dropdown. */
export function SingleSelectDropdown({
  options,
  value,
  onChange,
  placeholder,
  label,
  disabled = false,
}: {
  options: string[];
  value: string;
  onChange: (next: string) => void;
  placeholder: string;
  label: string;
  disabled?: boolean;
}) {
  const hasValue = value !== "" && options.some((option) => option === value);
  const list = value && !hasValue ? [value, ...options] : options;

  return (
    <>
      <div className="hidden md:block">
        <Select value={value || undefined} onValueChange={onChange} disabled={disabled}>
          <SelectTrigger
            aria-label={label}
            className="h-11 w-full rounded-xl border-0 bg-cream px-3.5 text-[13px] shadow-none focus:ring-1 focus:ring-primary disabled:cursor-not-allowed disabled:opacity-60"
          >
            <SelectValue placeholder={placeholder} />
          </SelectTrigger>
          <SelectContent
            align="start"
            className="z-[80] rounded-xl border-border bg-background shadow-soft"
          >
            {list.map((option) => (
              <SelectItem
                key={option}
                value={option}
                className="rounded-lg py-2.5 text-[13px] focus:bg-primary/10 focus:text-foreground"
              >
                {option}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="md:hidden">
        <MobileBottomSelect
          label={label}
          value={value}
          options={list.map((option) => ({ value: option, label: option }))}
          placeholder={placeholder}
          onChange={onChange}
          disabled={disabled}
        />
      </div>
    </>
  );
}

/** Single-select dropdown for admin-managed value/label options. */
export function OptionSelectDropdown({
  options,
  value,
  onChange,
  placeholder,
  label,
  disabled = false,
  inlineOnMobile = false,
  mobileSheet = false,
}: {
  options: { value: string; label: string }[];
  value: string | undefined;
  onChange: (next: string) => void;
  placeholder: string;
  label: string;
  disabled?: boolean;
  inlineOnMobile?: boolean;
  mobileSheet?: boolean;
}) {
  return (
    <>
      <div className={inlineOnMobile && !mobileSheet ? "block" : "hidden md:block"}>
        <Select
          value={value || "__all__"}
          onValueChange={(next) => onChange(next === "__all__" ? "" : next)}
          disabled={disabled}
        >
          <SelectTrigger
            aria-label={label}
            className="h-11 w-full rounded-xl border-0 bg-cream px-3.5 text-[13px] shadow-none focus:ring-1 focus:ring-primary"
          >
            <SelectValue placeholder={placeholder} />
          </SelectTrigger>
          <SelectContent
            align="start"
            className={`${inlineOnMobile ? "z-[120]" : "z-[80]"} rounded-xl border-border bg-background shadow-soft`}
          >
            <SelectItem
              value="__all__"
              className="rounded-lg py-2.5 text-[13px] focus:bg-primary/10 focus:text-foreground"
            >
              Any
            </SelectItem>
            {options.map((option) => (
              <SelectItem
                key={option.value}
                value={option.value}
                className="rounded-lg py-2.5 text-[13px] focus:bg-primary/10 focus:text-foreground"
              >
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {(!inlineOnMobile || mobileSheet) && (
        <div className="md:hidden">
          <MobileBottomSelect
            label={label}
            value={value ?? ""}
            options={options}
            placeholder={placeholder}
            onChange={onChange}
            disabled={disabled}
          />
        </div>
      )}
    </>
  );
}

/** Residential / Commercial buttons + a type dropdown that lists only that category's types. */
export function PropertyTypeFilter({
  category,
  type,
  refinement = "",
  onChange,
  typesByCategory,
  refinementsByType = {},
  inlineOnMobile = false,
}: {
  category: string | undefined;
  type: string | undefined;
  refinement?: string | undefined;
  typesByCategory?: Record<PropertyCategoryKey, readonly string[]> | undefined;
  refinementsByType?: Record<string, readonly string[]>;
  inlineOnMobile?: boolean;
  onChange: (category: string | undefined, type: string | undefined, refinement?: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [hoveredType, setHoveredType] = useState("");
  const sheetResize = useBottomSheetResize();
  const lowerType = (type ?? "").toLowerCase();
  const typeIsCategoryWord = lowerType === "residential" || lowerType === "commercial";
  // const keys = Object.keys(CATEGORY_TYPES) as PropertyCategoryKey[];
  const types: Record<PropertyCategoryKey, readonly string[]> = typesByCategory ?? CATEGORY_TYPES;
  const keys = Object.keys(types) as PropertyCategoryKey[];
  // Falls back to the type in the URL (e.g. ?type=Villa from a link) so the right category lights up.
  // const active: PropertyCategoryKey | undefined = category === "residential" || category === "commercial" ? category : keys.find((key) => key === lowerType || CATEGORY_TYPES[key].some((item) => item.toLowerCase() === lowerType));
  // const options: string[] = active ? [...CATEGORY_TYPES[active]] : [];
  const active: PropertyCategoryKey | undefined =
    category === "residential" || category === "commercial"
      ? category
      : keys.find(
          (key) => key === lowerType || types[key].some((item) => item.toLowerCase() === lowerType),
        );
  const options: string[] = active ? [...types[active]] : [];
  const value =
    options.find((option) => option.toLowerCase() === lowerType) ??
    (type && !typeIsCategoryWord ? type : "");
  const icons = { residential: Home, commercial: Building2 } as const;

  return (
    <div className="flex flex-col gap-2 px-1 pb-1">
      <div className="flex gap-1 rounded-full bg-cream p-1">
        {keys.map((key) => {
          //   const Icon = icons[key];
          return (
            <button
              key={key}
              type="button"
              aria-pressed={active === key}
              onClick={() => {
                onChange(active === key ? undefined : key, undefined, "");
                setHoveredType("");
              }}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-full py-1.5 text-[13px] transition-colors ${active === key ? "bg-primary text-primary-foreground" : "hover:bg-background"}`}
            >
              {/* <Icon className="h-3.5 w-3.5" /> */}
              {CATEGORY_LABELS[key]}
            </button>
          );
        })}
      </div>
      <div className={inlineOnMobile ? "block" : "hidden md:block"}>
        <Popover
          open={open}
          onOpenChange={(next) => {
            setOpen(next);
            if (!next) setHoveredType("");
          }}
        >
          <PopoverTrigger asChild>
            <button
              type="button"
              disabled={!active}
              aria-expanded={open}
              aria-label="Property type"
              className="flex h-11 w-full items-center justify-between gap-2 rounded-xl bg-cream px-3.5 text-left text-[13px] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span className="truncate">
                {value
                  ? `${value}${refinement ? ` · ${refinement}` : ""}`
                  : active
                    ? `All ${CATEGORY_LABELS[active].toLowerCase()} types`
                    : "Select a category first"}
              </span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
              />
            </button>
          </PopoverTrigger>
          <PopoverContent
            align="start"
            sideOffset={6}
            className={`${inlineOnMobile ? "z-[120]" : "z-[80]"} w-[min(480px,calc(100vw-2rem))] rounded-xl border-border bg-background p-1.5 shadow-soft`}
          >
            <div className="flex min-h-44" onMouseLeave={() => setHoveredType("")}>
              <div className="min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => {
                    onChange(active, undefined, "");
                    setOpen(false);
                  }}
                  className="flex w-full items-center rounded-lg px-2.5 py-2.5 text-left text-[13px] hover:bg-primary/10"
                >
                  All {active ? CATEGORY_LABELS[active].toLowerCase() : "property"} types
                </button>
                <div
                  role="listbox"
                  aria-label="Property types"
                  className="max-h-56 overflow-y-auto"
                >
                  {options.map((option) => {
                    const refinements = refinementsByType[option.toLowerCase()] ?? [];
                    return (
                      <button
                        key={option}
                        type="button"
                        role="option"
                        aria-selected={value === option}
                        onMouseEnter={() => setHoveredType(refinements.length ? option : "")}
                        onFocus={() => setHoveredType(refinements.length ? option : "")}
                        onClick={() => {
                          onChange(active, option, "");
                          setOpen(false);
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2.5 text-left text-[13px] hover:bg-primary/10"
                      >
                        <span className="flex-1 truncate">{option}</span>
                        {refinements.length > 0 && (
                          <ChevronDown className="h-3.5 w-3.5 -rotate-90" />
                        )}
                        {value === option && !refinement && <Check className="h-3.5 w-3.5" />}
                      </button>
                    );
                  })}
                </div>
              </div>
              {(refinementsByType[hoveredType.toLowerCase()]?.length ?? 0) > 0 && (
                <div className="ml-1.5 w-1/2 border-l border-border/60 pl-1.5">
                  <p className="px-2.5 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                    {hoveredType} refinements
                  </p>
                  <div
                    role="listbox"
                    aria-label={`${hoveredType} refinements`}
                    className="max-h-56 overflow-y-auto"
                  >
                    {refinementsByType[hoveredType.toLowerCase()]?.map((option) => (
                      <button
                        key={option}
                        type="button"
                        role="option"
                        aria-selected={value === hoveredType && refinement === option}
                        onClick={() => {
                          onChange(active, hoveredType, option);
                          setOpen(false);
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2.5 text-left text-[13px] hover:bg-primary/10"
                      >
                        <span className="flex-1 truncate">{option}</span>
                        {value === hoveredType && refinement === option && (
                          <Check className="h-3.5 w-3.5 text-primary" />
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </PopoverContent>
        </Popover>
      </div>
      {!inlineOnMobile && (
        <Dialog open={mobileOpen} onOpenChange={setMobileOpen}>
          <button
            type="button"
            disabled={!active}
            onClick={() => setMobileOpen(true)}
            className="flex min-h-12 w-full items-center justify-between rounded-xl border border-border/70 bg-cream px-3.5 text-left text-sm disabled:opacity-60 md:hidden"
          >
            <span>
              {value
                ? `${value}${refinement ? ` · ${refinement}` : ""}`
                : active
                  ? `All ${CATEGORY_LABELS[active].toLowerCase()} types`
                  : "Select a category first"}
            </span>
            <ChevronDown className="h-4 w-4" />
          </button>
          <DialogContent
            style={{ height: `${sheetResize.height}dvh` }}
            className="fixed inset-x-0 bottom-0 top-auto z-[100] flex min-h-[280px] max-h-[86dvh] w-full translate-x-0 translate-y-0 flex-col gap-0 rounded-t-[1.75rem] border-0 bg-background p-0 shadow-2xl transition-transform duration-300 ease-out data-[state=closed]:translate-y-full data-[state=open]:translate-y-0 data-[state=open]:animate-none data-[state=closed]:animate-none md:hidden [&>button]:hidden"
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
            <div className="flex gap-2 px-4 pb-3">
              {keys.map((key) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={active === key}
                  onClick={() => {
                    onChange(active === key ? undefined : key, undefined, "");
                    setHoveredType("");
                  }}
                  className={`flex-1 rounded-xl border-2 px-3 py-3 font-semibold ${active === key ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}
                >
                  {CATEGORY_LABELS[key]}
                </button>
              ))}
            </div>
            <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-4 pb-8">
              {!active ? (
                <p className="p-4 text-muted-foreground">Choose a category first.</p>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      onChange(active, undefined, "");
                      setMobileOpen(false);
                    }}
                    className="min-h-16 w-full rounded-xl border-2 border-border px-4 text-left"
                  >
                    All {CATEGORY_LABELS[active].toLowerCase()} types
                  </button>
                  {options.map((item) => (
                    <div key={item} className="rounded-xl border-2 border-border p-3">
                      <button
                        type="button"
                        onClick={() => {
                          const refinements = refinementsByType[item] ?? [];
                          if (refinements.length) setHoveredType(hoveredType === item ? "" : item);
                          else {
                            onChange(active, item, "");
                            setMobileOpen(false);
                          }
                        }}
                        className="flex min-h-12 w-full items-center justify-between px-2 text-left font-semibold"
                      >
                        {item}
                        <ChevronDown
                          className={`h-4 w-4 ${hoveredType === item ? "rotate-180" : ""}`}
                        />
                      </button>
                      {hoveredType === item &&
                        (refinementsByType[item] ?? []).map((ref) => (
                          <button
                            key={ref}
                            type="button"
                            onClick={() => {
                              onChange(active, item, ref);
                              setMobileOpen(false);
                            }}
                            className="mt-2 block w-full rounded-lg bg-cream px-3 py-3 text-left"
                          >
                            {ref}
                          </button>
                        ))}
                    </div>
                  ))}
                </>
              )}
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

/** Segmented buttons with a separate label and value. Clicking the active one clears it (handled by the caller). */
// export function OptionSegment({ options, value, onPick, }: {
//   options: { value: string; label: string }[];
//   value: string | undefined;
//   onPick: (value: string) => void;
// }) {
//   return (
//     <div className="flex gap-1 rounded-full bg-cream p-1">
//       {options.map((option) => (
//         <button key={option.value} type="button" onClick={() => onPick(option.value)} className={`flex-1 rounded-full px-1 py-1.5 text-[13px] transition-colors ${value === option.value ? "bg-primary text-primary-foreground" : "hover:bg-background"}`}>
//           {option.label}
//         </button>
//       ))}
//     </div>
//   );
// }
export function OptionSegment({
  options,
  value,
  onPick,
  wrap = false,
}: {
  options: { value: string; label: string }[];
  value: string | undefined;
  onPick: (value: string) => void;
  wrap?: boolean;
}) {
  return (
    <div
      className={
        wrap
          ? "flex flex-wrap gap-1 rounded-2xl bg-cream p-1"
          : "flex gap-1 rounded-full bg-cream p-1"
      }
    >
      {options.map((option) => {
        const active = value?.toLowerCase() === option.value.toLowerCase();
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => onPick(option.value)}
            className={`${wrap ? "min-w-[3rem] px-3" : "px-1"} flex-1 rounded-full py-1.5 text-[13px] transition-colors ${active ? "bg-primary text-primary-foreground" : "hover:bg-background"}`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/** Area filter: minimum and maximum in m². Applies ~0.5s after typing stops. */
export function AreaRangeFilter({
  min,
  max,
  onChange,
}: {
  min: string | undefined;
  max: string | undefined;
  onChange: (min: string, max: string) => void;
}) {
  const [draftMin, setDraftMin] = useState(min ?? "");
  const [draftMax, setDraftMax] = useState(max ?? "");
  const lastPushed = useRef("");

  // Keep the inputs in sync when the URL changes from outside (e.g. "Clear all" or browser back).
  useEffect(() => {
    if (`${min ?? ""}:${max ?? ""}` === lastPushed.current) return; // our own update coming back
    lastPushed.current = "";
    setDraftMin(min ?? "");
    setDraftMax(max ?? "");
  }, [min, max]);

  useEffect(() => {
    if (draftMin === (min ?? "") && draftMax === (max ?? "")) return;
    const timer = setTimeout(() => {
      lastPushed.current = `${draftMin}:${draftMax}`;
      onChange(draftMin, draftMax);
    }, 500);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftMin, draftMax]);

  const invalid = draftMin !== "" && draftMax !== "" && Number(draftMin) > Number(draftMax);
  const digits = (value: string) => value.replace(/[^\d]/g, "");
  return (
    <div className="px-1 pb-1">
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <input
            type="text"
            inputMode="numeric"
            aria-label="Minimum area in square metres"
            placeholder="Min"
            value={draftMin}
            onChange={(event) => setDraftMin(digits(event.target.value))}
            className="field w-full bg-cream px-3.5 py-2.5 pr-9 text-[13px]"
          />
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
            m²
          </span>
        </div>
        <span className="text-muted-foreground">–</span>
        <div className="relative min-w-0 flex-1">
          <input
            type="text"
            inputMode="numeric"
            aria-label="Maximum area in square metres"
            placeholder="Max"
            value={draftMax}
            onChange={(event) => setDraftMax(digits(event.target.value))}
            className="field w-full bg-cream px-3.5 py-2.5 pr-9 text-[13px]"
          />
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
            m²
          </span>
        </div>
      </div>
      {invalid && (
        <p className="mt-1.5 px-1 text-xs text-destructive">
          Minimum is higher than maximum - the values are treated as swapped.
        </p>
      )}
    </div>
  );
}
