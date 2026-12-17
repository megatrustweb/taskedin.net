BEGIN;

CREATE TABLE "OdooSettings" (
    "id" TEXT NOT NULL PRIMARY KEY CHECK ("id" = 'odoo'),
    "version" INTEGER NOT NULL DEFAULT 1 CHECK ("version" > 0),
    "enabled" BOOLEAN NOT NULL DEFAULT FALSE,
    "routes" TEXT[] NOT NULL,
    "mapping" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL
);

INSERT INTO "OdooSettings" ("id", "routes", "mapping", "updatedAt")
VALUES ('odoo', ARRAY['sales_inquiry', 'demo_request', 'pricing_quote'],
        '{"phoneField":"phone","includeCity":true,"includeCompany":true,"includeCountry":true}',
        CURRENT_TIMESTAMP);

ALTER TABLE "FormSubmission" ADD COLUMN "odooTest" BOOLEAN NOT NULL DEFAULT FALSE;
-- Historic and non-routed requests never become eligible through a later settings change.
ALTER TABLE "OdooSyncLog"
  ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1 CHECK ("version" > 0),
  ADD COLUMN "simulation" BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN "routeKey" TEXT,
  ADD COLUMN "mapping" JSONB,
  ADD COLUMN "needsReview" BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN "leaseUntil" TIMESTAMP(3),
  ADD CONSTRAINT "OdooSyncLog_simulation_check"
    CHECK (NOT "simulation" OR ("targetObject" = 'CRM_LEAD' AND "routeKey" IS NOT NULL
           AND "mapping" IS NOT NULL));

CREATE INDEX "OdooSyncLog_simulation_status_retryAt_idx"
  ON "OdooSyncLog"("simulation", "status", "retryAt");
CREATE INDEX "OdooSyncLog_simulation_leaseUntil_idx"
  ON "OdooSyncLog"("simulation", "leaseUntil");
COMMIT;
