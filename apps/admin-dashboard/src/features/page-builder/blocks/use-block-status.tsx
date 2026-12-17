"use client";

import { Archive, RotateCcw } from "lucide-react";
import { useRef, useState } from "react";
import { AdminDialog } from "../../../components/admin-dialog";
import {
  restoreTableActionFocus,
  type TableActionItem
} from "../../../components/data-table/table-actions-menu";
import { useSnackbar } from "../../../components/snackbar-provider";
import { Button } from "../../../components/ui";
import { useOptionalAdminI18n } from "../../../i18n/admin-i18n-provider";
import { ApiClientError } from "../../../lib/api-client";
import { useAuth } from "../../../lib/auth-context";
import { hasPermission } from "../../../lib/rbac";
import { localizedBlockName } from "../page-builder-localization";
import type { BlockSummary } from "../types";

export type BlockStatusActions = (block: BlockSummary) => TableActionItem[];

export function useBlockStatus(refresh: () => void) {
  const { api, staff } = useAuth();
  const { locale, t } = useOptionalAdminI18n();
  const { notify } = useSnackbar();
  const [selected, setSelected] = useState<BlockSummary>();
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const canWrite = hasPermission(staff, "blocks.write");
  const statusActions: BlockStatusActions = (block) => {
    if (!canWrite) return [];
    const archived = block.status === "ARCHIVED";
    return [
      {
        label: t(archived ? "pageBuilder.blockStatus.restore" : "common.actions.archive"),
        icon: archived ? <RotateCcw aria-hidden size={17} /> : <Archive aria-hidden size={17} />,
        onSelect: () => setSelected(block)
      }
    ];
  };
  const restoring = selected?.status === "ARCHIVED";
  async function update() {
    if (!selected || !canWrite || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    try {
      await api.pageBuilder.setBlockStatus(selected.id, {
        status: restoring ? "ACTIVE" : "ARCHIVED",
        expectedVersion: selected.version
      });
      notify({
        tone: "success",
        title: t(
          restoring ? "pageBuilder.blockStatus.restored" : "pageBuilder.blockStatus.archived"
        )
      });
    } catch (error) {
      const body = error instanceof ApiClientError ? error.body : undefined;
      const inUse =
        body &&
        typeof body === "object" &&
        "code" in body &&
        body.code === "BLOCK_IN_USE_PUBLIC_CODE";
      notify({
        tone: "error",
        title: t(inUse ? "pageBuilder.blockStatus.inUse" : "pageBuilder.blockStatus.failed")
      });
    } finally {
      submitting.current = false;
      setBusy(false);
      setSelected(undefined);
      refresh();
    }
  }
  function close() {
    if (selected) restoreTableActionFocus("block-actions-" + selected.id);
    setSelected(undefined);
  }
  const statusDialog =
    selected && canWrite ? (
      <AdminDialog
        open
        isBusy={busy}
        title={t(
          restoring
            ? "pageBuilder.blockStatus.restoreTitle"
            : "pageBuilder.blockStatus.archiveTitle"
        )}
        onClose={close}
        footer={
          <div className="actions">
            <Button
              type="button"
              variant="secondary"
              data-dialog-autofocus
              disabled={busy}
              onClick={close}
            >
              {t("common.actions.cancel")}
            </Button>
            <Button type="button" disabled={busy} onClick={() => void update()}>
              {t(
                busy
                  ? "common.actions.working"
                  : restoring
                    ? "pageBuilder.blockStatus.restore"
                    : "common.actions.archive"
              )}
            </Button>
          </div>
        }
      >
        <strong>{localizedBlockName(selected, locale)}</strong>
        <p>
          {t(
            restoring
              ? "pageBuilder.blockStatus.restoreHint"
              : "pageBuilder.blockStatus.archiveHint"
          )}
        </p>
      </AdminDialog>
    ) : null;
  return { statusActions, statusDialog };
}
