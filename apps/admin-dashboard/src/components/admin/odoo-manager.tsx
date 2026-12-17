"use client";

import { useCallback, useState } from "react";
import { odooLogStatusSchema, type OdooLogView } from "@taskedin/shared-types-validation";
import type { LogStatus } from "../../features/odoo/api";
import { eligibleForRetry, OdooLogsTable } from "../../features/odoo/odoo-logs-table";
import { useOdooRead } from "../../features/odoo/use-odoo-read";
import styles from "../../features/odoo/odoo.module.css";
import { localizeAdminError } from "../../i18n/admin-errors";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { formatAdminDomainLabel } from "../../i18n/domain-labels";
import { ApiClientError } from "../../lib/api-client";
import { useAuth } from "../../lib/auth-context";
import { hasPermission } from "../../lib/rbac";
import { Button, ErrorState, Field, FilterSelectInput, LoadingState, PageHeading } from "../ui";

export { OdooDashboard } from "./odoo-dashboard";

export function OdooLogsManager({ failedOnly = false }: Readonly<{ failedOnly?: boolean }>) {
  const { api, staff } = useAuth();
  const i18n = useAdminI18n();
  const { t } = i18n;
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [status, setStatus] = useState<LogStatus>();
  const [failure, setFailure] = useState<unknown>();
  const [queued, setQueued] = useState<boolean>();
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const load = useCallback(
    () => api.odoo.logs(page, pageSize, failedOnly ? "FAILED" : status),
    [api, page, pageSize, failedOnly, status]
  );
  const { data, error, canRead, reload } = useOdooRead(load);
  const canRetry = hasPermission(staff, "odoo.retry");

  async function retry(log: OdooLogView) {
    if (
      !canRetry ||
      retryingId ||
      !eligibleForRetry(log) ||
      !window.confirm(t("odoo.logs.confirmRetry"))
    )
      return;
    setFailure(undefined);
    setQueued(undefined);
    setRetryingId(log.id);
    try {
      const receipt = await api.odoo.retry(log);
      setQueued(receipt.queued);
      if (page > 1 && data?.items.length === 1 && (failedOnly || status === "FAILED"))
        setPage(page - 1);
      else reload();
    } catch (cause) {
      setFailure(cause);
      reload();
    } finally {
      setRetryingId(null);
    }
  }

  function clearFeedback() {
    setFailure(undefined);
    setQueued(undefined);
  }

  if (!canRead) return <ErrorState message={t("common.errors.forbidden")} />;
  return (
    <div className={styles.page}>
      <PageHeading
        description={t("odoo.logs.description")}
        title={t(failedOnly ? "odoo.logs.failedTitle" : "odoo.logs.title")}
        actions={
          <Button
            type="button"
            variant="secondary"
            disabled={Boolean(retryingId) || (!data && !error)}
            onClick={() => {
              clearFeedback();
              reload();
            }}
          >
            {t("odoo.refresh")}
          </Button>
        }
      />
      <div className="row between">
        {!failedOnly && (
          <Field label={t("odoo.logs.table.status")}>
            <FilterSelectInput
              value={status ?? ""}
              disabled={Boolean(retryingId)}
              onChange={(e) => {
                clearFeedback();
                setStatus(odooLogStatusSchema.options.find((item) => item === e.target.value));
                setPage(1);
              }}
            >
              <option value="">{t("odoo.logs.all")}</option>
              {odooLogStatusSchema.options.map((value) => (
                <option key={value} value={value}>
                  {formatAdminDomainLabel(`odooSyncStatus.${value}`, i18n)}
                </option>
              ))}
            </FilterSelectInput>
          </Field>
        )}
        {data && <strong>{i18n.plural("odoo.logs.count", data.total)}</strong>}
      </div>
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
          onRetry={canRetry ? retry : undefined}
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
    </div>
  );
}
