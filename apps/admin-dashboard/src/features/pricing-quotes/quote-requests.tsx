"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { quoteStages } from "@taskedin/shared-types-validation";
import { Eye } from "lucide-react";
import { RepeatInfo } from "../odoo/repeat-info";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AdminFilterBar, AdminFilterSearch } from "../../components/admin-filter-bar";
import {
  AdminDataTable,
  TableDateTime,
  TableIconLink,
  type AdminTableSort
} from "../../components/data-table/admin-data-table";
import { BilingualTableTitle } from "../../components/pages/bilingual-table-cells";
import {
  Badge,
  Button,
  ErrorState,
  Field,
  FilterSelectInput,
  PageHeading
} from "../../components/ui";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { useAuth } from "../../lib/auth-context";
import { listQuotes, quotePath, type QuoteSummary } from "./quotes";

const defaults = { search: "", stage: "", plan: "", page: 1, pageSize: 10 };
const initialSort: AdminTableSort = { columnId: "createdAt", direction: "descending" };

export function QuoteRequests() {
  const { api } = useAuth();
  const { t, locale, number } = useAdminI18n();
  const [filters, setFilters] = useState(defaults);
  const [sort, setSort] = useState(initialSort);
  const [data, setData] = useState<Awaited<ReturnType<typeof listQuotes>>>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const { search, plan, stage, page, pageSize } = filters;
  const query = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
    sort: sort.columnId,
    order: sort.direction === "ascending" ? "asc" : "desc",
    ...(search.trim() ? { search: search.trim() } : {}),
    ...(plan ? { plan } : {}),
    ...(stage ? { stage } : {})
  }).toString();
  useEffect(() => {
    let disposed = false;
    setLoading(true);
    setError(false);
    const timer = window.setTimeout(() => {
      void listQuotes(api, query)
        .then((result) => {
          if (!disposed) setData(result);
        })
        .catch(() => {
          if (!disposed) setError(true);
        })
        .finally(() => {
          if (!disposed) setLoading(false);
        });
    }, 200);
    return () => {
      disposed = true;
      window.clearTimeout(timer);
    };
  }, [api, query, attempt]);

  function filter(next: Partial<typeof defaults>) {
    setFilters((current) => ({ ...current, page: 1, ...next }));
  }
  const columns: ColumnDef<QuoteSummary, unknown>[] = [
    {
      id: "fullName",
      header: t("forms.requests.table.contact"),
      enableSorting: true,
      cell: ({ row: { original: q } }) => (
        <Link href={`${quotePath}/${q.id}`} className="pages-table-title" prefetch={false}>
          <strong>{q.fullName}</strong>
          <span>
            <bdi>{q.email}</bdi>
          </span>
        </Link>
      )
    },
    {
      id: "companyName",
      header: t("forms.requestDetail.fields.company"),
      enableSorting: true,
      cell: ({ row }) => row.original.companyName
    },
    {
      id: "plan",
      header: t("quotes.plan"),
      cell: ({ row }) => (
        <BilingualTableTitle
          locale={locale}
          ar={row.original.quoteSnapshot.nameAr}
          en={row.original.quoteSnapshot.nameEn}
        />
      )
    },
    {
      id: "size",
      header: t("quotes.size"),
      cell: ({ row }) => number(row.original.quoteSnapshot.teamSize)
    },
    {
      id: "quoteStatus",
      header: t("quotes.stage"),
      enableSorting: true,
      cell: ({ row }) => (
        <>
          <Badge>{t(`quotes.${row.original.quoteStatus}`)}</Badge>
          <RepeatInfo item={row.original} />
        </>
      )
    },
    {
      id: "createdAt",
      header: t("forms.requests.table.created"),
      enableSorting: true,
      cell: ({ row }) => (
        <TableDateTime createdAt={row.original.createdAt} updatedAt={row.original.updatedAt} />
      )
    },
    {
      id: "actions",
      cell: ({ row }) => (
        <div className="admin-table-row-actions">
          <TableIconLink
            label={t("quotes.view") + " " + row.original.fullName}
            href={`${quotePath}/${encodeURIComponent(row.original.id)}`}
            icon={<Eye size={17} aria-hidden />}
          />
        </div>
      )
    }
  ];
  const active = Boolean(search.trim() || stage || plan);
  return (
    <>
      <PageHeading title={t("quotes.title")} description={t("quotes.subtitle")} />
      <AdminFilterBar
        hasActiveFilters={active}
        onClear={() => filter({ search: "", stage: "", plan: "" })}
        onSubmit={(event) => event.preventDefault()}
      >
        <AdminFilterSearch
          value={search}
          onChange={(value) => filter({ search: value.slice(0, 128) })}
          onClear={() => filter({ search: "" })}
          placeholder={t("quotes.search")}
        />
        <Field className="filter-select-field" label={t("quotes.plan")}>
          <FilterSelectInput
            value={plan}
            onChange={(event) => filter({ plan: event.target.value })}
          >
            <option value="">{t("quotes.allPlans")}</option>
            {data?.plans.map((item) => (
              <option key={item.id} value={item.id}>
                {locale === "ar" ? item.nameAr : item.nameEn}
              </option>
            ))}
          </FilterSelectInput>
        </Field>
        <Field className="filter-select-field" label={t("quotes.stage")}>
          <FilterSelectInput
            value={stage}
            onChange={(event) => filter({ stage: event.target.value })}
          >
            <option value="">{t("forms.requests.filters.all")}</option>
            {quoteStages.map((key) => (
              <option key={key} value={key}>
                {t(`quotes.${key}`)}
              </option>
            ))}
          </FilterSelectInput>
        </Field>
      </AdminFilterBar>
      {error ? (
        <div className="stack">
          <ErrorState message={t("forms.errors.loadRequests")} />
          <Button onClick={() => setAttempt((x) => x + 1)}>{t("common.actions.retry")}</Button>
        </div>
      ) : (
        <section className="panel pages-table-panel">
          <AdminDataTable
            caption={t("quotes.title")}
            columns={columns}
            data={data?.items ?? []}
            emptyMessage={active ? t("content.collection.noResults") : t("quotes.empty")}
            getRowId={(item) => item.id}
            isLoading={loading}
            onPageChange={(value) => filter({ page: value })}
            onPageSizeChange={(value) => filter({ pageSize: value })}
            sort={sort}
            pagination={
              data?.pagination ?? {
                page: 1,
                pageSize,
                totalItems: 0,
                totalPages: 1,
                hasPreviousPage: false,
                hasNextPage: false
              }
            }
            onSort={(columnId) => {
              filter({});
              setSort({
                columnId,
                direction:
                  columnId === sort.columnId && sort.direction === "ascending"
                    ? "descending"
                    : "ascending"
              });
            }}
          />
        </section>
      )}
    </>
  );
}
