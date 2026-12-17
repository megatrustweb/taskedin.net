-- Fail before any destructive change when normalized identities would collide.
DO $$
BEGIN
  IF EXISTS (
    SELECT lower(btrim("email"))
    FROM "StaffUser"
    GROUP BY lower(btrim("email"))
    HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION 'admin_rbac_email_normalization_conflict';
  END IF;

  IF EXISTS (
    SELECT lower(regexp_replace(btrim("nameEn"), '[[:space:]]+', ' ', 'g'))
    FROM "Role"
    GROUP BY lower(regexp_replace(btrim("nameEn"), '[[:space:]]+', ' ', 'g'))
    HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION 'admin_rbac_role_name_en_normalization_conflict';
  END IF;

  IF EXISTS (
    SELECT regexp_replace(btrim("nameAr"), '[[:space:]]+', ' ', 'g')
    FROM "Role"
    GROUP BY regexp_replace(btrim("nameAr"), '[[:space:]]+', ' ', 'g')
    HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION 'admin_rbac_role_name_ar_normalization_conflict';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM "Role" WHERE "key" = 'content_editor') THEN
    RAISE EXCEPTION 'admin_rbac_content_editor_role_missing';
  END IF;
END $$;

ALTER TYPE "StaffStatus" ADD VALUE IF NOT EXISTS 'ARCHIVED';

UPDATE "StaffUser"
SET "email" = lower(btrim("email"));

UPDATE "Role"
SET
  "nameEn" = regexp_replace(btrim("nameEn"), '[[:space:]]+', ' ', 'g'),
  "nameAr" = regexp_replace(btrim("nameAr"), '[[:space:]]+', ' ', 'g');

ALTER TABLE "Role"
  ADD COLUMN "isSystem" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1;

ALTER TABLE "StaffUser"
  ADD COLUMN "roleId" TEXT,
  ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN "sessionVersion" INTEGER NOT NULL DEFAULT 1;

UPDATE "Role"
SET "isSystem" = true
WHERE "key" IN ('super_admin', 'content_editor');

WITH "rankedAssignments" AS (
  SELECT
    "StaffRole"."staffUserId",
    "StaffRole"."roleId",
    ROW_NUMBER() OVER (
      PARTITION BY "StaffRole"."staffUserId"
      ORDER BY
        CASE WHEN "Role"."key" = 'super_admin' THEN 0 ELSE 1 END,
        "StaffRole"."createdAt" ASC,
        "StaffRole"."roleId" ASC
    ) AS "assignmentRank"
  FROM "StaffRole"
  INNER JOIN "Role" ON "Role"."id" = "StaffRole"."roleId"
)
UPDATE "StaffUser"
SET "roleId" = "rankedAssignments"."roleId"
FROM "rankedAssignments"
WHERE
  "StaffUser"."id" = "rankedAssignments"."staffUserId"
  AND "rankedAssignments"."assignmentRank" = 1;

WITH "contentEditor" AS (
  SELECT "id" FROM "Role" WHERE "key" = 'content_editor'
)
UPDATE "StaffUser"
SET
  "roleId" = "contentEditor"."id",
  "status" = 'DISABLED',
  "version" = "StaffUser"."version" + 1,
  "sessionVersion" = "StaffUser"."sessionVersion" + 1
FROM "contentEditor"
WHERE "StaffUser"."roleId" IS NULL;

ALTER TABLE "StaffUser"
  ALTER COLUMN "roleId" SET NOT NULL;

DROP TABLE "StaffRole";

ALTER TABLE "StaffUser"
  ADD CONSTRAINT "StaffUser_roleId_fkey"
  FOREIGN KEY ("roleId") REFERENCES "Role"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "StaffUser"
  ADD CONSTRAINT "StaffUser_version_positive" CHECK ("version" > 0),
  ADD CONSTRAINT "StaffUser_sessionVersion_positive" CHECK ("sessionVersion" > 0);

ALTER TABLE "Role"
  ADD CONSTRAINT "Role_version_positive" CHECK ("version" > 0);

CREATE INDEX "StaffUser_status_roleId_idx" ON "StaffUser"("status", "roleId");
CREATE INDEX "StaffUser_roleId_createdAt_idx" ON "StaffUser"("roleId", "createdAt");
CREATE INDEX "Role_isSystem_nameEn_idx" ON "Role"("isSystem", "nameEn");

-- Prisma cannot model these expression indexes; they enforce normalized locale uniqueness.
CREATE UNIQUE INDEX "Role_nameEn_normalized_key"
ON "Role" (lower(regexp_replace(btrim("nameEn"), '[[:space:]]+', ' ', 'g')));

CREATE UNIQUE INDEX "Role_nameAr_normalized_key"
ON "Role" (regexp_replace(btrim("nameAr"), '[[:space:]]+', ' ', 'g'));
