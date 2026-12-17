"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import { ErrorState, LoadingState } from "../../../../../components/ui";
import { useTrustedPreviewOrigin } from "../../../../../features/page-builder/composition-editor/preview-origin";
import { StandaloneCompositionPreview } from "../../../../../features/page-builder/composition-editor/standalone-composition-preview";
import {
  pageSections,
  pageToCompositionOwner
} from "../../../../../features/page-builder/pages/page-editor-adapter";
import { useAuth } from "../../../../../lib/auth-context";
import type { CmsPagePreview } from "../../../../../lib/types";
import { useOptionalAdminI18n } from "../../../../../i18n/admin-i18n-provider";
import { localizeAdminError } from "../../../../../i18n/admin-errors";
import {
  localizedPageTitle,
  pageBuilderStatusLabel
} from "../../../../../features/page-builder/page-builder-localization";

// Preview the stored page and its media through the renderer trusted by the Admin server.
export default function ProtectedPagePreview() {
  const { api } = useAuth();
  const translator = useOptionalAdminI18n();
  const { locale, plural, t } = translator;
  const params = useParams<{ id: string }>();
  const [data, setData] = useState<CmsPagePreview | null>(null);
  const previewBaseUrl = useTrustedPreviewOrigin() ?? "";
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void api
      .previewPage(params.id)
      .then((preview) => {
        if (!active) return;
        setData(preview);
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        setError(localizeAdminError(loadError, translator, "pageBuilder.protected.page.error"));
      });
    return () => {
      active = false;
    };
  }, [api, params.id]);

  if (error) return <ErrorState message={error} />;
  if (!data) return <LoadingState label={t("pageBuilder.protected.page.loading")} />;

  // Use the section snapshot and media from the same authenticated response.
  const sections = pageSections(data.page);
  return (
    <StandaloneCompositionPreview
      backHref={`/pages/${data.page.id}`}
      backLabel={t("pageBuilder.actions.backToPageEditor")}
      media={data.media}
      owner={pageToCompositionOwner(data.page)}
      previewBaseUrl={previewBaseUrl}
      sections={sections}
      subtitle={plural("pageBuilder.composition.subtitle", sections.length, {
        owner: pageBuilderStatusLabel(data.page.status, translator)
      })}
      title={localizedPageTitle(data.page, locale)}
    />
  );
}
