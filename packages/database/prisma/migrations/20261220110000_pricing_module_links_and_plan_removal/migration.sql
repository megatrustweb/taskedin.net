BEGIN;

ALTER TABLE "PricingModule"
  ADD COLUMN "iconKey" TEXT,
  ADD COLUMN "linkPageId" TEXT,
  ADD COLUMN "linkUrl" TEXT,
  ADD CONSTRAINT "PricingModule_link_check"
    CHECK ("linkPageId" IS NULL OR "linkUrl" IS NULL),
  ADD CONSTRAINT "PricingModule_linkPageId_fkey"
    FOREIGN KEY ("linkPageId") REFERENCES "Page"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "PricingModule_linkPageId_idx" ON "PricingModule"("linkPageId");

-- The snapshot and status identify a quote even after its original plan is removed.
ALTER TABLE "FormSubmission"
  DROP CONSTRAINT "FormSubmission_pricingPlanId_fkey",
  DROP CONSTRAINT "FormSubmission_quote_fields_check",
  ADD CONSTRAINT "FormSubmission_quote_fields_check"
    CHECK (("pricingPlanId" IS NULL AND "quoteStatus" IS NULL AND "quoteSnapshot" IS NULL)
        OR ("quoteStatus" IS NOT NULL AND "quoteSnapshot" IS NOT NULL)),
  ADD CONSTRAINT "FormSubmission_pricingPlanId_fkey"
    FOREIGN KEY ("pricingPlanId") REFERENCES "PricingPlan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

COMMIT;
