BEGIN;

ALTER TABLE "OdooSettings"
  ADD COLUMN "dedupeMinutes" INTEGER NOT NULL DEFAULT 5 CHECK ("dedupeMinutes" BETWEEN 0 AND 60),
  ADD COLUMN "repeatHours" INTEGER NOT NULL DEFAULT 24 CHECK ("repeatHours" BETWEEN 0 AND 168),
  ADD COLUMN "popupCampaignIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "maxAttempts" INTEGER CHECK ("maxAttempts" BETWEEN 1 AND 10),
  ADD COLUMN "backoffMs" INTEGER CHECK ("backoffMs" BETWEEN 1 AND 300000);

-- No backfill: historic submissions retain their existing eligibility and receipts.
ALTER TABLE "FormSubmission"
  ADD COLUMN "dedupeHash" TEXT,
  ADD COLUMN "repeatCount" INTEGER NOT NULL DEFAULT 0 CHECK ("repeatCount" >= 0),
  ADD COLUMN "lastRepeatAt" TIMESTAMP(3);
ALTER TABLE "PopupLeadSubmission"
  ADD COLUMN "dedupeHash" TEXT,
  ADD COLUMN "repeatCount" INTEGER NOT NULL DEFAULT 0 CHECK ("repeatCount" >= 0),
  ADD COLUMN "lastRepeatAt" TIMESTAMP(3),
  ADD COLUMN "odooSyncStatus" "OdooSyncStatus";

CREATE INDEX "FormSubmission_dedupeHash_createdAt_idx"
  ON "FormSubmission" ("dedupeHash", "createdAt");
CREATE INDEX "PopupLeadSubmission_dedupeHash_createdAt_idx"
  ON "PopupLeadSubmission" ("dedupeHash", "createdAt");

CREATE TABLE "IntakeRepeat" (
  "idempotencyKey" TEXT PRIMARY KEY,
  "fingerprint" TEXT NOT NULL,
  "mode" TEXT NOT NULL CHECK ("mode" IN ('SHORT', 'REPEAT')),
  "formSubmissionId" TEXT REFERENCES "FormSubmission"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "popupLeadSubmissionId" TEXT REFERENCES "PopupLeadSubmission"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "IntakeRepeat_origin_check"
    CHECK (num_nonnulls("formSubmissionId", "popupLeadSubmissionId") = 1)
);
CREATE INDEX "IntakeRepeat_formSubmissionId_createdAt_idx"
  ON "IntakeRepeat" ("formSubmissionId", "createdAt");
CREATE INDEX "IntakeRepeat_popupLeadSubmissionId_createdAt_idx"
  ON "IntakeRepeat" ("popupLeadSubmissionId", "createdAt");

ALTER TABLE "OdooSyncLog"
  ALTER COLUMN "formSubmissionId" DROP NOT NULL,
  ADD COLUMN "popupLeadSubmissionId" TEXT REFERENCES "PopupLeadSubmission"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD COLUMN "verifiedAt" TIMESTAMP(3),
  ADD CONSTRAINT "OdooSyncLog_origin_check"
    CHECK (num_nonnulls("formSubmissionId", "popupLeadSubmissionId") = 1);
CREATE INDEX "OdooSyncLog_popupLeadSubmissionId_idx" ON "OdooSyncLog" ("popupLeadSubmissionId");

COMMIT;
