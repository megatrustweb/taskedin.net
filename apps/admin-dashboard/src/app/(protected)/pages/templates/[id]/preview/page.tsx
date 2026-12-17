"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import { ErrorState, LoadingState } from "../../../../../../components/ui";
import { useTrustedPreviewOrigin } from "../../../../../../features/page-builder/composition-editor/preview-origin";
import { StandaloneCompositionPreview } from "../../../../../../features/page-builder/composition-editor/standalone-composition-preview";
import {
  templateOwner,
  templateSectionToEditor
} from "../../../../../../features/page-builder/templates/template-composition-editor";
import type { TemplateDetail } from "../../../../../../features/page-builder/types";
import { useAuth } from "../../../../../../lib/auth-context";
import { useOptionalAdminI18n } from "../../../../../../i18n/admin-i18n-provider";
import { localizeAdminError } from "../../../../../../i18n/admin-errors";
import {
  localizedTemplateName,
  pageBuilderStatusLabel
} from "../../../../../../features/page-builder/page-builder-localization";

// Preview the template's own section order and media without applying it to a page.
export default function ProtectedTemplatePreview() {
  const { api } = useAuth();
  const translator = useOptionalAdminI18n();
  const { locale, plural, t } = translator;
  const params = useParams<{ id: string }>();
  const [template, setTemplate] = useState<TemplateDetail | null>(null);
  const previewBaseUrl = useTrustedPreviewOrigin() ?? "";
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void api.pageBuilder
      .template(params.id)
      .then((nextTemplate) => {
        if (!active) return;
        setTemplate(nextTemplate);
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        setError(localizeAdminError(loadError, translator, "pageBuilder.protected.template.error"));
      });
    return () => {
      active = false;
    };
  }, [api, params.id]);

  if (error) return <ErrorState message={error} />;
  if (!template) {
    return <LoadingState label={t("pageBuilder.protected.template.loading")} />;
  }

  // Sort a copy to preserve the original template object while adapting its sections.
  const sections = [...template.sections]
    .sort((left, right) => left.ordering - right.ordering)
    .map((section) => templateSectionToEditor(section, template.purpose));
  return (
    <StandaloneCompositionPreview
      backHref={`/pages/templates/${template.id}`}
      backLabel={t("pageBuilder.actions.backToTemplateEditor")}
      media={template.previewMedia}
      owner={templateOwner(template)}
      previewBaseUrl={previewBaseUrl}
      sections={sections}
      subtitle={plural("pageBuilder.composition.subtitle", sections.length, {
        owner: pageBuilderStatusLabel(template.status, translator)
      })}
      title={localizedTemplateName(template, locale)}
    />
  );
}
