"use client";

import { Badge } from "../../../components/ui";
import { useOptionalAdminI18n } from "../../../i18n/admin-i18n-provider";
import {
  pageBuilderStatusLabel,
  pagePurposeLabel,
  templateKindLabel
} from "../page-builder-localization";
import type { TemplateDetail } from "../types";

export function TemplateIdentity({ template }: Readonly<{ template: TemplateDetail }>) {
  const translator = useOptionalAdminI18n();
  const { plural, t } = translator;
  return (
    <section className="panel template-identity-strip">
      <div>
        <span>{t("pageBuilder.templates.identity.key")}</span>
        <code>{template.key}</code>
      </div>
      <div>
        <span>{t("pageBuilder.templates.identity.purpose")}</span>
        <strong>{pagePurposeLabel(template.purpose, translator)}</strong>
      </div>
      <div>
        <span>{t("pageBuilder.templates.identity.kind")}</span>
        <strong>{templateKindLabel(template.isSystem, translator)}</strong>
      </div>
      <div>
        <span>{t("pageBuilder.templates.identity.status")}</span>
        <Badge tone={template.status === "ACTIVE" ? "green" : "orange"}>
          {pageBuilderStatusLabel(template.status, translator)}
        </Badge>
      </div>
      <div>
        <span>{t("pageBuilder.templates.identity.usage")}</span>
        <strong>{plural("pageBuilder.templates.pageCount", template.pageCount)}</strong>
      </div>
    </section>
  );
}
