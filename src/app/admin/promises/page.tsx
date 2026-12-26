"use client";
import { useEffect, useState } from "react";
import { ExternalLink, Plus, RotateCcw, Save } from "lucide-react";
import { toast } from "sonner";
import { useAdmin } from "@/lib/admin-store";
import { PageHeader, Panel } from "@/components/admin/AdminShell";
import { Field, RowTools, SectionHeading, move } from "@/components/admin/EditorParts";
import {
  DEFAULT_PROMISES,
  WHY_NAJM_LIMITS,
  type WhyNajmPillar,
  type PromisesSettingsData,
} from "@/lib/why-najm";
import { WhyNajmIconPicker } from "@/components/admin/WhyNajmIconPicker";
type PromisesForm = PromisesSettingsData;

const DEFAULTS: PromisesForm = {
  ...DEFAULT_PROMISES,
};

function PromisesEditor() {
  const { can } = useAdmin();
  const [form, setForm] = useState<PromisesForm>(DEFAULTS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const pick = (d: PromisesSettingsData): PromisesForm => d;

  useEffect(() => {
    fetch("/api/admin/promises", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("Unable to load promises."))))
      .then((d: PromisesSettingsData) => setForm(pick(d)))
      .catch((e) => toast.error(e instanceof Error ? e.message : "Unable to load promises."))
      .finally(() => setLoading(false));
  }, []);

  const set = <K extends keyof PromisesForm>(k: K, v: PromisesForm[K]) =>
    setForm((f) => ({ ...f, [k]: v }));
  const patchPillar = (i: number, p: Partial<WhyNajmPillar>) =>
    set(
      "pillars",
      form.pillars.map((item, idx) => (idx === i ? { ...item, ...p } : item)),
    );

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/promises", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error ?? "Could not save.");
      setForm(pick(body as PromisesSettingsData));
      toast.success("Promises updated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save.");
    } finally {
      setSaving(false);
    }
  }

  const card = "grid gap-3 rounded-2xl bg-cream/60 p-4";
  const inner = "field !bg-background";

  return (
    <div>
      <PageHeader
        title="Promises"
        sub="Edit the promise cards shown in the “Why Najm” section on the homepage."
        action={
          <a
            href="/#six-promises"
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-2 rounded-full bg-background px-5 py-3"
          >
            <ExternalLink className="h-4 w-4" />
            View homepage
          </a>
        }
      />
      <form onSubmit={save} className="grid gap-6">
        <Panel className="grid gap-4">
          <SectionHeading
            title="Promises"
            where="Green illustrated Six Promises section and its promise cards."
            action={
              form.pillars.length < WHY_NAJM_LIMITS.pillars && (
                <button
                  type="button"
                  onClick={() =>
                    set("pillars", [
                      { icon: "BadgeCheck", title: "", description: "" },
                      ...form.pillars,
                    ])
                  }
                  className="flex items-center gap-1 rounded-full bg-cream px-4 py-2 text-sm"
                >
                  <Plus className="h-4 w-4" />
                  Add promise
                </button>
              )
            }
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Heading accent">
              <input
                className="field"
                value={form.headingAccent}
                onChange={(e) => set("headingAccent", e.target.value)}
                maxLength={40}
              />
            </Field>
            <Field label="Heading">
              <input
                className="field"
                value={form.heading}
                onChange={(e) => set("heading", e.target.value)}
                maxLength={80}
              />
            </Field>
          </div>
          <Field label="Introduction">
            <textarea
              className="field min-h-20"
              value={form.intro}
              onChange={(e) => set("intro", e.target.value)}
              maxLength={600}
            />
          </Field>
          {form.pillars.length === 0 && (
            <p className="text-sm text-muted-foreground">
              No promises — this whole block will be hidden on the homepage.
            </p>
          )}
          {form.pillars.map((p, i) => (
            <div key={i} className={card}>
              <div className="grid gap-3 sm:grid-cols-[12rem_1fr_auto] sm:items-end">
                <Field label="Icon">
                  <WhyNajmIconPicker value={p.icon} onChange={(icon) => patchPillar(i, { icon })} />
                </Field>
                <Field label="Title">
                  <input
                    className={inner}
                    required
                    value={p.title}
                    onChange={(e) => patchPillar(i, { title: e.target.value })}
                    maxLength={80}
                  />
                </Field>
                <RowTools
                  i={i}
                  count={form.pillars.length}
                  onMove={(d) => set("pillars", move(form.pillars, i, d))}
                  onRemove={() =>
                    set(
                      "pillars",
                      form.pillars.filter((_, idx) => idx !== i),
                    )
                  }
                />
              </div>
              <Field label="Description">
                <textarea
                  className={`${inner} min-h-20`}
                  value={p.description}
                  onChange={(e) => patchPillar(i, { description: e.target.value })}
                  maxLength={400}
                />
              </Field>
            </div>
          ))}
        </Panel>

        {can.edit && (
          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={saving || loading}
              className="flex flex-1 items-center justify-center gap-2 rounded-full bg-primary px-6 py-4 text-primary-foreground disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {saving ? "Saving…" : "Save changes"}
            </button>
            <button
              type="button"
              disabled={saving || loading}
              onClick={() => {
                setForm(DEFAULTS);
                toast("Defaults loaded — press Save to apply them.");
              }}
              className="flex items-center justify-center gap-2 rounded-full bg-background px-6 py-4 disabled:opacity-60"
            >
              <RotateCcw className="h-4 w-4" />
              Reset to defaults
            </button>
          </div>
        )}
      </form>
    </div>
  );
}

export default PromisesEditor;
