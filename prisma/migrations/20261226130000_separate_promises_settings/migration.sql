-- Keep the promise section in its own settings table.
CREATE TABLE "PromisesSettings" (
    "id" TEXT NOT NULL DEFAULT 'main',
    "headingAccent" TEXT NOT NULL DEFAULT 'Six',
    "heading" TEXT NOT NULL DEFAULT 'promises behind every deal',
    "intro" TEXT NOT NULL DEFAULT '',
    "pillars" JSONB NOT NULL DEFAULT '[]',
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "PromisesSettings_pkey" PRIMARY KEY ("id")
);

-- Preserve the current promise cards and title when moving from the old combined settings row.
INSERT INTO "PromisesSettings" ("id", "headingAccent", "heading", "intro", "pillars", "updatedAt")
SELECT 'main', 'Six', 'promises behind every deal', 'Six promises behind every deal', "pillars", CURRENT_TIMESTAMP
FROM "WhyNajmSettings"
WHERE "id" = 'main'
ON CONFLICT ("id") DO NOTHING;

ALTER TABLE "WhyNajmSettings"
    DROP COLUMN "pillarsTitle",
    DROP COLUMN "pillarsAccent",
    DROP COLUMN "pillars";
