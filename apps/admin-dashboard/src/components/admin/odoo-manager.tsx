"use client";

import { RefreshCcw, Settings } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useCallback, useState } from "react";
import { odooLogStatusSchema, type OdooLogView } from "@taskedin/shared-types-validation";
import type { LogStatus } from "../../features/odoo/api";
import {
  eligibleForRetry,
  eligibleForVerification,
  OdooLogsTable
} from "../../features/odoo/odoo-logs-table";
import { LogOutcome } from "../../features/odoo/log-outcome";
import { useOdooError } from "../../features/odoo/use-odoo-error";
import { Confirm } from "../../features/system/access/shared";
import { OdooSummary } from "../../features/odoo/odoo-settings-fields";
import { OdooStatusFilters } from "../../features/odoo/odoo-status-filters";
import { useOdooRead } from "../../features/odoo/use-odoo-read";
import styles from "../../features/odoo/odoo.module.css";
import { localizeAdminError } from "../../i18n/admin-errors";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { ApiClientError } from "../../lib/api-client";
import { useAuth } from "../../lib/auth-context";
import { hasPermission } from "../../lib/rbac";
import { AdminDialog } from "../admin-dialog";
import { BidiIsolate } from "../bidi-isolate";
import { Button, ErrorState, LinkButton, LoadingState, PageHeading } from "../ui";

export function OdooLogsManager() {
  const { staff } = useAuth();
  const { t } = useAdminI18n();
  if (!hasPermission(staff, "odoo.read"))
    return <ErrorState message={t("common.errors.forbidden")} />;
  const canRetry = hasPermission(staff, "odoo.retry");
  const canVerify = hasPermission(staff, "odoo.connection.test");
  return (
    <LogWorkspace
      key={`${staff?.id}-${canRetry}-${canVerify}`}
      canRetry={canRetry}
      canVerify={canVerify}
    />
  );
}

