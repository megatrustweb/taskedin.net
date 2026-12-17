"use client";

import { useEffect, useRef, useState } from "react";
import { restoreTableActionFocus } from "../../../components/data-table/table-actions-menu";
import { AdminDialog } from "../../../components/admin-dialog";
import { useSnackbar } from "../../../components/snackbar-provider";
import { Button, ErrorState } from "../../../components/ui";
import { useAdminI18n } from "../../../i18n/admin-i18n-provider";
import { ApiClientError } from "../../../lib/api-client";
import { useAuth } from "../../../lib/auth-context";
import { hasPermission } from "../../../lib/rbac";
import { DeletionOptions } from "./deletion-options";
import {
  deletionRequest,
  validatesReview,
  type DeletionChoice,
  type DeletionReview,
  type DeletionTarget,
  type Replacement
} from "./model";
import styles from "./deletion.module.css";

export function DeletionDialog({
  kind,
  id,
  name,
  options = [],
  onStale,
  onClose,
  onDeleted
}: Readonly<
  DeletionTarget & {
    name: string;
    options?: Replacement[];
    onStale?: () => void;
    onClose: () => void;
    onDeleted: (id: string) => void;
  }
>) {
  const { api, staff } = useAuth();
  const { t } = useAdminI18n();
  const { notify } = useSnackbar();
  const [review, setReview] = useState<DeletionReview>();
  const [choice, setChoice] = useState<DeletionChoice>({});
  const [loadError, setLoadError] = useState(false);
  const [notice, setNotice] = useState<"changed" | "failed">();
  const [refresh, setRefresh] = useState(0);
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  useEffect(() => {
    let active = true;
    const target = { id, kind };
    void api.pageBuilder.previewDeletion(target).then(
      (result) => {
        if (!active) return;
        if (validatesReview(target, result)) setReview(result);
        else setLoadError(true);
      },
      () => {
        if (active) setLoadError(true);
      }
    );
    return () => {
      active = false;
    };
  }, [api, id, kind, refresh]);

  function close() {
    restoreTableActionFocus((kind === "page" ? "page-actions-" : "taxonomy-actions-") + id);
    onClose();
  }

  function reload() {
    setLoadError(false);
    setChoice({});
    setReview(undefined);
    setRefresh((value) => value + 1);
  }

  const request = review && deletionRequest(review, choice, options);
  const canDelete = review?.canDelete && !review.blockers.length;
  async function remove() {
    if (!request || request.id !== id || request.kind !== kind || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setNotice(undefined);
    try {
      await api.pageBuilder.confirmDeletion(request);
    } catch (error) {
      setNotice(error instanceof ApiClientError && error.status === 409 ? "changed" : "failed");
      reload();
      onStale?.();
      setBusy(false);
      submitting.current = false;
      return;
    }
    notify({ title: t("pageBuilder.deletion.success", { name }), tone: "success" });
    onDeleted(id);
  }

  return (
    <AdminDialog
      open
      isBusy={busy}
      onClose={close}
      title={t("pageBuilder.deletion.title")}
      footer={
        <div className={styles.footer}>
          <Button
            type="button"
            variant="secondary"
            data-dialog-autofocus
            disabled={busy}
            onClick={close}
          >
            {t(canDelete ? "common.actions.cancel" : "common.actions.close")}
          </Button>
          {canDelete ? (
            <Button
              type="button"
              variant="danger"
              disabled={!request || busy}
              onClick={() => void remove()}
            >
              {t(
                busy
                  ? "common.actions.working"
                  : choice.mode === "cascade"
                    ? "pageBuilder.deletion.deleteAll"
                    : "pageBuilder.actions.permanentlyDelete"
              )}
            </Button>
          ) : null}
        </div>
      }
    >
      <div className={styles.content}>
        <strong className={styles.subject}>
          <bdi>{name}</bdi>
        </strong>
        {notice ? <ErrorState message={t(`pageBuilder.deletion.${notice}`)} /> : null}
        {loadError ? (
          <>
            <ErrorState message={t("pageBuilder.deletion.unavailable")} />
            <div>
              <Button variant="secondary" type="button" onClick={reload}>
                {t("common.actions.retry")}
              </Button>
            </div>
          </>
        ) : review ? (
          <DeletionOptions
            review={review}
            choice={choice}
            options={options}
            canBrowse={hasPermission(staff, "pages.read")}
            busy={busy}
            onChange={setChoice}
          />
        ) : (
          <p role="status">{t("content.taxonomy.checkingDependencies")}</p>
        )}
      </div>
    </AdminDialog>
  );
}
