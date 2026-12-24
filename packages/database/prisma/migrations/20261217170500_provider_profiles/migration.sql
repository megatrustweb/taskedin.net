BEGIN;
CREATE TABLE "IntegrationProfile" (
  "id" TEXT NOT NULL PRIMARY KEY CHECK ("id" IN ('smtp','odoo')),
  "version" INTEGER NOT NULL DEFAULT 1 CHECK ("version" > 0),
  "sealed" TEXT,
  "binding" TEXT,
  "active" BOOLEAN NOT NULL DEFAULT FALSE,
  "rotating" BOOLEAN NOT NULL DEFAULT FALSE,
  "checkedAt" TIMESTAMP(3),
  "checkCode" TEXT,
  "fields" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CHECK (NOT "active" OR ("id" = 'odoo' AND "sealed" IS NOT NULL AND "binding" IS NOT NULL
    AND "checkedAt" IS NOT NULL AND "checkCode" IS NOT DISTINCT FROM 'READY'))
);
INSERT INTO "IntegrationProfile" ("id","updatedAt") VALUES ('smtp', CURRENT_TIMESTAMP), ('odoo', CURRENT_TIMESTAMP);
ALTER TABLE "OdooSyncLog" ADD COLUMN "liveBinding" TEXT,
  ADD CONSTRAINT "OdooSyncLog_live_check" CHECK ("liveBinding" IS NULL OR
   (NOT "simulation" AND "targetObject" = 'CRM_LEAD' AND "routeKey" IS NOT NULL AND "mapping" IS NOT NULL));
CREATE INDEX "OdooSyncLog_liveBinding_status_retryAt_idx" ON "OdooSyncLog"("liveBinding","status","retryAt");
INSERT INTO "Permission" ("id", "key", "description", "updatedAt")
SELECT gen_random_uuid()::text, p.key, p.description, CURRENT_TIMESTAMP FROM (VALUES
  ('odoo.credentials.manage','Manage write-only Odoo credentials'),
  ('odoo.connection.test','Verify Odoo identity and CRM fields'),
  ('odoo.activate','Activate or pause Odoo delivery'),
  ('system.email.configure','Configure the email provider')
) AS p(key,description) ON CONFLICT ("key") DO NOTHING;
INSERT INTO "RolePermission" ("roleId","permissionId")
SELECT r."id",p."id" FROM "Role" r CROSS JOIN "Permission" p
WHERE r."key" = 'super_admin' AND p."key" IN ('odoo.credentials.manage','odoo.connection.test','odoo.activate','system.email.configure')
ON CONFLICT DO NOTHING;
COMMIT;
