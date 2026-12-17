BEGIN;

-- Active scopes may overlap. Keep all campaigns, targets, leads and revision counters intact.
DROP TRIGGER IF EXISTS "PopupCampaign_active_scope_guard" ON "PopupCampaign";
DROP TRIGGER IF EXISTS "PopupCampaignTargetPage_active_scope_guard" ON "PopupCampaignTargetPage";
DROP FUNCTION IF EXISTS "taskedin_assert_popup_active_scope"();

CREATE TABLE "PopupTypeDefaults" (
    "kind" "PopupCampaignKind" NOT NULL,
    "defaults" JSONB NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "PopupTypeDefaults_pkey" PRIMARY KEY ("kind")
);

COMMIT;
