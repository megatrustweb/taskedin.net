-- Add the first-class localized onboarding taxonomy before removing legacy free-text keys.
CREATE TABLE "OnboardingCategory" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "nameAr" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "ordering" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OnboardingCategory_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "OnboardingCategory_key_key" ON "OnboardingCategory"("key");
CREATE INDEX "OnboardingCategory_isActive_ordering_idx" ON "OnboardingCategory"("isActive", "ordering");

ALTER TABLE "OnboardingVideo"
ADD COLUMN "categoryId" TEXT,
ADD COLUMN "durationSeconds" INTEGER,
ADD COLUMN "isFeatured" BOOLEAN NOT NULL DEFAULT false;

-- Preserve every legacy category without presenting its unreviewed key as public localized copy.
WITH legacy_categories AS (
  SELECT DISTINCT
    CASE
      WHEN LOWER(TRIM("categoryKey")) ~ '^[a-z0-9][a-z0-9_-]*$'
        THEN LOWER(TRIM("categoryKey"))
      ELSE 'legacy-' || SUBSTRING(MD5(TRIM("categoryKey")) FROM 1 FOR 12)
    END AS category_key,
    TRIM("categoryKey") AS legacy_label
  FROM "OnboardingVideo"
  WHERE NULLIF(TRIM("categoryKey"), '') IS NOT NULL
), ranked_categories AS (
  SELECT DISTINCT ON (category_key) category_key, legacy_label
  FROM legacy_categories
  ORDER BY category_key, legacy_label
)
INSERT INTO "OnboardingCategory" (
  "id", "key", "nameAr", "nameEn", "ordering", "isActive", "createdAt", "updatedAt"
)
SELECT
  SUBSTRING(MD5('onboarding-category:' || category_key) FROM 1 FOR 8) || '-' ||
  SUBSTRING(MD5('onboarding-category:' || category_key) FROM 9 FOR 4) || '-' ||
  SUBSTRING(MD5('onboarding-category:' || category_key) FROM 13 FOR 4) || '-' ||
  SUBSTRING(MD5('onboarding-category:' || category_key) FROM 17 FOR 4) || '-' ||
  SUBSTRING(MD5('onboarding-category:' || category_key) FROM 21 FOR 12),
  category_key,
  legacy_label,
  legacy_label,
  ROW_NUMBER() OVER (ORDER BY category_key) - 1,
  false,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM ranked_categories;

UPDATE "OnboardingVideo" AS video
SET "categoryId" = category."id"
FROM "OnboardingCategory" AS category
WHERE category."key" = CASE
  WHEN LOWER(TRIM(video."categoryKey")) ~ '^[a-z0-9][a-z0-9_-]*$'
    THEN LOWER(TRIM(video."categoryKey"))
  ELSE 'legacy-' || SUBSTRING(MD5(TRIM(video."categoryKey")) FROM 1 FOR 12)
END
AND NULLIF(TRIM(video."categoryKey"), '') IS NOT NULL;

ALTER TABLE "OnboardingVideo" DROP COLUMN "categoryKey";

ALTER TABLE "OnboardingVideo"
ADD CONSTRAINT "OnboardingVideo_categoryId_fkey"
FOREIGN KEY ("categoryId") REFERENCES "OnboardingCategory"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "OnboardingVideo"
ADD CONSTRAINT "OnboardingVideo_durationSeconds_check"
CHECK ("durationSeconds" IS NULL OR "durationSeconds" > 0);

CREATE INDEX "OnboardingVideo_categoryId_idx" ON "OnboardingVideo"("categoryId");
CREATE INDEX "OnboardingVideo_status_ordering_idx" ON "OnboardingVideo"("status", "ordering");
CREATE INDEX "OnboardingVideo_isFeatured_idx" ON "OnboardingVideo"("isFeatured");
CREATE UNIQUE INDEX "OnboardingVideo_single_featured_idx"
ON "OnboardingVideo" (("isFeatured")) WHERE "isFeatured" = true;
