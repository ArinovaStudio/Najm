ALTER TABLE "Article" ADD COLUMN "countryId" TEXT;
ALTER TABLE "Article" ADD COLUMN "cityId" TEXT;

CREATE INDEX "Article_countryId_cityId_idx" ON "Article"("countryId", "cityId");

ALTER TABLE "Article" ADD CONSTRAINT "Article_countryId_fkey"
  FOREIGN KEY ("countryId") REFERENCES "Country"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Article" ADD CONSTRAINT "Article_cityId_fkey"
  FOREIGN KEY ("cityId") REFERENCES "City"("id") ON DELETE SET NULL ON UPDATE CASCADE;
