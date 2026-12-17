"use client";

import type { AdminRole } from "@taskedin/shared-types-validation";
import type { ColumnDef } from "@tanstack/react-table";
import { useMemo } from "react";

import { BidiIsolate } from "../../../components/bidi-isolate";
import { AdminDataTable, TableDateTime } from "../../../components/data-table/admin-data-table";
import { TableRowActions } from "../../../components/data-table/table-row-actions";
import { Badge } from "../../../components/ui";
import { useAdminI18n } from "../../../i18n/admin-i18n-provider";
import type { PaginationMeta } from "../../../lib/types";
import { rolePageSizes } from "./query";
import styles from "./roles.module.css";

export function RoleTable({
  roles,
  canWrite,
  canManage,
  isLoading,
  pagination,
  onEdit,
  onDelete,
  onView,
  onPageChange,
  onPageSizeChange
}: Readonly<{
  roles: AdminRole[];
  canWrite: boolean;
  canManage?: (role: AdminRole) => boolean;
  isLoading: boolean;
  pagination: PaginationMeta;
  onEdit: (role: AdminRole) => void;
  onDelete: (role: AdminRole) => void;
  onView: (role: AdminRole) => void;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
}>) {
  const { locale, number, t } = useAdminI18n();
  const columns = useMemo<ColumnDef<AdminRole, unknown>[]>(
    () => [
      {
        id: "role",
        header: t("administration.roles.role"),
        cell: ({ row }) => (
          <div className={styles.identity}>
            <strong>{locale === "ar" ? row.original.nameAr : row.original.nameEn}</strong>
            <span>
              <BidiIsolate kind="technical">{row.original.key}</BidiIsolate>
            </span>
          </div>
        )
      },
      {
        id: "kind",
        header: t("administration.roles.filters.kind"),
        cell: ({ row }) => (
          <Badge tone={row.original.isSystem ? "neutral" : "green"}>
            {t(
              row.original.isSystem
                ? "administration.roles.kind.system"
                : "administration.roles.kind.custom"
            )}
          </Badge>
        )
      },
      {
        id: "permissions",
        header: t("administration.roles.permissions"),
        cell: ({ row }) => (
          <div className={styles.permissionSummary}>
            <strong>
              {t("administration.roles.permissionCount", {
                count: number(row.original.permissionKeys.length)
              })}
            </strong>
            <span>
              {t("administration.roles.assignmentCount", {
                count: number(row.original.assignedStaffCount)
              })}
            </span>
          </div>
        )
      },
      {
        id: "updated",
        header: t("administration.roles.updated"),
        cell: ({ row }) => (
          <TableDateTime createdAt={row.original.createdAt} updatedAt={row.original.updatedAt} />
        )
      },
      {
        id: "actions",
        header: t("common.table.actions"),
        cell: ({ row }) => (
          <TableRowActions
            edit={
              canWrite && (canManage?.(row.original) ?? true)
                ? {
                    label: t("administration.roles.actions.edit"),
                    onSelect: () => onEdit(row.original)
                  }
                : undefined
            }
            hideEmptyMenu
            items={[]}
            remove={
              !row.original.isSystem && canWrite && (canManage?.(row.original) ?? true)
                ? {
                    label: t("administration.roles.actions.delete"),
                    onSelect: () => onDelete(row.original)
                  }
                : undefined
            }
            view={{
              label: t("administration.roles.actions.view"),
              onSelect: () => onView(row.original)
            }}
          />
        )
      }
    ],
    [canWrite, canManage, locale, number, onDelete, onEdit, onView, t]
  );
  return (
    <AdminDataTable
      caption={t("administration.roles.table.caption")}
      columns={columns}
      data={roles}
      emptyMessage={t("administration.roles.table.empty")}
      getRowId={(role) => role.id}
      isLoading={isLoading}
      onPageChange={onPageChange}
      onPageSizeChange={onPageSizeChange}
      pageSizeOptions={rolePageSizes}
      pagination={pagination}
    />
  );
}
