BEGIN;

-- CreateEnum
CREATE TYPE "PricingType" AS ENUM ('FIXED', 'STARTING_FROM', 'REQUEST_QUOTE');

-- CreateEnum
CREATE TYPE "QuoteStatus" AS ENUM ('NEW', 'IN_REVIEW', 'CONTACTED', 'QUOTATION_SENT', 'WON', 'LOST');

-- AlterTable
ALTER TABLE "PricingPlan" ADD COLUMN     "pricingType" "PricingType" NOT NULL DEFAULT 'REQUEST_QUOTE',
ADD COLUMN     "quoteButtonAr" TEXT,
ADD COLUMN     "quoteButtonEn" TEXT,
ADD COLUMN     "quoteDescriptionAr" TEXT,
ADD COLUMN     "quoteDescriptionEn" TEXT,
ADD COLUMN     "quoteRequestTypeId" TEXT,
ADD COLUMN     "quoteTitleAr" TEXT,
ADD COLUMN     "quoteTitleEn" TEXT,
ADD COLUMN     "showTrialButton" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "FormSubmission" ADD COLUMN     "pricingPlanId" TEXT,
ADD COLUMN     "quoteSnapshot" JSONB,
ADD COLUMN     "quoteStatus" "QuoteStatus",
ADD COLUMN     "quoteVersion" INTEGER NOT NULL DEFAULT 1;

-- CreateIndex
CREATE INDEX "PricingPlan_quoteRequestTypeId_idx" ON "PricingPlan"("quoteRequestTypeId");

-- CreateIndex
CREATE INDEX "FormSubmission_pricingPlanId_idx" ON "FormSubmission"("pricingPlanId");

-- CreateIndex
CREATE INDEX "FormSubmission_quoteStatus_createdAt_idx" ON "FormSubmission"("quoteStatus", "createdAt");

-- AddForeignKey
ALTER TABLE "PricingPlan" ADD CONSTRAINT "PricingPlan_quoteRequestTypeId_fkey" FOREIGN KEY ("quoteRequestTypeId") REFERENCES "RequestType"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FormSubmission" ADD CONSTRAINT "FormSubmission_pricingPlanId_fkey" FOREIGN KEY ("pricingPlanId") REFERENCES "PricingPlan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Preserve the pricing snapshot on every quote and keep regular requests independent.
ALTER TABLE "FormSubmission" ADD CONSTRAINT "FormSubmission_quote_fields_check"
  CHECK (("pricingPlanId" IS NULL AND "quoteStatus" IS NULL AND "quoteSnapshot" IS NULL)
      OR ("pricingPlanId" IS NOT NULL AND "quoteStatus" IS NOT NULL AND "quoteSnapshot" IS NOT NULL));

INSERT INTO "RequestType" ("id", "key", "labelAr", "labelEn", "isActive", "ordering", "createdAt", "updatedAt")
VALUES (gen_random_uuid()::text, 'pricing_quote', 'طلب عرض سعر', 'Pricing Quote Request', TRUE, 4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;

COMMIT;
