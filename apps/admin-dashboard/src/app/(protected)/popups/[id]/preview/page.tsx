"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import { ErrorState, LoadingState } from "../../../../../components/ui";
import {
  popupDetailToForm,
  type PopupFormState
} from "../../../../../features/popups/popup-editor-state";
import {
  loadPopupEditorData,
  usePopupResourceAccess
} from "../../../../../features/popups/popup-editor-load";
import {
  PopupPreviewFrame,
  type PopupPreviewResources
} from "../../../../../features/popups/popup-preview-frame";
import { loadPopupPreviewDraft } from "../../../../../features/popups/popup-preview-draft";
import type { PopupCampaignDetail } from "../../../../../features/popups/types";
import { useAuth } from "../../../../../lib/auth-context";

import { localizeAdminError } from "../../../../../i18n/admin-errors";
import { useAdminI18n } from "../../../../../i18n/admin-i18n-provider";

interface PopupPreviewData extends PopupPreviewResources {
  campaign: PopupCampaignDetail;
  form: PopupFormState;
}

// Combine the campaign with the preview resources this staff member can access.
export default function ProtectedPopupPreview() {
  const { api, staff } = useAuth();
  const access = usePopupResourceAccess(staff);
  const i18n = useAdminI18n();
  const { t } = i18n;
  const params = useParams<{ id: string }>();
  const [data, setData] = useState<PopupPreviewData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void loadPopupEditorData(api, access, params.id)
      .then(({ detail: campaign, previewResources }) => {
        if (!active) return;
        if (!campaign) throw new Error("Missing popup campaign");
        // Only a fresh draft for this campaign revision can override the saved form.
        setData({
          ...previewResources,
          campaign,
          form:
            loadPopupPreviewDraft(campaign.id, campaign.publicRevision, window.sessionStorage) ??
            popupDetailToForm(campaign)
        });
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        setError(localizeAdminError(loadError, i18n, "popups.errors.loadPreview"));
      });
    return () => {
      active = false;
    };
  }, [access, api, i18n, params.id]);

  if (error) return <ErrorState message={error} />;
  if (!data) return <LoadingState label={t("popups.preview.loading")} />;
  return <PopupPreviewFrame {...data} />;
}
