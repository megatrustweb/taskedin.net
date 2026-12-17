"use client";

import type { AdminStaff } from "@taskedin/shared-types-validation";
import type { ColumnDef } from "@tanstack/react-table";
import { useMemo } from "react";

import { BidiIsolate } from "../../../components/bidi-isolate";
import {
  type AdminTableSort,
  AdminDataTable
} from "../../../components/data-table/admin-data-table";
import { Badge } from "../../../components/ui";
import { useOptionalAdminI18n } from "../../../i18n/admin-i18n-provider";
import { formatAdminDomainLabel } from "../../../i18n/domain-labels";
import type { PaginationMeta } from "../../../lib/types";
import type { StaffLifecycleAction } from "../api";
import { staffPageSizes } from "../query";
import { StaffActions } from "./staff-actions";
import styles from "./staff.module.css";

function statusTone(status: AdminStaff["status"]): "green" | "orange" | "neutral" {
  if (status === "ACTIVE") return "green";
  if (status === "DISABLED") return "orange";
  return "neutral";
}

export function StaffTable({
  canWrite,
  canManage,
  onDelete,
  onPassword,
  sort,
  onSort,
  currentStaffId,
  isLoading,
  onEdit,
  onLifecycle,
  onPageChange,
  onPageSizeChange,
  pagination,
  staff
}: Readonly<{
  canWrite: boolean;
  canManage?: (item: AdminStaff) => boolean;
  onDelete?: (staff: AdminStaff) => void;
  onPassword?: (staff: AdminStaff) => void;
  sort?: AdminTableSort;
  onSort?: (id: string) => void;
  currentStaffId: string;
  isLoading: boolean;
  onEdit: (staff: AdminStaff) => void;
  onLifecycle: (staff: AdminStaff, action: StaffLifecycleAction) => void;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  pagination: PaginationMeta;
  staff: AdminStaff[];
}>) {
  const i18n = useOptionalAdminI18n();
  const { date, locale, t } = i18n;
  const columns = useMemo<ColumnDef<AdminStaff, unknown>[]>(
    () => [
      {
        id: "displayName",
        enableSorting: true,
        header: t("administration.staff.name"),
        cell: ({ row }) => (
          <div className={styles.identity}>
            <strong>
              <BidiIsolate kind="authored">{row.original.displayName}</BidiIsolate>
            </strong>
          </div>
        )
      },
      {
        id: "email",
        header: t("administration.staff.email"),
        enableSorting: true,
        cell: ({ row }) => (
          <a href={`mailto:${row.original.email}`}>
            <BidiIsolate kind="technical">{row.original.email}</BidiIsolate>
          </a>
        )
      },
      {
        id: "role",
        header: t("administration.staff.role"),
        cell: ({ row }) => (
          <div className={styles.role}>
            <strong>{locale === "ar" ? row.original.role.nameAr : row.original.role.nameEn}</strong>
            <span>
              {row.original.role.isSystem
                ? t("administration.staff.role.system")
                : t("administration.staff.role.custom")}
            </span>
          </div>
        )
      },
      {
        id: "status",
        enableSorting: true,
        header: t("administration.staff.status"),
        cell: ({ row }) => (
          <Badge tone={statusTone(row.original.status)}>
            {row.original.setupPending
              ? t("administration.staff.pendingSetup")
              : formatAdminDomainLabel(`status.${row.original.status}`, i18n)}
          </Badge>
        )
      },
      {
        id: "lastLoginAt",
        enableSorting: true,
        header: t("administration.staff.lastLogin"),
        cell: ({ row }) =>
          row.original.lastLoginAt ? (
            <time dateTime={row.original.lastLoginAt}>{date(row.original.lastLoginAt)}</time>
          ) : (
            <span className={styles.muted}>{t("administration.staff.never")}</span>
          )
      },
      {
        id: "createdAt",
        enableSorting: true,
        header: t("administration.staff.filters.sortCreated"),
        cell: ({ row }) => (
          <time dateTime={row.original.createdAt}>{date(row.original.createdAt)}</time>
        )
      },
      {
        id: "updatedAt",
        enableSorting: true,
        header: t("administration.staff.updated"),
        cell: ({ row }) => (
          <time dateTime={row.original.updatedAt}>{date(row.original.updatedAt)}</time>
        )
      },
      {
        id: "actions",
        header: t("administration.staff.actions.label"),
        cell: ({ row }) => (
          <StaffActions
            canWrite={canWrite && (canManage?.(row.original) ?? true)}
            staffId={row.original.id}
            onDelete={onDelete ? () => onDelete(row.original) : undefined}
            onPassword={onPassword ? () => onPassword(row.original) : undefined}
            isSelf={row.original.id === currentStaffId}
            onEdit={() => onEdit(row.original)}
            onLifecycle={(action) => onLifecycle(row.original, action)}
            setupPending={row.original.setupPending}
            status={row.original.status}
          />
        )
      }
    ],
    [
      canWrite,
      canManage,
      onDelete,
      onPassword,
      currentStaffId,
      date,
      i18n,
      locale,
      onEdit,
      onLifecycle,
      t
    ]
  );

  return (
    <AdminDataTable
      caption={t("administration.staff.table.caption")}
      columns={columns}
      data={staff}
      sort={sort}
      onSort={onSort}
      emptyMessage={t("administration.staff.table.empty")}
      getRowId={(item) => item.id}
      isLoading={isLoading}
      onPageChange={onPageChange}
      onPageSizeChange={onPageSizeChange}
      pageSizeOptions={staffPageSizes}
      pagination={pagination}
    />
  );
}
