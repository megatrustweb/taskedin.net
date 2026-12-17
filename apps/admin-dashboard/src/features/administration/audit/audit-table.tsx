"use client";

import type { AdminAuditSummary } from "@taskedin/shared-types-validation";
import type { ColumnDef } from "@tanstack/react-table";
import { Eye } from "lucide-react";
import { useMemo } from "react";

import { BidiIsolate } from "../../../components/bidi-isolate";
import {
  type AdminTableSort,
  AdminDataTable,
  TableIconButton
} from "../../../components/data-table/admin-data-table";
import { useAdminI18n } from "../../../i18n/admin-i18n-provider";
import type { PaginationMeta } from "../../../lib/types";
import { auditActionLabel, auditEntityLabel, type AuditLabel } from "./audit-labels";
import { auditPageSizes } from "./query";
import styles from "./audit.module.css";

function LocalizedAuditLabel({ label }: Readonly<{ label: AuditLabel }>) {
  return label.known ? (
    <span>{label.text}</span>
  ) : (
    <BidiIsolate kind="technical">{label.text}</BidiIsolate>
  );
}

export function AuditTable({
  events,
  sort,
  onSort,
  isLoading,
  onOpen,
  onPageChange,
  onPageSizeChange,
  pagination
}: Readonly<{
  events: AdminAuditSummary[];
  sort?: AdminTableSort;
  onSort?: (column: string) => void;
  isLoading: boolean;
  onOpen: (event: AdminAuditSummary) => void;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  pagination: PaginationMeta;
}>) {
  const i18n = useAdminI18n();
  const { date, t } = i18n;
  const columns = useMemo<ColumnDef<AdminAuditSummary, unknown>[]>(
    () => [
      {
        id: "createdAt",
        enableSorting: true,
        header: t("administration.audit.time"),
        cell: ({ row }) => (
          <time dateTime={row.original.createdAt}>{date(row.original.createdAt)}</time>
        )
      },
      {
        id: "actor",
        enableSorting: true,
        header: t("administration.audit.actor"),
        cell: ({ row }) =>
          row.original.actor ? (
            <div className={styles.identity}>
              <strong>
                <BidiIsolate kind="authored">{row.original.actor.displayName}</BidiIsolate>
              </strong>
              {row.original.actor.displayName !== row.original.actor.id ? (
                <span>
                  <BidiIsolate kind="technical">{row.original.actor.id}</BidiIsolate>
                </span>
              ) : null}
            </div>
          ) : (
            <span className={styles.muted}>{t("administration.audit.system")}</span>
          )
      },
      {
        id: "action",
        enableSorting: true,
        header: t("administration.audit.action"),
        cell: ({ row }) => (
          <span className={styles.action}>
            <LocalizedAuditLabel label={auditActionLabel(row.original.action, i18n)} />
          </span>
        )
      },
      {
        id: "entityType",
        enableSorting: true,
        header: t("administration.audit.entity"),
        cell: ({ row }) => (
          <div className={styles.technical}>
            <strong>
              <LocalizedAuditLabel label={auditEntityLabel(row.original.entityType, i18n)} />
            </strong>
            <code>
              <BidiIsolate kind="technical">{row.original.entityId}</BidiIsolate>
            </code>
          </div>
        )
      },
      {
        id: "actions",
        header: t("common.table.actions"),
        cell: ({ row }) => (
          <TableIconButton
            icon={<Eye aria-hidden size={17} />}
            label={t("administration.audit.actions.view")}
            onClick={() => onOpen(row.original)}
          />
        )
      }
    ],
    [date, i18n, onOpen, t]
  );
  return (
    <AdminDataTable
      caption={t("administration.audit.table.caption")}
      columns={columns}
      data={events}
      sort={sort}
      onSort={onSort}
      emptyMessage={t("administration.audit.table.empty")}
      getRowId={(event) => event.id}
      isLoading={isLoading}
      onPageChange={onPageChange}
      onPageSizeChange={onPageSizeChange}
      onRowClick={onOpen}
      pageSizeOptions={auditPageSizes}
      pagination={pagination}
    />
  );
}
