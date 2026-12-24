"use client";
import { useState } from "react";
import { useAuth } from "../../lib/auth-context";
import { useSnackbar } from "../../components/snackbar-provider";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { ConfirmationDialog } from "../../components/confirmation-dialog";
import { Button } from "../../components/ui";
import type { WorkingCopy } from "./editorial-draft";
export function DraftNotice({
  copy,
  path,
  stale = false,
  disabled = false,
  reload
}: Readonly<{
  copy: WorkingCopy;
  path: string;
  stale?: boolean;
  disabled?: boolean;
  reload: () => Promise<unknown>;
}>) {
  const { t } = useOptionalAdminI18n();
  const { api } = useAuth();
  const { notify } = useSnackbar();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  async function discard() {
    if (!copy.id || busy) return;
    setBusy(true);
    try {
      await api.post(path + "/discard", { draftId: copy.id, draftVersion: copy.version });
      await reload();
      setConfirm(false);
    } catch {
      notify({ tone: "error", title: t("pageBuilder.page.compositionConflict") });
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="notice row" role="status">
      <span>{t(stale ? "pageBuilder.page.staleDraft" : "pageBuilder.page.unpublished")}</span>
      {copy.id && (
        <Button
          type="button"
          disabled={busy || disabled}
          variant="secondary"
          onClick={() => setConfirm(true)}
        >
          {t("pageBuilder.page.discardDraft")}
        </Button>
      )}
      {confirm && (
        <ConfirmationDialog
          title={t("pageBuilder.page.discardDraft")}
          description={t("pageBuilder.page.discardExplanation")}
          confirmLabel={t("pageBuilder.page.discardDraft")}
          onConfirm={() => void discard()}
          onCancel={() => setConfirm(false)}
          isBusy={busy}
        />
      )}
    </div>
  );
}
