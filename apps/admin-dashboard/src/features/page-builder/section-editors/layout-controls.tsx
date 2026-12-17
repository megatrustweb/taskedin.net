import { useEffect, useState } from "react";
import { useOptionalAdminI18n } from "../../../i18n/admin-i18n-provider";
import { useAuth } from "../../../lib/auth-context";
import { hasPermission } from "../../../lib/rbac";
import type { TemplateSummary } from "../types";

export function SavedTemplatePreview({
  purpose,
  templateKey
}: Readonly<{
  purpose: "FEATURE_DETAIL" | "BLOG_POST" | "FEATURES_INDEX" | "BLOG_INDEX";
  templateKey: string;
}>) {
  const { api, staff } = useAuth();
  const { t } = useOptionalAdminI18n();
  const canRead = hasPermission(staff, "templates.read");
  const [templates, setTemplates] = useState<TemplateSummary[] | null>(null);
  useEffect(() => {
    if (!canRead) return;
    let active = true;
    void api.pageBuilder
      .listTemplates(`?status=ACTIVE&kind=SYSTEM&purpose=${purpose}&page=1&pageSize=100`)
      .then(({ items }) => {
        if (active) setTemplates(items);
      })
      .catch(() => {
        if (active) setTemplates([]);
      });
    return () => {
      active = false;
    };
  }, [api, canRead, purpose]);
  if (!canRead || !templates) return null;
  const template = templates.find(
    (item) =>
      item.key === templateKey &&
      item.purpose === purpose &&
      item.isSystem &&
      item.status === "ACTIVE"
  );
  if (!template) return <small role="status">{t("widgets.templatePreview.unavailable")}</small>;
  return (
    <a
      className="button secondary"
      href={`/pages/templates/${encodeURIComponent(template.id)}/preview`}
      rel="noopener noreferrer"
      target="_blank"
    >
      {t("widgets.templatePreview.open")}
    </a>
  );
}
