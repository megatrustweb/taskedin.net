"use client";

import { useAdminDialog } from "../../components/admin-dialog";
import { ConfirmationDialog } from "../../components/confirmation-dialog";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { localizedPopupName } from "./popup-localization";
import type { PopupCampaignSummary } from "./types";

export function PopupDeleteDialog({
  onClose,
  onConfirm,
  popup
}: Readonly<{
  onClose: () => void;
  onConfirm: () => void;
  popup: Pick<PopupCampaignSummary, "nameAr" | "nameEn">;
}>) {
  const { locale, t } = useOptionalAdminI18n();
  const { dialogRef } = useAdminDialog({ open: true, onClose });
  const name = localizedPopupName(locale, popup, t("common.values.unavailable"));
  return (
    <ConfirmationDialog
      dialogRef={dialogRef}
      title={t("popups.actions.named.delete", { name })}
      description={t("popups.confirm.delete", { name })}
      confirmLabel={t("popups.actions.delete")}
      onCancel={onClose}
      onConfirm={() => {
        onClose();
        onConfirm();
      }}
    />
  );
}
