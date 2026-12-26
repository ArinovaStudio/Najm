import { NextResponse } from "next/server";
import { z } from "zod/v4";
import { prisma } from "@/lib/prisma";
import { guard } from "@/lib/admin-guard";
import {
  DEFAULT_PROMISES,
  toPromisesSettings,
  isWhyNajmIcon,
  WHY_NAJM_LIMITS,
  type PromisesSettingsData,
} from "@/lib/why-najm";

export const dynamic = "force-dynamic";

const schema = z.object({
  headingAccent: z.string().trim().max(40),
  heading: z.string().trim().max(80),
  intro: z.string().trim().max(600),
  pillars: z
    .array(
      z.object({
        icon: z.string().refine(isWhyNajmIcon),
        title: z.string().trim().min(1).max(80),
        description: z.string().trim().max(400),
      }),
    )
    .max(WHY_NAJM_LIMITS.pillars),
});

export async function GET() {
  const { error } = await guard(["ADMIN"]);
  if (error) return error;
  try {
    const row = await prisma.promisesSettings.findUnique({ where: { id: "main" } });
    return NextResponse.json(toPromisesSettings(row));
  } catch (error) {
    if ((error as { code?: string }).code === "P2021") return NextResponse.json(DEFAULT_PROMISES);
    throw error;
  }
}

export async function PUT(request: Request) {
  const { error } = await guard(["ADMIN"]);
  if (error) return error;
  const parsed = schema.partial().safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json(
      { error: "Please check the fields — something is missing or too long." },
      { status: 400 },
    );
  const data = Object.fromEntries(
    Object.entries(parsed.data).filter(([, value]) => value !== undefined),
  ) as Partial<PromisesSettingsData>;
  if (Object.keys(data).length === 0)
    return NextResponse.json({ error: "Nothing to save." }, { status: 400 });
  try {
    const row = await prisma.promisesSettings.upsert({
      where: { id: "main" },
      create: { id: "main", ...DEFAULT_PROMISES, ...data },
      update: data,
    });
    return NextResponse.json(toPromisesSettings(row));
  } catch (error) {
    console.error("Save Promises settings error:", error);
    return NextResponse.json(
      { error: "Could not save Six Promises. Has the database migration been run?" },
      { status: 500 },
    );
  }
}
