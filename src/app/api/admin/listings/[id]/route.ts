import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { guard } from "@/lib/admin-guard";
import { listingToProperty } from "@/lib/listing-property";

const patchSchema = z
  .object({
    published: z.boolean().optional(),
    status: z
      .enum([
        "DRAFT",
        "PENDING_REVIEW",
        "PAUSED",
        "LIVE",
        "REJECTED",
        "EXPIRED",
        "SOLD_OR_RENTED",
        "ARCHIVED",
      ])
      .optional(),
  })
  .refine((value) => typeof value.published === "boolean" || value.status !== undefined, {
    message: "Provide a published flag or listing status.",
  });

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { error } = await guard(["ADMIN"]);
  if (error) return error;
  const { id } = await params;
  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid listing update." }, { status: 400 });
  const listing = await prisma.listing.findUnique({
    where: { slug: id },
    include: {
      media: { orderBy: { position: "asc" } },
      project: { select: { name: true } },
      location: { include: { country: { select: { name: true } } } },
    },
  });
  if (!listing) return Response.json({ error: "Listing not found." }, { status: 404 });

  const nextStatus = parsed.data.status ?? (parsed.data.published ? "LIVE" : "DRAFT");
  const nextPublishedAt =
    nextStatus === "LIVE"
      ? (listing.publishedAt ?? new Date())
      : nextStatus === "DRAFT"
        ? null
        : listing.publishedAt;

  const updated = await prisma.listing.update({
    where: { id: listing.id },
    data: {
      status: nextStatus,
      publishedAt: nextPublishedAt,
    },
    include: {
      media: { orderBy: { position: "asc" } },
      project: { select: { name: true } },
      location: { include: { country: { select: { name: true } } } },
    },
  });
  return Response.json(listingToProperty(updated));
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { error } = await guard(["ADMIN"]);
  if (error) return error;
  const { id } = await params;
  const result = await prisma.listing.deleteMany({ where: { slug: id } });
  return result.count
    ? new Response(null, { status: 204 })
    : Response.json({ error: "Listing not found." }, { status: 404 });
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { error } = await guard(["ADMIN"]);
  if (error) return error;
  const { id } = await params;
  const listing = await prisma.listing.findUnique({
    where: { slug: id },
    include: {
      media: { orderBy: { position: "asc" } },
      project: { select: { name: true } },
      location: { include: { country: { select: { name: true } } } },
    },
  });
  return listing
    ? Response.json(listingToProperty(listing))
    : Response.json({ error: "Listing not found." }, { status: 404 });
}
