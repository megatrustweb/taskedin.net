"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { pricingTypes } from "@taskedin/shared-types-validation";
import { useState } from "react";
import { AdminFilterBar, AdminFilterSearch } from "../../components/admin-filter-bar";
import { AdminDataTable, type AdminTableSort } from "../../components/data-table/admin-data-table";
import { Field, FilterSelectInput } from "../../components/ui";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { formatAdminDomainLabel } from "../../i18n/domain-labels";
import { emptyFilters, visiblePricingRows, type PricingTableRow } from "./pricing-table-state";
import type { PricingKind } from "./use-pricing-data";

export function PricingTable({
  kind,
  columns,
  items,
  isLoading
}: Readonly<{
  kind: PricingKind;
  columns: ColumnDef<PricingTableRow>[];
  items: PricingTableRow[];
  isLoading: boolean;
}>) {
  const i18n = useAdminI18n();
  const { t, locale } = i18n;
  const [filters, setFilters] = useState(emptyFilters);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sort, setSort] = useState<AdminTableSort>({
    columnId: kind === "comparison" ? "group" : "ordering",
    direction: "ascending"
  });
  const hasFilters = Object.values(filters).some((value) => value.trim());
  const rows = visiblePricingRows(items, filters, sort, locale);
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const visiblePage = Math.min(page, pageCount);
  const offset = (visiblePage - 1) * pageSize;
  const groups = new Map<string, string>();
  for (const row of items) {
    const group = row.comparison?.group;
    if (group) groups.set(group.key, locale === "ar" ? group.labelAr : group.labelEn);
  }

  function filter(patch: Partial<typeof emptyFilters>) {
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

  return (
    <>
      <AdminFilterBar
        hasActiveFilters={hasFilters}
        onClear={() => filter(emptyFilters)}
        onSubmit={(event) => event.preventDefault()}
      >
        <AdminFilterSearch
          onChange={(query) => filter({ query })}
          onClear={() => filter({ query: "" })}
          placeholder={t("pricing.search")}
          value={filters.query}
        />
        {kind === "plans" ? (
          <>
            <Field className="filter-select-field" label={t("pricing.mode.type")}>
              <FilterSelectInput
                value={filters.pricingType}
                onChange={(event) => filter({ pricingType: event.target.value })}
              >
                <option value="">{t("pricing.allTypes")}</option>
                {pricingTypes.map((type) => (
                  <option value={type} key={type}>
                    {t(`pricing.mode.${type}`)}
                  </option>
                ))}
              </FilterSelectInput>
            </Field>
            <Field className="filter-select-field" label={t("pricing.plans.fields.status")}>
              <FilterSelectInput
                value={filters.status}
                onChange={(event) => filter({ status: event.target.value })}
              >
                <option value="">{t("pricing.allStatuses")}</option>
                {(["DRAFT", "PUBLISHED", "ARCHIVED"] as const).map((status) => (
                  <option value={status} key={status}>
                    {formatAdminDomainLabel(`status.${status}`, i18n)}
                  </option>
                ))}
              </FilterSelectInput>
            </Field>
          </>
        ) : null}
        {kind === "modules" ? (
          <Field className="filter-select-field" label={t("content.taxonomy.usage")}>
            <FilterSelectInput
              value={filters.usage}
              onChange={(event) => filter({ usage: event.target.value })}
            >
              <option value="">{t("content.taxonomy.allUsage")}</option>
              <option value="used">{t("content.taxonomy.inUse")}</option>
              <option value="unused">{t("content.taxonomy.unused")}</option>
            </FilterSelectInput>
          </Field>
        ) : null}
        {kind === "comparison" ? (
          <Field className="filter-select-field" label={t("pricing.comparison.fields.groupLabel")}>
            <FilterSelectInput
              value={filters.group}
              onChange={(event) => filter({ group: event.target.value })}
            >
              <option value="">{t("pricing.allGroups")}</option>
              {Array.from(groups, ([key, label]) => (
                <option value={key} key={key}>
                  {label}
                </option>
              ))}
            </FilterSelectInput>
          </Field>
        ) : null}
      </AdminFilterBar>
      <section className="panel pages-table-panel">
        <AdminDataTable
          caption={t(`pricing.${kind}.title`)}
          columns={columns}
          data={rows.slice(offset, offset + pageSize)}
          emptyMessage={
            hasFilters
              ? t("content.collection.noResults")
              : t(
                  kind === "plans"
                    ? "pricing.plans.empty.title"
                    : kind === "modules"
                      ? "pricing.modules.empty"
                      : "pricing.comparison.emptyRows.title"
                )
          }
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
