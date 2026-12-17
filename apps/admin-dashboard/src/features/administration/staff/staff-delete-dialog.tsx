"use client";
import type { AdminStaff } from "@taskedin/shared-types-validation";
import { useRef, useState } from "react";
import { AdminDialog } from "../../../components/admin-dialog";
import { restoreTableActionFocus } from "../../../components/data-table/table-actions-menu";
import { Button, Field, TextInput, ErrorState } from "../../../components/ui";
import { localizeAdminError } from "../../../i18n/admin-errors";
import { useAdminI18n } from "../../../i18n/admin-i18n-provider";
import { useAuth } from "../../../lib/auth-context";

export function StaffDeleteDialog({
  target,
  onClose,
  onDeleted
}: Readonly<{ target: AdminStaff; onClose: () => void; onDeleted: () => void }>) {
  const { api } = useAuth();
  const i18n = useAdminI18n();
  const { t } = i18n;
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [error, setError] = useState("");
  const valid = typed.trim().toLowerCase() === target.email.toLowerCase();
  function close() {
    restoreTableActionFocus("staff-actions-" + target.id);
    onClose();
  }
  async function confirm() {
    if (!valid || lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      await api.administration.deleteStaff(target.id, target.version);
      onDeleted();
    } catch (reason) {
      setError(localizeAdminError(reason, i18n, "administration.staff.delete.failure"));
      setTyped("");
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }
  return (
    <AdminDialog
      open
      onClose={close}
      isBusy={busy}
      title={t("administration.staff.delete.title")}
      footer={
        <div className="actions">
          <Button
            variant="secondary"
            type="button"
            data-dialog-autofocus
            disabled={busy}
            onClick={close}
          >
            {t("common.actions.cancel")}
          </Button>
          <Button
            variant="danger"
            type="button"
            disabled={!valid || busy}
            onClick={() => void confirm()}
          >
            {t(busy ? "common.actions.working" : "pageBuilder.actions.permanentlyDelete")}
          </Button>
        </div>
      }
    >
      <div className="stack">
        <strong>
          <bdi>{target.displayName}</bdi>
        </strong>
        <span>{t("administration.staff.delete.warning")}</span>
        <Field label={t("administration.staff.delete.verify", { email: target.email })}>
          <TextInput
            dir="ltr"
            autoComplete="off"
            type="email"
            disabled={busy}
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
          />
        </Field>
        {error ? <ErrorState message={error} /> : null}
      </div>
    </AdminDialog>
  );
}
