-- Add first-class FAQ categories and safe related destinations without removing the
-- legacy categoryKey column used by existing Home/Pricing FAQ configurations.
CREATE TABLE "FAQCategory" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "nameAr" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "ordering" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FAQCategory_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "FAQItem"
ADD COLUMN "categoryId" TEXT,
ADD COLUMN "relatedLabelAr" TEXT,
ADD COLUMN "relatedLabelEn" TEXT,
ADD COLUMN "relatedPageId" TEXT,
ADD COLUMN "relatedExternalLinkKey" TEXT;

CREATE UNIQUE INDEX "FAQCategory_key_key" ON "FAQCategory"("key");
CREATE INDEX "FAQCategory_isActive_ordering_idx" ON "FAQCategory"("isActive", "ordering");
CREATE INDEX "FAQItem_categoryId_idx" ON "FAQItem"("categoryId");
CREATE INDEX "FAQItem_relatedPageId_idx" ON "FAQItem"("relatedPageId");
CREATE INDEX "FAQItem_status_ordering_idx" ON "FAQItem"("status", "ordering");

ALTER TABLE "FAQItem"
ADD CONSTRAINT "FAQItem_categoryId_fkey"
FOREIGN KEY ("categoryId") REFERENCES "FAQCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "FAQItem"
ADD CONSTRAINT "FAQItem_relatedPageId_fkey"
FOREIGN KEY ("relatedPageId") REFERENCES "Page"("id") ON DELETE SET NULL ON UPDATE CASCADE;