function LogWorkspace({
  canRetry,
  canVerify
}: Readonly<{ canRetry: boolean; canVerify: boolean }>) {
  const { api } = useAuth();
  const i18n = useAdminI18n();
  const { t } = i18n;
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const query = useSearchParams();
  const status = odooLogStatusSchema.options.find((item) => item === query.get("status"));
  const failedOnly = status === "FAILED";
  const [failure, setFailure] = useState<unknown>();
  const [queued, setQueued] = useState<boolean>();
  const [selected, setSelected] = useState<OdooLogView>();
  const [confirming, setConfirming] = useState<OdooLogView>();
  const [outcome, setOutcome] = useState<OdooLogView>();
  const resolveError = useOdooError();
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const load = useCallback(
    () => api.odoo.logs(page, pageSize, status),
    [api, page, pageSize, status]
  );
  const { data, error, reload } = useOdooRead(load);
  const settings = useOdooRead(api.odoo.settings);

  async function retry(log: OdooLogView) {
    if (!canRetry || retryingId || !eligibleForRetry(log) || !data?.items.includes(log)) return;
    clearFeedback();
    setRetryingId(log.id);
    try {
      const receipt = await api.odoo.retry(log);
      setQueued(receipt.queued);
      if (page > 1 && data.items.length === 1 && failedOnly) setPage(page - 1);
      else reload();
    } catch (cause) {
      setFailure(cause);
      reload();
    } finally {
      setSelected(undefined);
      setRetryingId(null);
    }
  }

  function clearFeedback() {
    setOutcome(undefined);
    setFailure(undefined);
    setQueued(undefined);
  }

  function filter(next?: LogStatus) {
    if (retryingId || next === status) return;
    clearFeedback();
    setPage(1);
    window.history.replaceState(null, "", next ? `/forms/odoo?status=${next}` : "/forms/odoo");
  }

  return (
    <div className={styles.page}>
      <PageHeading
        description={t("odoo.logs.description")}
        title={t(failedOnly ? "odoo.logs.failedTitle" : "odoo.logs.title")}
        actions={
          <>
            <Button
              type="button"
              variant="secondary"
              disabled={Boolean(retryingId) || (!data && !error)}
              onClick={() => {
                clearFeedback();
                settings.reload();
                reload();
              }}
            >
              <RefreshCcw size={17} aria-hidden />
              {t("odoo.refresh")}
            </Button>
            <LinkButton href="/forms/odoo/settings">
              <Settings size={17} aria-hidden />
              {t("odoo.settings.title")}
            </LinkButton>
          </>
        }
      />
      {settings.error ? (
        <div role="alert">
          <ErrorState message={localizeAdminError(settings.error, i18n, "odoo.errors.settings")} />
        </div>
      ) : settings.data ? (
        <OdooSummary saved={settings.data} />
      ) : (
        <LoadingState label={t("odoo.dashboard.loading")} />
      )}
      <OdooStatusFilters
        counts={data?.counts}
        status={status}
        disabled={Boolean(retryingId)}
        onChange={filter}
      />
      {failure ? (
        <div role="alert">
          <ErrorState
            message={
              failure instanceof ApiClientError && failure.status === 409
                ? t("odoo.errors.unavailable")
                : localizeAdminError(failure, i18n, "odoo.errors.retry")
            }
          />
        </div>
      ) : null}
      {outcome && <LogOutcome log={outcome} />}
      {queued !== undefined && (
        <div className={queued ? "notice success" : "notice"} role="status">
          {t(queued ? "odoo.logs.feedback.queued" : "odoo.logs.feedback.pending")}
        </div>
      )}
      {error ? (
        <div role="alert">
          <ErrorState message={localizeAdminError(error, i18n, "odoo.errors.loadLogs")} />
        </div>
      ) : data ? (
        <OdooLogsTable
          result={data}
          failedOnly={failedOnly}
          retryingId={retryingId}
          onRetry={canRetry ? setSelected : undefined}
          onVerify={canVerify ? setConfirming : undefined}
          onPageChange={(next) => {
            if (!retryingId) {
              clearFeedback();
              setPage(next);
            }
          }}
          onPageSizeChange={(size) => {
            if (!retryingId) {
              clearFeedback();
              setPageSize(size);
              setPage(1);
            }
          }}
        />
      ) : (
        <div role="status">
          <LoadingState label={t("odoo.logs.loading")} />
        </div>
      )}
      {canVerify &&
        confirming &&
        data?.items.includes(confirming) &&
        eligibleForVerification(confirming) && (
          <Confirm
            title={t("odoo.logs.actions.verify")}
            description={t("odoo.logs.confirmVerify")}
            resolveError={resolveError}
            close={() => setConfirming(undefined)}
            submit={async (proof) => {
              const result = await api.odoo.verify(confirming, proof);
              clearFeedback();
              setOutcome(result);
              if (page > 1 && data.items.length === 1 && status && result.status !== status)
                setPage(page - 1);
              else reload();
            }}
          >
            <span>
              {t("odoo.logs.table.id")} <BidiIsolate kind="technical">{confirming.id}</BidiIsolate>
            </span>
          </Confirm>
        )}
      {selected && (
        <AdminDialog
          open
          title={t("odoo.logs.actions.retry")}
          description={t(selected.live ? "odoo.logs.confirmLiveRetry" : "odoo.logs.confirmRetry")}
          onClose={() => setSelected(undefined)}
          isBusy={Boolean(retryingId)}
          footer={
            <>
              <Button
                type="button"
                variant="secondary"
                data-dialog-autofocus
                disabled={Boolean(retryingId)}
                onClick={() => setSelected(undefined)}
              >
                {t("common.actions.cancel")}
              </Button>
              <Button
                type="button"
                disabled={Boolean(retryingId)}
                onClick={() => void retry(selected)}
              >
                {t(retryingId ? "odoo.logs.actions.retrying" : "odoo.logs.actions.retry")}
              </Button>
            </>
          }
        >
          <strong>{t("odoo.logs.table.id")}</strong>{" "}
          <BidiIsolate kind="technical">{selected.id}</BidiIsolate>
        </AdminDialog>
      )}
    </div>
  );
}
