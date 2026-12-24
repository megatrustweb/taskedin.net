import type { ColumnDef } from "@tanstack/react-table";
import { useMemo } from "react";
import { type OdooLogPage, type OdooLogView } from "@taskedin/shared-types-validation";
import { AdminDataTable } from "../../components/data-table/admin-data-table";
import { BidiIsolate } from "../../components/bidi-isolate";
import { Button } from "../../components/ui";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { LogResult, LogStatusBadge } from "./log-outcome";
import styles from "./odoo-logs-table.module.css";

export function eligibleForRetry(log: OdooLogView) {
  return (
    log.status === "FAILED" &&
    ((log.simulation === true && !log.live) || (log.live === true && log.simulation === false)) &&
    log.canRetry &&
    !log.needsReview &&
    !log.externalRecordId
  );
}

export function eligibleForVerification(log: OdooLogView) {
  return (
    log.live === true &&
    log.simulation === false &&
    log.canVerify === true &&
    (log.status === "SUCCESS" || log.needsReview)
  );
}

export function OdooLogsTable({
  result,
  failedOnly,
  onRetry,
  onVerify,
  retryingId,
  onPageChange,
  onPageSizeChange
}: Readonly<{
  result: OdooLogPage;
  failedOnly: boolean;
  onRetry?: (log: OdooLogView) => void;
  onVerify?: (log: OdooLogView) => void;
  retryingId: string | null;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
}>) {
  const i18n = useOptionalAdminI18n();
  const { t } = i18n;
  const { page, pageSize, total, totalPages } = result;
  // Keep the retry trigger mounted while the dialog traps and restores keyboard focus.
  const columns = useMemo(() => {
    const time = (value: string) => (
      <time dateTime={value}>{i18n.date(value, { dateStyle: "medium", timeStyle: "short" })}</time>
    );
    const definitions: ColumnDef<OdooLogView>[] = [
      {
        id: "id",
        header: t("odoo.logs.table.id"),
        cell: ({ row: { original: log } }) => (
          <div className={styles.cell}>
            <strong>
              {t(
                log.test && log.live
                  ? "odoo.logs.trial"
                  : log.live
                    ? "odoo.logs.live"
                    : log.simulation
                      ? "odoo.logs.simulation"
                      : "odoo.logs.outside"
              )}
            </strong>
            <BidiIsolate kind="technical">{log.id}</BidiIsolate>
            <small className="muted">
              {t(log.targetObject === "CRM_LEAD" ? "odoo.mapping.type" : "odoo.logs.ticket")}
            </small>
            {log.popupLeadSubmissionId && <small>{t("odoo.settings.route.popup_lead")}</small>}
          </div>
        )
      },
      {
        id: "status",
        header: t("odoo.logs.table.status"),
        cell: ({ row: { original: log } }) => <LogStatusBadge log={log} />
      },
      {
        id: "attempts",
        header: t("odoo.logs.table.attempts"),
        cell: ({ row }) => (
          <>
            <span aria-hidden className={styles.label}>
              {t("odoo.logs.table.attempts")}
            </span>
            {i18n.number(row.original.attemptCount)}
          </>
        )
      },
      {
        id: "result",
        header: t("odoo.logs.table.error"),
        cell: ({ row }) => <LogResult log={row.original} />
      },
      {
        id: "updated",
        header: t("odoo.logs.table.updated"),
        cell: ({ row }) => (
          <>
            <span aria-hidden className={styles.label}>
              {t("odoo.logs.table.updated")}
            </span>
            {time(row.original.updatedAt)}
          </>
        )
      }
    ];
    if (
      (onRetry && result.items.some(eligibleForRetry)) ||
      (onVerify && result.items.some(eligibleForVerification))
    )
      definitions.push({
        id: "actions",
        cell: ({ row: { original: log } }) =>
          onVerify && eligibleForVerification(log) ? (
            <Button
              type="button"
              variant="secondary"
              disabled={Boolean(retryingId)}
              aria-label={`${t("odoo.logs.actions.verify")} ${log.id}`}
              onClick={() => onVerify(log)}
            >
              {t("odoo.logs.actions.verify")}
            </Button>
          ) : onRetry && eligibleForRetry(log) ? (
            <Button
              type="button"
              variant="secondary"
              disabled={Boolean(retryingId)}
              aria-label={`${t("odoo.logs.actions.retry")} ${log.id}`}
              onClick={() => onRetry(log)}
            >
              {t(retryingId === log.id ? "odoo.logs.actions.retrying" : "odoo.logs.actions.retry")}
            </Button>
          ) : null
      });
    return definitions;
  }, [i18n, onRetry, onVerify, result.items, retryingId, t]);

  return (
    <div className={styles.table}>
      <AdminDataTable
        caption={t(failedOnly ? "odoo.logs.failedTitle" : "odoo.logs.title")}
        columns={columns}
        data={result.items}
        getRowId={(row) => row.id}
        emptyMessage={t(failedOnly ? "odoo.logs.empty.failedTitle" : "odoo.logs.empty.title")}
        pagination={{
          page,
          pageSize,
          totalItems: total,
          totalPages,
          hasNextPage: page < totalPages,
          hasPreviousPage: page > 1
        }}
        onPageChange={onPageChange}
        onPageSizeChange={onPageSizeChange}
        pageSizeOptions={[10, 20, 50, 100]}
      />
    </div>
  );
}
