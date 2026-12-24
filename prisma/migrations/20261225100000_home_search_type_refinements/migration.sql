ALTER TABLE "HomeSearchOption"
ADD COLUMN "refinements" JSONB NOT NULL DEFAULT '[]'::jsonb;
