"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { CircleCheck, CirclePause, LockKeyhole, Pencil } from "lucide-react";
import { useState } from "react";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { formatAdminDomainLabel } from "../../i18n/domain-labels";
import type { RequestType } from "../../lib/types";
import { AdminFilterBar, AdminFilterSearch } from "../admin-filter-bar";
import { BidiIsolate } from "../bidi-isolate";
import {
  AdminDataTable,
  TableIconButton,
  type AdminTableSort
} from "../data-table/admin-data-table";
import { BilingualTableTitle } from "../pages/bilingual-table-cells";
import { Badge, Field, FilterSelectInput } from "../ui";
import { requestTypeLabel } from "./forms-manager-helpers";
import { activationLock, initialFilters, requestTypeRows } from "./request-type-state";
import styles from "./request-type-table.module.css";

export function RequestTypeTable({
  items,
  onEdit,
  onToggle
}: Readonly<{
  items: RequestType[];
  onEdit?: (item: RequestType) => void;
  onToggle?: (item: RequestType) => void;
}>) {
  const i18n = useAdminI18n();
  const { locale, number, t } = i18n;
  const [filters, setFilters] = useState(initialFilters);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sort, setSort] = useState<AdminTableSort>({
    columnId: "ordering",
    direction: "ascending"
  });
  const hasFilters = Boolean(filters.query.trim() || filters.status);
  const rows = requestTypeRows(items, filters, sort, locale);
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const visiblePage = Math.min(page, pageCount);
  const offset = (visiblePage - 1) * pageSize;
  const active = formatAdminDomainLabel("status.ACTIVE", i18n);
  const inactive = formatAdminDomainLabel("status.INACTIVE", i18n);

  function filter(patch: Partial<typeof initialFilters>) {
    setPage(1);
    setFilters((current) => ({ ...current, ...patch }));
  }

  function changeSort(columnId: string) {
    setPage(1);
    setSort((current) => ({
      columnId,
      direction:
        current.columnId === columnId && current.direction === "ascending"
          ? "descending"
          : "ascending"
    }));
  }

  const columns: ColumnDef<RequestType>[] = [
    {
      id: "name",
      header: t("forms.requestTypes.table.label"),
      enableSorting: true,
      cell: ({ row }) => (
        <BilingualTableTitle ar={row.original.labelAr} en={row.original.labelEn} locale={locale} />
      )
    },
    {
      id: "key",
      header: t("forms.requestTypes.table.key"),
      enableSorting: true,
      cell: ({ row }) => (
        <code>
          <BidiIsolate kind="technical">{row.original.key}</BidiIsolate>
        </code>
      )
    },
    {
      id: "ordering",
      header: t("forms.requestTypes.table.ordering"),
      enableSorting: true,
      cell: ({ row }) => number(row.original.ordering)
    },
    {
      id: "status",
      header: t("forms.requestTypes.table.state"),
      enableSorting: true,
      cell: ({ row }) => (
        <Badge tone={row.original.isActive ? "green" : "neutral"}>
          {row.original.isActive ? active : inactive}
        </Badge>
      )
    }
  ];
  if (onEdit && onToggle) {
    columns.push({
      id: "actions",
      cell: ({ row }) => {
        const item = row.original;
        const name = requestTypeLabel(item, locale);
        const lock = activationLock(item, items);
        const Icon = lock ? LockKeyhole : item.isActive ? CirclePause : CircleCheck;
        return (
          <div className="admin-table-row-actions">
            <TableIconButton
              data-action="edit"
              icon={<Pencil aria-hidden size={17} />}
              label={t("forms.requestTypes.actions.editNamed", { name })}
              onClick={() => onEdit(item)}
            />
            <TableIconButton
              aria-disabled={lock ? true : undefined}
              data-action={lock ? "locked" : item.isActive ? "deactivate" : "activate"}
              icon={<Icon aria-hidden size={17} />}
              label={
                lock
                  ? t(lock)
                  : t(
                      item.isActive
                        ? "forms.requestTypes.actions.deactivateNamed"
                        : "forms.requestTypes.actions.activateNamed",
                      { name }
                    )
              }
              onClick={lock ? undefined : () => onToggle(item)}
            />
          </div>
        );
      }
    });
  }

  return (
    <>
      <AdminFilterBar
        hasActiveFilters={hasFilters}
        onClear={() => filter(initialFilters)}
        onSubmit={(event) => event.preventDefault()}
      >
        <AdminFilterSearch
          onChange={(query) => filter({ query })}
          onClear={() => filter({ query: "" })}
          placeholder={t("forms.requestTypes.search")}
          value={filters.query}
        />
        <Field className="filter-select-field" label={t("forms.requestTypes.table.state")}>
          <FilterSelectInput
            value={filters.status}
            onChange={(event) => filter({ status: event.target.value })}
          >
            <option value="">{t("forms.requests.filters.all")}</option>
            <option value="active">{active}</option>
            <option value="inactive">{inactive}</option>
          </FilterSelectInput>
        </Field>
      </AdminFilterBar>
      <section className={`panel pages-table-panel ${styles.table}`}>
        <AdminDataTable
          caption={t("forms.requestTypes.title")}
          columns={columns}
          data={rows.slice(offset, offset + pageSize)}
          emptyMessage={t(
            hasFilters ? "content.collection.noResults" : "forms.requestTypes.empty.title"
          )}
          getRowId={(item) => item.id}
          onPageChange={setPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setPage(1);
          }}
          onSort={changeSort}
          sort={sort}
          pagination={{
            page: visiblePage,
            pageSize,
            totalItems: rows.length,
            totalPages: pageCount,
            hasPreviousPage: visiblePage > 1,
            hasNextPage: visiblePage < pageCount
          }}
        />
      </section>
    </>
  );
}
