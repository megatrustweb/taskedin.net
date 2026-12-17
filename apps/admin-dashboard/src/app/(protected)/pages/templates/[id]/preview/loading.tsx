"use client";

import { LoadingState } from "../../../../../../components/ui";
import { useOptionalAdminI18n } from "../../../../../../i18n/admin-i18n-provider";

export default function LoadingTemplatePreview() {
  const { t } = useOptionalAdminI18n();
  return <LoadingState label={t("pageBuilder.protected.template.loading")} />;
}
