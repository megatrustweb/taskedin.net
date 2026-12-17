ALTER TABLE "BlogCategory"
ADD COLUMN "ordering" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "BlogTag"
ADD COLUMN "ordering" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "BlogPost"
ADD COLUMN "authorNameAr" TEXT,
ADD COLUMN "authorNameEn" TEXT,
ADD COLUMN "readingTimeMinutesAr" INTEGER,
ADD COLUMN "readingTimeMinutesEn" INTEGER,
ADD COLUMN "isFeatured" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "featuredOrder" INTEGER NOT NULL DEFAULT 0;

CREATE INDEX "BlogCategory_ordering_idx" ON "BlogCategory"("ordering");
CREATE INDEX "BlogTag_ordering_idx" ON "BlogTag"("ordering");
CREATE INDEX "BlogPost_status_publishedAt_idx" ON "BlogPost"("status", "publishedAt");
CREATE INDEX "BlogPost_isFeatured_featuredOrder_idx" ON "BlogPost"("isFeatured", "featuredOrder");
