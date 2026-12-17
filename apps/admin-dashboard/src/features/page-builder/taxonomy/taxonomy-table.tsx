"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { AdminFilterBar, AdminFilterSearch } from "../../../components/admin-filter-bar";
import {
  collectionConfigCopy,
  type AdminItem,
  type CollectionConfig
} from "../../../components/admin/collection-manager-config";
import {
  AdminDataTable,
  TableDateTime,
  TableIconButton,
  type AdminTableSort
} from "../../../components/data-table/admin-data-table";
import {
  BilingualTableSlug,
  BilingualTableTitle
} from "../../../components/pages/bilingual-table-cells";
import { Field, FilterSelectInput } from "../../../components/ui";
import { useAdminI18n } from "../../../i18n/admin-i18n-provider";
import { scopePaths } from "../pages/editorial-paths";
import {
  taxonomyRows,
  taxonomyUsage,
  type TaxonomyRelation,
  type TaxonomyUsageFilter
} from "./taxonomy-table-state";

const defaultSort: AdminTableSort = { columnId: "ordering", direction: "ascending" };

export function taxonomyName(item: AdminItem, locale: "ar" | "en") {
  const primary = locale === "ar" ? item.nameAr : item.nameEn;
  const alternative = locale === "ar" ? item.nameEn : item.nameAr;
  return String(primary || alternative || item.id);
}

export function TaxonomyTable({
  canBrowseUsage,
  config,
  items,
  relation,
  isLoading,
  onEdit,
  onDelete
}: Readonly<{
  canBrowseUsage: boolean;
  config: CollectionConfig;
  items: AdminItem[];
  relation: TaxonomyRelation;
  isLoading: boolean;
  onEdit?: (item: AdminItem) => void;
  onDelete?: (item: AdminItem) => void;
}>) {
  const i18n = useAdminI18n();
  const { locale, number, t } = i18n;
  const [query, setQuery] = useState("");
  const [usage, setUsage] = useState<TaxonomyUsageFilter>("all");
  const [sort, setSort] = useState(defaultSort);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const hasFilters = Boolean(query.trim() || usage !== "all");
  const rows = taxonomyRows(config, items, relation, query, usage, sort, locale);
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const visiblePage = Math.min(page, pageCount);
  const offset = (visiblePage - 1) * pageSize;
  const copy = collectionConfigCopy(config, i18n);
  const missing = t("content.values.notProvided");
  const usagePath = relation === "features" ? scopePaths.features : scopePaths.blogs;
  const usageFilter = config.endpoint === "blog-tags" ? "tagId" : "categoryId";
  const columns: ColumnDef<AdminItem, unknown>[] = [
    {
      id: "name",
      header: t("content.fieldGroups.name"),
      enableSorting: true,
      cell: ({ row }) => (
        <BilingualTableTitle
          ar={String(row.original.nameAr || missing)}
          en={String(row.original.nameEn || missing)}
          locale={locale}
        />
      )
    },
    {
      id: "slug",
      header: t("content.fieldGroups.slug"),
      enableSorting: true,
      cell: ({ row }) => (
        <BilingualTableSlug
          ar={String(row.original.slugAr || missing)}
          en={String(row.original.slugEn || missing)}
          locale={locale}
        />
      )
    },
    {
      id: "ordering",
      header: t("content.fields.ordering"),
      enableSorting: true,
      cell: ({ row }) => {
        const ordering = row.original.ordering;
        return typeof ordering === "number" ? number(ordering) : missing;
      }
    },
    {
      id: "usage",
      header: t("content.taxonomy.usage"),
      enableSorting: true,
      cell: ({ row }) => {
        const item = row.original;
        const count = taxonomyUsage(item, relation);
        if (count === null) return missing;
        if (!canBrowseUsage) return number(count);
        const query = new URLSearchParams({ [usageFilter]: item.id });
        return (
          <Link
            aria-label={t("content.taxonomy.viewUsage", {
              count: number(count),
              name: taxonomyName(item, locale)
            })}
            className="taxonomy-usage-link"
            href={`${usagePath}?${query}`}
            prefetch={false}
          >
            {number(count)}
          </Link>
        );
      }
    },
    {
      id: "updated",
      header: t("pages.table.column.updated"),
      enableSorting: true,
      cell: ({ row }) => {
        const { createdAt, updatedAt } = row.original;
        return createdAt && updatedAt ? (
          <TableDateTime createdAt={createdAt} updatedAt={updatedAt} />
        ) : (
          missing
        );
      }
    }
  ];
  if (onEdit) {
    columns.push({
      id: "actions",
      cell: ({ row }) => {
        const item = row.original;
        const name = taxonomyName(item, locale);
        return (
          <div className="admin-table-row-actions">
            <TableIconButton
              icon={<Pencil aria-hidden size={17} />}
              label={t("content.taxonomy.editNamed", { name })}
              onClick={() => onEdit(item)}
            />
            {onDelete ? (
              <TableIconButton
                id={"taxonomy-actions-" + item.id}
                icon={<Trash2 aria-hidden size={17} />}
                label={t("content.taxonomy.deleteNamed", { name })}
                onClick={() => onDelete(item)}
                tone="danger"
              />
            ) : null}
          </div>
        );
      }
    });
  }

  function search(value: string) {
    setQuery(value);
    setPage(1);
  }

  function changeSort(columnId: string) {
    setSort((current) => ({
      columnId,
      direction:
        current.columnId === columnId && current.direction === "ascending"
          ? "descending"
          : "ascending"
    }));
    setPage(1);
  }

  return (
    <>
      <AdminFilterBar
        hasActiveFilters={hasFilters}
        onClear={() => {
          search("");
          setUsage("all");
        }}
        onSubmit={(event) => event.preventDefault()}
      >
        <AdminFilterSearch
          onChange={search}
          onClear={() => search("")}
          placeholder={t("content.taxonomy.search")}
          value={query}
        />
        <Field className="filter-select-field" label={t("content.taxonomy.usage")}>
          <FilterSelectInput
            value={usage}
            onChange={(event) => {
              setUsage(event.target.value as TaxonomyUsageFilter);
              setPage(1);
            }}
          >
            <option value="all">{t("content.taxonomy.allUsage")}</option>
            <option value="used">{t("content.taxonomy.inUse")}</option>
            <option value="unused">{t("content.taxonomy.unused")}</option>
          </FilterSelectInput>
        </Field>
      </AdminFilterBar>
      <section className="panel pages-table-panel">
        <AdminDataTable
          caption={copy.title}
          columns={columns}
          data={rows.slice(offset, offset + pageSize)}
          emptyMessage={hasFilters ? t("content.collection.noResults") : copy.emptyTitle}
          getRowId={(item) => item.id}
          isLoading={isLoading}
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
