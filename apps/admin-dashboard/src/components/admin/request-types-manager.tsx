"use client";

import { Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { localizeAdminError } from "../../i18n/admin-errors";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { ApiClientError } from "../../lib/api-client";
import { useAuth } from "../../lib/auth-context";
import { hasPermission } from "../../lib/rbac";
import type { RequestType } from "../../lib/types";
import { AdminDialog } from "../admin-dialog";
import { Button, ErrorState, LoadingState, PageHeading } from "../ui";
import { requestTypeLabel } from "./forms-manager-helpers";
import { RequestTypeEditor } from "./request-type-editor";
import { activationLock, requestTypeConflict, requestTypePayload } from "./request-type-state";
import { RequestTypeTable } from "./request-type-table";

type Dialog = { kind: "editor"; item: RequestType | null } | { kind: "status"; item: RequestType };
type Feedback = "created" | "updated" | "activated" | "deactivated";
type Changes = Pick<RequestType, "key" | "labelAr" | "labelEn" | "ordering">;

export function RequestTypesManager() {
  const { staff } = useAuth();
  const { t } = useAdminI18n();
  if (!hasPermission(staff, "forms.read"))
    return <ErrorState message={t("common.errors.forbidden")} />;
  const canWrite = hasPermission(staff, "forms.types.write");
  return <RequestTypes key={`${staff?.id}/${canWrite}`} canWrite={canWrite} />;
}

function RequestTypes({ canWrite }: Readonly<{ canWrite: boolean }>) {
  const { api } = useAuth();
  const i18n = useAdminI18n();
  const { locale, t } = i18n;
  const [items, setItems] = useState<RequestType[] | null>(null);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [loadError, setLoadError] = useState<unknown>();
  const [saveError, setSaveError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [stale, setStale] = useState(false);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let ignore = false;
    void api.requestTypes().then(
      (rows) => {
        if (!ignore) setItems(rows);
      },
      (cause: unknown) => {
        if (!ignore) setLoadError(cause);
      }
    );
    return () => {
      ignore = true;
    };
  }, [api, revision]);

  function reload() {
    setLoadError(undefined);
    setItems(null);
    setRevision((value) => value + 1);
  }

  function open(next: Dialog) {
    setFeedback(null);
    setSaveError(null);
    setDialog(next);
  }

  function close() {
    setDialog(null);
    if (stale) {
      setStale(false);
      reload();
    }
  }

  async function save(changes: Changes) {
    if (busy || stale || !canWrite || !dialog || !items) return;
    if (dialog.kind === "status" && activationLock(dialog.item, items)) return;
    setBusy(true);
    setSaveError(null);
    const { item } = dialog;
    try {
      const saved = item
        ? await api.updateRequestType(item.id, {
            ...changes,
            key: item.key,
            updatedAt: item.updatedAt,
            ...(dialog.kind === "status" ? { isActive: !item.isActive } : {})
          })
        : await api.createRequestType(changes);
      setItems(item ? items.map((row) => (row.id === item.id ? saved : row)) : [...items, saved]);
      setFeedback(
        dialog.kind === "status"
          ? saved.isActive
            ? "activated"
            : "deactivated"
          : item
            ? "updated"
            : "created"
      );
      setDialog(null);
    } catch (cause) {
      const conflict =
        cause instanceof ApiClientError && cause.status === 409
          ? requestTypeConflict(cause.body)
          : null;
      setSaveError(
        conflict
          ? t(conflict)
          : localizeAdminError(
              cause,
              i18n,
              item ? "forms.requestTypes.errors.update" : "forms.errors.saveRequestType"
            )
      );
      if (
        conflict === "forms.requestTypes.errors.stale" ||
        (cause instanceof ApiClientError && cause.status === 404)
      ) {
        setStale(true);
      }
    } finally {
      setBusy(false);
    }
  }

  const target = dialog?.kind === "status" ? dialog.item : null;
  return (
    <div className="pages-manager">
      <PageHeading
        description={t("forms.requestTypes.description")}
        title={t("forms.requestTypes.title")}
        actions={
          canWrite ? (
            <Button
              id="request-type-add"
              disabled={!items || Boolean(loadError)}
              type="button"
              onClick={() => open({ kind: "editor", item: null })}
            >
              <Plus aria-hidden size={18} />
              {t("forms.requestTypes.actions.create")}
            </Button>
          ) : undefined
        }
      />
      {feedback ? (
        <div className="notice success" role="status">
          {t(`forms.requestTypes.feedback.${feedback}`)}
        </div>
      ) : null}
      {loadError ? (
        <div className="stack" role="alert">
          <ErrorState
            message={localizeAdminError(loadError, i18n, "forms.errors.loadRequestTypes")}
          />
          <div>
            <Button onClick={reload} type="button" variant="secondary">
              {t("common.actions.retry")}
            </Button>
          </div>
        </div>
      ) : items ? (
        <RequestTypeTable
          items={items}
          onEdit={canWrite ? (item) => open({ kind: "editor", item }) : undefined}
          onToggle={canWrite ? (item) => open({ kind: "status", item }) : undefined}
        />
      ) : (
        <LoadingState label={t("forms.requestTypes.loading")} />
      )}
      {canWrite && items && dialog?.kind === "editor" ? (
        <RequestTypeEditor
          item={dialog.item}
          items={items}
          error={saveError}
          busy={busy}
          stale={stale}
          onClose={close}
          onSave={(form) => void save(requestTypePayload(form))}
        />
      ) : null}
      {canWrite && target ? (
        <AdminDialog
          open
          title={t(
            target.isActive
              ? "forms.requestTypes.actions.deactivateNamed"
              : "forms.requestTypes.actions.activateNamed",
            {
              name: requestTypeLabel(target, locale)
            }
          )}
          onClose={close}
          isBusy={busy}
          footer={
            <div className="actions">
              <Button
                disabled={busy}
                data-dialog-autofocus
                type="button"
                variant="secondary"
                onClick={close}
              >
                {t("common.actions.cancel")}
              </Button>
              <Button
                data-action="confirm-status"
                type="button"
                variant={target.isActive ? "danger" : "primary"}
                disabled={busy || stale}
                onClick={() =>
                  void save({
                    key: target.key,
                    labelAr: target.labelAr,
                    labelEn: target.labelEn,
                    ordering: target.ordering
                  })
                }
              >
                {t(
                  busy
                    ? "forms.requestTypes.actions.saving"
                    : target.isActive
                      ? "forms.requestTypes.actions.deactivate"
                      : "forms.requestTypes.actions.activate"
                )}
              </Button>
            </div>
          }
        >
          <p>
            {t(
              target.isActive
                ? "forms.requestTypes.confirm.deactivate"
                : "forms.requestTypes.confirm.activate"
            )}
          </p>
          {saveError ? (
            <div role="alert">
              <ErrorState message={saveError} />
            </div>
          ) : null}
        </AdminDialog>
      ) : null}
    </div>
  );
}
