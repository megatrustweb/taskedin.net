"use client";

import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  X
} from "lucide-react";
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
  type RowSelectionState
} from "@tanstack/react-table";
import {
  useEffect,
  forwardRef,
  useMemo,
  useRef,
  type ButtonHTMLAttributes,
  type ChangeEvent,
  type ReactNode
} from "react";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import type { PaginationMeta } from "../../lib/types";
import { GlobalTooltip } from "../global-tooltip";

export const adminPageSizeOptions = [10, 20, 50, 100, 200] as const;
export type AdminTableSort = { columnId: string; direction: "ascending" | "descending" };
const centeredColumns = new Set(["actions", "status", "updated"]);

type PaginationItem = number | "ellipsis-start" | "ellipsis-end";

export function adminColumnAlignment(columnId: string): "center" | "start" {
  return centeredColumns.has(columnId) ? "center" : "start";
}

export function getPaginationItems(page: number, totalPages: number): PaginationItem[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }
  if (page <= 4) return [1, 2, 3, 4, 5, "ellipsis-end", totalPages];
  if (page >= totalPages - 3) {
    return [
      1,
      "ellipsis-start",
      totalPages - 4,
      totalPages - 3,
      totalPages - 2,
      totalPages - 1,
      totalPages
    ];
  }
  return [1, "ellipsis-start", page - 1, page, page + 1, "ellipsis-end", totalPages];
}

function SelectionCheckbox({
  checked,
  indeterminate,
  label,
  onChange
}: Readonly<{
  checked: boolean;
  indeterminate: boolean;
  label: string;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
}>) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate;
  }, [indeterminate]);
  return (
    <input
      aria-label={label}
      checked={checked}
      className="admin-table-checkbox"
      onChange={onChange}
      ref={ref}
      type="checkbox"
    />
  );
}

