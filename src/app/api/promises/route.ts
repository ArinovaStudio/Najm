import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { DEFAULT_PROMISES, toPromisesSettings } from "@/lib/why-najm";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const row = await prisma.promisesSettings.findUnique({ where: { id: "main" } });
    return NextResponse.json(toPromisesSettings(row), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if ((error as { code?: string }).code !== "P2021")
      console.error("Six Promises could not be loaded", error);
    return NextResponse.json(DEFAULT_PROMISES, { headers: { "Cache-Control": "no-store" } });
  }
}
