"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { AdminDialog } from "../../../components/admin-dialog";
import { Button } from "../../../components/ui";
import { useAdminI18n } from "../../../i18n/admin-i18n-provider";

export function HeaderRemoveButton({
  busy,
  name,
  hasChildren,
  onRemove
}: Readonly<{
  busy: boolean;
  name: string;
  hasChildren: boolean;
  onRemove: () => void;
}>) {
  const [open, setOpen] = useState(false);
  const { t } = useAdminI18n();
  const close = () => setOpen(false);
  return (
    <>
      <Button variant="secondary" type="button" disabled={busy} onClick={() => setOpen(true)}>
        <Trash2 size={16} aria-hidden />
        {t("structure.shell.removeItem")}
      </Button>
      {open && (
        <AdminDialog
          open
          title={t("structure.shell.removeDialog")}
          isBusy={busy}
          onClose={close}
          footer={
            <div className="actions">
              <Button type="button" variant="secondary" data-dialog-autofocus onClick={close}>
                {t("common.actions.cancel")}
              </Button>
              <Button type="button" variant="danger" disabled={busy} onClick={onRemove}>
                {t("structure.shell.removeItem")}
              </Button>
            </div>
          }
        >
          {name && (
            <strong>
              <bdi>{name}</bdi>
            </strong>
          )}
          <p>{t("structure.shell.removeHint")}</p>
          {hasChildren && <p>{t("structure.shell.promoteChildren")}</p>}
        </AdminDialog>
      )}
    </>
  );
}