export function AdminDataTable<T>({
  caption,
  columns,
  data,
  emptyMessage,
  getRowId,
  isLoading = false,
  onSelectionChange,
  onRowClick,
  pagination,
  pageSizeOptions = adminPageSizeOptions,
  selectedIds = new Set<string>(),
  sort,
  onSort,
  onPageChange,
  onPageSizeChange
}: Readonly<{
  caption: string;
  columns: ColumnDef<T, unknown>[];
  data: T[];
  emptyMessage: string;
  getRowId: (row: T) => string;
  isLoading?: boolean;
  selectedIds?: ReadonlySet<string>;
  onSelectionChange?: (ids: Set<string>) => void;
  onRowClick?: (row: T) => void;
  pagination: PaginationMeta;
  pageSizeOptions?: readonly number[];
  sort?: AdminTableSort;
  onSort?: (columnId: string) => void;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
}>) {
  const { number, t } = useOptionalAdminI18n();
  const rowSelection = useMemo<RowSelectionState>(
    () => Object.fromEntries([...selectedIds].map((id) => [id, true])),
    [selectedIds]
  );
  const selectionColumn = useMemo<ColumnDef<T, unknown>>(
    () => ({
      id: "select",
      header: ({ table }) => (
        <SelectionCheckbox
          checked={table.getIsAllPageRowsSelected()}
          indeterminate={table.getIsSomePageRowsSelected()}
          label={t("common.table.selectAll")}
          onChange={table.getToggleAllPageRowsSelectedHandler()}
        />
      ),
      cell: ({ row }) => (
        <SelectionCheckbox
          checked={row.getIsSelected()}
          indeterminate={false}
          label={t("common.table.selectRow", { row: number(row.index + 1) })}
          onChange={row.getToggleSelectedHandler()}
        />
      )
    }),
    [number, t]
  );
  const tableColumns = useMemo(
    () => (onSelectionChange ? [selectionColumn, ...columns] : columns),
    [columns, onSelectionChange, selectionColumn]
  );
  const table = useReactTable({
    data,
    columns: tableColumns,
    getCoreRowModel: getCoreRowModel(),
    getRowId,
    enableRowSelection: Boolean(onSelectionChange),
    state: { rowSelection },
    onRowSelectionChange: (updater) => {
      if (!onSelectionChange) return;
      const next = typeof updater === "function" ? updater(rowSelection) : updater;
      onSelectionChange(new Set(Object.keys(next).filter((id) => next[id])));
    }
  });
  const visibleColumnCount = table.getVisibleLeafColumns().length;

  return (
    <div className={`admin-data-table-shell${isLoading ? " is-loading" : ""}`}>
      <div aria-busy={isLoading} className="admin-data-table-wrap">
        <table className="admin-data-table">
          <caption className="sr-only">{caption}</caption>
          <thead>
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header) => {
                  const column = header.column;
                  const sortable =
                    !header.isPlaceholder && column.columnDef.enableSorting === true && onSort;
                  const direction =
                    sortable && sort?.columnId === column.id ? sort.direction : undefined;
                  const SortIcon =
                    direction === "ascending"
                      ? ArrowUp
                      : direction === "descending"
                        ? ArrowDown
                        : ArrowUpDown;
                  const label = header.isPlaceholder
                    ? null
                    : column.id === "actions"
                      ? t("common.table.actions")
                      : flexRender(column.columnDef.header, header.getContext());
                  return (
                    <th
                      aria-sort={direction}
                      data-column={column.id}
                      data-align={adminColumnAlignment(column.id)}
                      key={header.id}
                      scope="col"
                    >
                      {sortable ? (
                        <button
                          aria-description={t("content.taxonomy.sortable")}
                          className="admin-table-sort"
                          onClick={() => onSort(column.id)}
                          type="button"
                        >
                          <span>{label}</span>
                          <SortIcon aria-hidden size={14} />
                        </button>
                      ) : (
                        label
                      )}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.length ? (
              table.getRowModel().rows.map((row) => (
                <tr
                  aria-selected={selectedIds.has(row.id) || undefined}
                  data-interactive={onRowClick ? "true" : undefined}
                  data-selected={row.getIsSelected() || selectedIds.has(row.id) || undefined}
                  key={row.id}
                  onClick={(event) => {
                    if (!onRowClick) return;
                    if (
                      event.target instanceof Element &&
                      event.target.closest("button, a, input, select, textarea, label")
                    ) {
                      return;
                    }
                    onRowClick(row.original);
                  }}
                  onKeyDown={(event) => {
                    if (!onRowClick || (event.key !== "Enter" && event.key !== " ")) return;
                    event.preventDefault();
                    onRowClick(row.original);
                  }}
                  tabIndex={onRowClick ? 0 : undefined}
                >
                  {row.getVisibleCells().map((cell) => (
                    <td
                      data-column={cell.column.id}
                      data-align={adminColumnAlignment(cell.column.id)}
                      key={cell.id}
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))
            ) : (
              <tr>
                <td className="admin-data-table-empty" colSpan={visibleColumnCount}>
                  {emptyMessage}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <AdminTablePagination
        onPageChange={onPageChange}
        onPageSizeChange={onPageSizeChange}
        pageSizeOptions={pageSizeOptions}
        pagination={pagination}
      />
    </div>
  );
}

export function AdminTablePagination({
  pagination,
  pageSizeOptions = adminPageSizeOptions,
  onPageChange,
  onPageSizeChange
}: Readonly<{
  pagination: PaginationMeta;
  pageSizeOptions?: readonly number[];
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
}>) {
  const { direction, number, t } = useOptionalAdminI18n();
  const firstItem =
    pagination.totalItems === 0 ? 0 : (pagination.page - 1) * pagination.pageSize + 1;
  const lastItem = Math.min(pagination.page * pagination.pageSize, pagination.totalItems);
  return (
    <div className="admin-table-pagination" data-pagination-direction={direction}>
      <p aria-live="polite" className="admin-table-range">
        {t("common.table.range", {
          first: number(firstItem),
          last: number(lastItem),
          total: number(pagination.totalItems)
        })}
      </p>
      <nav aria-label={t("common.table.pagination")} className="admin-table-page-nav">
        <TableIconButton
          disabled={!pagination.hasPreviousPage}
          icon={
            direction === "rtl" ? (
              <ChevronLast aria-hidden size={17} />
            ) : (
              <ChevronFirst aria-hidden size={17} />
            )
          }
          label={t("common.table.firstPage")}
          onClick={() => onPageChange(1)}
        />
        <TableIconButton
          disabled={!pagination.hasPreviousPage}
          icon={
            direction === "rtl" ? (
              <ChevronRight aria-hidden size={17} />
            ) : (
              <ChevronLeft aria-hidden size={17} />
            )
          }
          label={t("common.table.previousPage")}
          onClick={() => onPageChange(pagination.page - 1)}
        />
        <div className="admin-table-page-numbers">
          {getPaginationItems(pagination.page, pagination.totalPages).map((item) =>
            typeof item === "number" ? (
              <button
                aria-current={item === pagination.page ? "page" : undefined}
                aria-label={t("common.table.page", { page: number(item) })}
                className="admin-table-page-button"
                key={item}
                onClick={() => onPageChange(item)}
                type="button"
              >
                {number(item)}
              </button>
            ) : (
              <span aria-hidden className="admin-table-ellipsis" key={item}>
                ...
              </span>
            )
          )}
        </div>
        <TableIconButton
          disabled={!pagination.hasNextPage}
          icon={
            direction === "rtl" ? (
              <ChevronLeft aria-hidden size={17} />
            ) : (
              <ChevronRight aria-hidden size={17} />
            )
          }
          label={t("common.table.nextPage")}
          onClick={() => onPageChange(pagination.page + 1)}
        />
        <TableIconButton
          disabled={!pagination.hasNextPage}
          icon={
            direction === "rtl" ? (
              <ChevronFirst aria-hidden size={17} />
            ) : (
              <ChevronLast aria-hidden size={17} />
            )
          }
          label={t("common.table.lastPage")}
          onClick={() => onPageChange(pagination.totalPages)}
        />
      </nav>
      <label className="admin-table-page-size">
        <span>{t("common.table.rowsPerPage")}</span>
        <select
          aria-label={t("common.table.rowsPerPage")}
          onChange={(event) => onPageSizeChange(Number(event.target.value))}
          value={pagination.pageSize}
        >
          {pageSizeOptions.map((option) => (
            <option key={option} value={option}>
              {number(option)}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

export const TableIconButton = forwardRef<
  HTMLButtonElement,
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> & {
    icon: ReactNode;
    label: string;
    tone?: "neutral" | "danger";
  }
>(function TableIconButton({ icon, label, tone = "neutral", ...props }, ref) {
  return (
    <GlobalTooltip content={label}>
      <button
        {...props}
        aria-label={label}
        className={`table-icon-action${tone === "danger" ? " danger" : ""}`}
        ref={ref}
        title={undefined}
        type="button"
      >
        {icon}
      </button>
    </GlobalTooltip>
  );
});

export function TableIconLink({
  href,
  icon,
  label
}: Readonly<{ href: string; icon: ReactNode; label: string }>) {
  return (
    <GlobalTooltip content={label}>
      <Link aria-label={label} className="table-icon-action" href={href}>
        {icon}
      </Link>
    </GlobalTooltip>
  );
}

export function TableDateTime({
  createdAt,
  updatedAt
}: Readonly<{ createdAt: string; updatedAt: string }>) {
  const { date, t } = useOptionalAdminI18n();
  const created = new Date(createdAt);
  const updated = new Date(updatedAt);
  const fullDateOptions: Intl.DateTimeFormatOptions = {
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    month: "long",
    second: "2-digit",
    timeZone: "UTC",
    timeZoneName: "short",
    year: "numeric"
  };
  const createdText = t("common.table.created", { date: date(created, fullDateOptions) });
  const updatedText = t("common.table.updated", { date: date(updated, fullDateOptions) });
  return (
    <GlobalTooltip
      content={
        <>
          <span>{createdText}</span>
          <span>{updatedText}</span>
        </>
      }
    >
      <span
        aria-label={`${createdText}. ${updatedText}`}
        className="table-date"
        role="group"
        tabIndex={0}
      >
        <time dateTime={updatedAt}>
          {date(updated, {
            day: "2-digit",
            month: "short",
            timeZone: "UTC",
            year: "numeric"
          })}
        </time>
      </span>
    </GlobalTooltip>
  );
}

export function BulkActionBar({
  count,
  children,
  onClear
}: Readonly<{ count: number; children: ReactNode; onClear: () => void }>) {
  const { plural, t } = useOptionalAdminI18n();
  if (count === 0) return null;
  return (
    <div
      aria-label={t("common.table.bulkActions")}
      className="admin-bulk-action-bar"
      role="toolbar"
    >
      <strong>{plural("common.selection.count", count)}</strong>
      <div className="admin-bulk-actions">{children}</div>
      <TableIconButton
        icon={<X aria-hidden size={18} />}
        label={t("common.actions.clearSelection")}
        onClick={onClear}
      />
    </div>
  );
}
