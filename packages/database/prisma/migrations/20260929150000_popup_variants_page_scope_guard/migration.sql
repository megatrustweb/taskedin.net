-- Add the immutable popup rendering variant. Existing campaigns remain offers.
CREATE TYPE "PopupCampaignKind" AS ENUM ('OFFER', 'CONTACT_FORM');

ALTER TABLE "PopupCampaign"
ADD COLUMN "kind" "PopupCampaignKind" NOT NULL DEFAULT 'OFFER';

-- Retire the earlier global single-active compatibility guard and index. This
-- migration replaces them with a final-transaction Page-scope invariant.
DROP TRIGGER IF EXISTS "PopupCampaign_single_active_guard" ON "PopupCampaign";
DROP FUNCTION IF EXISTS "taskedin_enforce_single_active_popup"();
DROP INDEX IF EXISTS "PopupCampaign_single_active_idx";

CREATE OR REPLACE FUNCTION "taskedin_assert_popup_active_scope"()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  -- Serialize activations and active target edits, including deferred checks
  -- from concurrent transactions, before examining their final state.
  PERFORM pg_advisory_xact_lock(918274611);

  IF EXISTS (
    SELECT 1
    FROM "PopupCampaign" AS "left"
    JOIN "PopupCampaign" AS "right"
      ON "left"."id" < "right"."id"
    WHERE "left"."status" = 'ACTIVE'
      AND "right"."status" = 'ACTIVE'
      AND (
        "left"."targetMode" = 'ALL_PAGES'
        OR "right"."targetMode" = 'ALL_PAGES'
        OR EXISTS (
          SELECT 1
          FROM "PopupCampaignTargetPage" AS "leftTarget"
          JOIN "PopupCampaignTargetPage" AS "rightTarget"
            ON "leftTarget"."pageId" = "rightTarget"."pageId"
          WHERE "leftTarget"."popupCampaignId" = "left"."id"
            AND "rightTarget"."popupCampaignId" = "right"."id"
        )
      )
  ) THEN
    RAISE EXCEPTION USING
      ERRCODE = '23514',
      CONSTRAINT = 'PopupCampaign_active_scope_exclusion',
      MESSAGE = 'Active popup campaigns must have disjoint Page scopes.';
  END IF;

  RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER "PopupCampaign_active_scope_guard"
AFTER INSERT OR UPDATE OF "status", "targetMode" ON "PopupCampaign"
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION "taskedin_assert_popup_active_scope"();

CREATE CONSTRAINT TRIGGER "PopupCampaignTargetPage_active_scope_guard"
AFTER INSERT OR UPDATE OR DELETE ON "PopupCampaignTargetPage"
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION "taskedin_assert_popup_active_scope"();
