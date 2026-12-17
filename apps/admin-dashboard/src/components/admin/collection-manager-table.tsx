"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { useState } from "react";

import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { formatAdminDomainLabel } from "../../i18n/domain-labels";
import { AdminFilterBar, AdminFilterSearch } from "../admin-filter-bar";
import { BidiIsolate } from "../bidi-isolate";
import { AdminDataTable } from "../data-table/admin-data-table";
import { Badge, Button, Field, FilterSelectInput } from "../ui";
import {
  collectionConfigCopy,
  collectionFieldDirection,
  collectionFieldLabel,
  itemValue,
  localizedCollectionValue,
  type AdminField,
  type AdminItem,
  type CollectionConfig
} from "./collection-manager-config";

const recordStatuses = ["DRAFT", "PUBLISHED", "ARCHIVED"] as const;

export function CollectionTableValue({
  item,
  field
}: Readonly<{ item: AdminItem; field: AdminField }>) {
  const i18n = useAdminI18n();
  const value = localizedCollectionValue(itemValue(item, field.key), field, i18n);
  return field.key === "status" ? (
    <Badge>{value}</Badge>
  ) : (
    <BidiIsolate kind={collectionFieldDirection(field) === "ltr" ? "technical" : "authored"}>
      {value}
    </BidiIsolate>
  );
}

export function CollectionManagerTable({
  config,
  items,
  onCreate,
  onEdit
}: Readonly<{
  config: CollectionConfig;
  items: AdminItem[];
  onCreate?: () => void;
  onEdit?: (item: AdminItem) => void;
}>) {
  const i18n = useAdminI18n();
  const { t } = i18n;
  const copy = collectionConfigCopy(config, i18n);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const hasStatus = config.listFields.some((field) => field.key === "status");
  const activeFilters = Boolean(search.trim() || status);
  const filtered = filterCollectionItems(config, items, search, status);
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const visiblePage = Math.min(page, totalPages);
  const start = (visiblePage - 1) * pageSize;
  const columns: ColumnDef<AdminItem, unknown>[] = config.listFields.map((field) => ({
    id: field.key,
    header: collectionFieldLabel(field, i18n),
    cell: ({ row }) => <CollectionTableValue field={field} item={row.original} />
  }));
  if (onEdit) {
    columns.push({
      id: "actions",
      cell: ({ row }) => (
        <Button onClick={() => onEdit(row.original)} type="button" variant="secondary">
          {t("common.actions.edit")}
        </Button>
      )
    });
  }

  function changeSearch(value: string) {
    setSearch(value);
    setPage(1);
  }

  function changeStatus(value: string) {
    setStatus(value);
    setPage(1);
  }

  return (
    <div className="stack">
      <AdminFilterBar
        hasActiveFilters={activeFilters}
        onClear={() => {
          changeSearch("");
          changeStatus("");
        }}
        onSubmit={(event) => event.preventDefault()}
        trailingActions={
          onCreate ? (
            <Button onClick={onCreate} type="button">
              {t("content.collection.newRecord")}
            </Button>
          ) : null
        }
      >
        <AdminFilterSearch
          onChange={changeSearch}
          onClear={() => changeSearch("")}
          placeholder={t("common.actions.search")}
          value={search}
        />
        {hasStatus ? (
          <Field className="filter-select-field" label={t("content.fields.status")}>
            <FilterSelectInput
              onChange={(event) => changeStatus(event.target.value)}
              value={status}
            >
              <option value="">{t("pages.filters.allStatuses")}</option>
              {recordStatuses.map((status) => (
                <option key={status} value={status}>
                  {formatAdminDomainLabel(`status.${status}`, i18n)}
                </option>
              ))}
            </FilterSelectInput>
          </Field>
        ) : null}
      </AdminFilterBar>
      <AdminDataTable
        caption={copy.title}
        columns={columns}
        data={filtered.slice(start, start + pageSize)}
        emptyMessage={activeFilters ? t("content.collection.noResults") : copy.emptyTitle}
        getRowId={(item) => item.id}
        onPageChange={setPage}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setPage(1);
        }}
        pagination={{
          page: visiblePage,
          pageSize,
          totalItems: filtered.length,
          totalPages,
          hasPreviousPage: visiblePage > 1,
          hasNextPage: visiblePage < totalPages
        }}
      />
    </div>
  );
}

export function filterCollectionItems(
  config: CollectionConfig,
  items: readonly AdminItem[],
  search: string,
  status: string
) {
  const query = search.trim().toLowerCase();
  const searchKeys = config.listFields.flatMap(({ key }) =>
    key.endsWith("En") ? [key, `${key.slice(0, -2)}Ar`] : [key]
  );

  return items.filter(
    (item) =>
      (!status || item.status === status) &&
      (!query ||
        searchKeys.some((key) => {
          const value = itemValue(item, key);
          return typeof value === "string" && value.toLowerCase().includes(query);
        }))
  );
}
