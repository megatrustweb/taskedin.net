-- Preserve the campaign that would have won the previous public resolver and
-- move any additional active campaigns back to Draft before adding the guard.
WITH "rankedActivePopups" AS (
  SELECT
    "id",
    ROW_NUMBER() OVER (
      ORDER BY "priority" DESC, "updatedAt" DESC, "id" ASC
    ) AS "activeRank"
  FROM "PopupCampaign"
  WHERE "status" = 'ACTIVE'
)
UPDATE "PopupCampaign"
SET
  "status" = 'DRAFT',
  "version" = "version" + 1,
  "updatedAt" = CURRENT_TIMESTAMP
WHERE "id" IN (
  SELECT "id"
  FROM "rankedActivePopups"
  WHERE "activeRank" > 1
);

-- PostgreSQL partial unique indexes are not expressible in Prisma schema syntax.
-- This database guard makes the global single-active invariant concurrency-safe.
CREATE UNIQUE INDEX "PopupCampaign_single_active_idx"
ON "PopupCampaign" ("status")
WHERE "status" = 'ACTIVE';
