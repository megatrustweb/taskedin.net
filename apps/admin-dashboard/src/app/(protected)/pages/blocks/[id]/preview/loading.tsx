"use client";

import { LoadingState } from "../../../../../../components/ui";
import { useOptionalAdminI18n } from "../../../../../../i18n/admin-i18n-provider";

export default function LoadingBlockPreview() {
  const { t } = useOptionalAdminI18n();
  return <LoadingState label={t("pageBuilder.protected.block.loading")} />;
}
