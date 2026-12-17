-- Install the compatibility guard before the unique index migration. During a
-- pre-deploy rollout (or a rollback), an older API may still activate a row
-- without first drafting the previous campaign. The trigger preserves the
-- single-active behavior for both old and new writers.
CREATE OR REPLACE FUNCTION "taskedin_enforce_single_active_popup"()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW."status" = 'ACTIVE' THEN
    PERFORM pg_advisory_xact_lock(918274611);

    UPDATE "PopupCampaign"
    SET
      "status" = 'DRAFT',
      "version" = "version" + 1,
      "updatedAt" = CURRENT_TIMESTAMP,
      "updatedById" = COALESCE(NEW."updatedById", "updatedById")
    WHERE "status" = 'ACTIVE'
      AND "id" <> NEW."id";
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER "PopupCampaign_single_active_guard"
BEFORE INSERT OR UPDATE OF "status" ON "PopupCampaign"
FOR EACH ROW
EXECUTE FUNCTION "taskedin_enforce_single_active_popup"();
