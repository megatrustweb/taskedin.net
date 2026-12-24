"use client";
import { useState, useEffect } from "react";
import { Archive, Plus } from "lucide-react";
import type { ColumnDef } from "@tanstack/react-table";
import { managedLinkTypes, sanitizePublicHttpUrl } from "@taskedin/shared-types-validation";
import { AdminFilterBar, AdminFilterSearch } from "../../components/admin-filter-bar";
import { BidiUrl } from "../../components/bidi-isolate";
import { AdminDataTable, type AdminTableSort } from "../../components/data-table/admin-data-table";
import { TableRowActions } from "../../components/data-table/table-row-actions";
import { BilingualTableTitle } from "../../components/pages/bilingual-table-cells";
import { Badge, Button, Field, FilterSelectInput, LoadingState } from "../../components/ui";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { formatAdminDomainLabel } from "../../i18n/domain-labels";
import { useAuth } from "../../lib/auth-context";
import type { ExternalLink } from "../../lib/types";
import { LinkDialog } from "./link-dialog";
import { linkTypes, statuses, filteredLinks, type LinkRequest } from "./link-draft";
import styles from "./general.module.css";

export function ExternalLinks({ canWrite }: Readonly<{ canWrite: boolean }>) {
  const { api } = useAuth();
  const i18n = useAdminI18n();
  const { locale, t } = i18n;
  const [data, setData] = useState<ExternalLink[]>();
  const [failed, setFailed] = useState(false);
  const [saved, setSaved] = useState(false);
  const [revision, setRevision] = useState(0);
  const [request, setRequest] = useState<LinkRequest>();
  const [search, setSearch] = useState("");
  const [type, setType] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setSize] = useState(20);
  const [sort, setSort] = useState<AdminTableSort>({ columnId: "key", direction: "ascending" });
  useEffect(() => {
    let valid = true;
    void api.externalLinks().then(
      (items) => {
        if (valid) setData(items);
      },
      () => {
        if (valid) setFailed(true);
      }
    );
    return () => {
      valid = false;
    };
  }, [api, revision]);
  if (failed)
    return (
      <div role="alert" className="notice">
        {t("settings.externalLinks.errors.load")}{" "}
        <Button
          onClick={() => {
            setRevision((n) => n + 1);
            setFailed(false);
          }}
        >
          {t("structure.retry")}
        </Button>
      </div>
    );
  if (!data) return <LoadingState label={t("settings.externalLinks.loading")} />;
  const label = (item: ExternalLink) => (locale === "ar" ? item.labelAr : item.labelEn) || item.key;
  const typeName = (kind: string) =>
    t(`settings.externalLinks.type.${linkTypes[kind as keyof typeof linkTypes] ?? "other"}`);
  const rows = filteredLinks(data, { search, type, status, sort, locale, typeName, label });
  const total = Math.ceil(rows.length / pageSize);
  const current = Math.max(1, Math.min(page, total));
  const columns: ColumnDef<ExternalLink>[] = [
    {
      id: "name",
      header: t("settings.externalLinks.labels"),
      enableSorting: true,
      cell: ({ row }) => (
        <BilingualTableTitle
          ar={row.original.labelAr || "—"}
          en={row.original.labelEn || "—"}
          locale={locale}
        />
      )
    },
    {
      id: "key",
      header: t("settings.externalLinks.key"),
      enableSorting: true,
      cell: ({ row }) => <code dir="ltr">{row.original.key}</code>
    },
    {
      id: "type",
      header: t("settings.externalLinks.type"),
      enableSorting: true,
      cell: ({ row }) => typeName(row.original.type)
    },
    {
      id: "url",
      header: t("settings.externalLinks.url"),
      cell: ({ row }) => {
        const url = sanitizePublicHttpUrl(row.original.url);
        return url ? (
          <a dir="ltr" href={url} target="_blank" rel="noreferrer">
            <BidiUrl>{url}</BidiUrl>
          </a>
        ) : (
          <small className="muted">{t("settings.externalLinks.notProvided")}</small>
        );
      }
    },
    {
      id: "status",
      header: t("settings.externalLinks.status"),
      enableSorting: true,
      cell: ({ row }) => (
        <Badge
          tone={
            row.original.status === "ACTIVE"
              ? "green"
              : row.original.status === "DRAFT"
                ? "orange"
                : "neutral"
          }
        >
          {formatAdminDomainLabel(`status.${row.original.status}`, i18n)}
        </Badge>
      )
    },
    {
      id: "languages",
      header: t("structure.shell.languages"),
      cell: ({ row }) =>
        [
          row.original.visibleInAr && t("settings.header.arabic"),
          row.original.visibleInEn && t("settings.header.english")
        ]
          .filter(Boolean)
          .join(" · ") || "—"
    }
  ];
  if (canWrite)
    columns.push({
      id: "actions",
      header: t("common.table.actions"),
      cell: ({ row: { original: item } }) => (
        <TableRowActions
          hideEmptyMenu
          edit={{
            label: t("structure.editNamed", { name: label(item) }),
            onSelect: () => setRequest({ mode: "edit", item })
          }}
          items={
            item.status === "ARCHIVED"
              ? []
              : [
                  {
                    label: t("common.actions.archive"),
                    icon: <Archive size={16} aria-hidden />,
                    tone: "danger",
                    onSelect: () => setRequest({ mode: "archive", item })
                  }
                ]
          }
        />
      )
    });
  return (
    <>
      <div className={styles.topline}>
        <h2>{t("settings.externalLinks.configured")}</h2>
        {canWrite && (
          <Button type="button" onClick={() => setRequest({ mode: "create" })}>
            <Plus size={16} aria-hidden />
            {t("settings.externalLinks.add")}
          </Button>
        )}
      </div>
      {saved && (
        <div className="success" role="status">
          {t("structure.saved")}
        </div>
      )}
      <AdminFilterBar
        hasActiveFilters={!!(search || type || status)}
        onClear={() => {
          setSearch("");
          setType("");
          setStatus("");
          setPage(1);
        }}
        onSubmit={(e) => e.preventDefault()}
      >
        <AdminFilterSearch
          placeholder={t("general.search")}
          value={search}
          onChange={(text) => {
            setSearch(text);
            setPage(1);
          }}
          onClear={() => {
            setSearch("");
            setPage(1);
          }}
        />
        <Field className="filter-select-field" label={t("settings.externalLinks.type")}>
          <FilterSelectInput
            value={type}
            onChange={(e) => {
              setType(e.target.value);
              setPage(1);
            }}
          >
            <option value="">{t("structure.all")}</option>
            {managedLinkTypes.map((key) => (
              <option value={key} key={key}>
                {typeName(key)}
              </option>
            ))}
          </FilterSelectInput>
        </Field>
        <Field className="filter-select-field" label={t("settings.externalLinks.status")}>
          <FilterSelectInput
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">{t("structure.all")}</option>
            {statuses.map((key) => (
              <option value={key} key={key}>
                {formatAdminDomainLabel(`status.${key}`, i18n)}
              </option>
            ))}
          </FilterSelectInput>
        </Field>
      </AdminFilterBar>
      <div className={styles.table}>
        <AdminDataTable
          caption={t("shell.navigation.externalLinks")}
          data={rows.slice((current - 1) * pageSize, current * pageSize)}
          columns={columns}
          getRowId={(row) => row.id}
          sort={sort}
          onSort={(columnId) => {
            setSort({
              columnId,
              direction:
                columnId === sort.columnId && sort.direction === "ascending"
                  ? "descending"
                  : "ascending"
            });
            setPage(1);
          }}
          pagination={{
            page: current,
            pageSize,
            totalItems: rows.length,
            totalPages: total,
            hasPreviousPage: current > 1,
            hasNextPage: current < total
          }}
          onPageChange={setPage}
          onPageSizeChange={(size) => {
            setSize(size);
            setPage(1);
          }}
          emptyMessage={t("structure.empty")}
        />
      </div>
      {canWrite && request && (
        <LinkDialog
          request={request}
          links={data}
          close={() => setRequest(undefined)}
          saved={(item) => {
            setData([item, ...data.filter((old) => old.id !== item.id)]);
            setSaved(true);
            setRequest(undefined);
          }}
        />
      )}
    </>
  );
}
