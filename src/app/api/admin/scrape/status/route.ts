import { z } from "zod";
import { guard } from "@/lib/admin-guard";
import { prisma } from "@/lib/prisma";
import { loadScrapeJob, saveScrapeJob } from "@/lib/scraper/storage";

export const runtime = "nodejs";

const statusUpdateSchema = z.object({
  jobId: z.string().min(4).max(100).optional(),
  slugs: z.array(z.string().min(1).max(200)).min(1).max(500),
  status: z.enum(["DRAFT", "LIVE", "PAUSED"]),
});

export async function PATCH(request: Request) {
  const { error } = await guard(["ADMIN"]);
  if (error) return error;

  const parsed = statusUpdateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid status update payload." },
      { status: 400 },
    );
  }

  const { jobId, slugs, status } = parsed.data;
  const uniqueSlugs = [...new Set(slugs)];

  try {
    const updateData =
      status === "LIVE"
        ? { status, publishedAt: new Date() }
        : status === "DRAFT"
          ? { status, publishedAt: null }
          : { status };
    const updated = await prisma.listing.updateMany({
      where: { slug: { in: uniqueSlugs } },
      data: updateData,
    });

    if (jobId) {
      const job = await loadScrapeJob(jobId);
      if (job?.importSummary) {
        const slugSet = new Set(uniqueSlugs);
        const updatedResults = job.importSummary.results.map((item) =>
          item.listingSlug && slugSet.has(item.listingSlug)
            ? { ...item, listingStatus: status }
            : item,
        );
        const activeStatuses = updatedResults
          .filter((item) => item.status === "created" || item.status === "updated")
          .map((item) => item.listingStatus ?? job.importSummary?.publishStatus ?? "DRAFT");
        const allSame =
          activeStatuses.length > 0 && activeStatuses.every((s) => s === activeStatuses[0]);

        job.importSummary = {
          ...job.importSummary,
          publishStatus:
            allSame && (activeStatuses[0] === "LIVE" || activeStatuses[0] === "DRAFT")
              ? activeStatuses[0]
              : job.importSummary.publishStatus,
          results: updatedResults,
        };
        await saveScrapeJob(job);
      }
    }

    return Response.json(
      { updatedCount: updated.count, status, slugs: uniqueSlugs },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (cause) {
    console.error("Batch scrape status update failed:", cause);
    return Response.json({ error: "Could not update imported listing statuses." }, { status: 500 });
  }
}
