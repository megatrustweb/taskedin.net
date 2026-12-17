import type { ColumnDef } from "@tanstack/react-table";
import {
  odooErrorCodes,
  type OdooLogPage,
  type OdooLogView
} from "@taskedin/shared-types-validation";
import { AdminDataTable } from "../../components/data-table/admin-data-table";
import { BidiIsolate } from "../../components/bidi-isolate";
import { Badge, Button } from "../../components/ui";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { formatAdminDomainLabel } from "../../i18n/domain-labels";
import styles from "./odoo.module.css";

export function eligibleForRetry(log: OdooLogView) {
  return (
    log.status === "FAILED" &&
    log.simulation &&
    log.canRetry &&
    !log.needsReview &&
    !log.externalRecordId
  );
}

export function OdooLogsTable({
  result,
  failedOnly,
  onRetry,
  retryingId,
  onPageChange,
  onPageSizeChange
}: Readonly<{
  result: OdooLogPage;
  failedOnly: boolean;
  onRetry?: (log: OdooLogView) => void;
  retryingId: string | null;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
}>) {
  const i18n = useOptionalAdminI18n();
  const { t, date } = i18n;
  const { page, pageSize, total, totalPages } = result;
  const time = (value: string) => (
    <time dateTime={value}>{date(value, { dateStyle: "medium", timeStyle: "short" })}</time>
  );
  const columns: ColumnDef<OdooLogView>[] = [
    {
      id: "id",
      header: t("odoo.logs.table.id"),
      cell: ({ row: { original: log } }) => (
        <div className={styles.cell}>
          <strong>{t(log.simulation ? "odoo.logs.simulation" : "odoo.logs.outside")}</strong>
          <BidiIsolate kind="technical">{log.id}</BidiIsolate>
          <small className="muted">
            {t(log.targetObject === "CRM_LEAD" ? "odoo.mapping.type" : "odoo.logs.ticket")}
          </small>
        </div>
      )
    },
    {
      id: "status",
      header: t("odoo.logs.table.status"),
      cell: ({ row: { original: log } }) => (
        <Badge
          tone={log.status === "SUCCESS" ? "green" : log.status === "FAILED" ? "orange" : "neutral"}
        >
          {formatAdminDomainLabel(`odooSyncStatus.${log.status}`, i18n)}
        </Badge>
      )
    },
    {
      id: "attempts",
      header: t("odoo.logs.table.attempts"),
      cell: ({ row }) => i18n.number(row.original.attemptCount)
    },
    {
      id: "result",
      header: t("odoo.logs.table.error"),
      cell: ({ row: { original: log } }) => {
        const code = odooErrorCodes.find((item) => item === log.lastError);
        return (
          <div className={styles.cell}>
            {log.needsReview && <strong>{t("odoo.logs.review")}</strong>}
            {log.lastError && (
              <span>{t(code ? `odoo.logs.error.${code}` : "odoo.logs.table.failed")}</span>
            )}
            {log.externalRecordId && (
              <span>
                {t("odoo.logs.table.record")}{" "}
                <BidiIsolate kind="technical">{log.externalRecordId}</BidiIsolate>
              </span>
            )}
            {log.retryAt && (
              <span>
                {t("odoo.logs.table.next")} {time(log.retryAt)}
              </span>
            )}
            {!log.needsReview && !log.lastError && !log.retryAt && !log.externalRecordId && "—"}
          </div>
        );
      }
    },
    {
      id: "updated",
      header: t("odoo.logs.table.updated"),
      cell: ({ row }) => time(row.original.updatedAt)
    }
  ];
  if (onRetry && result.items.some(eligibleForRetry))
    columns.push({
      id: "actions",
      cell: ({ row: { original: log } }) =>
        eligibleForRetry(log) ? (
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
