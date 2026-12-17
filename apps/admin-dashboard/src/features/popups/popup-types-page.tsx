"use client";
import { useEffect, useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { AdminDataTable } from "../../components/data-table/admin-data-table";
import { TableRowActions } from "../../components/data-table/table-row-actions";
import { BilingualTableTitle } from "../../components/pages/bilingual-table-cells";
import { AdminContentSkeleton } from "../../components/shell/admin-content-skeleton";
import { ErrorState, PageHeading } from "../../components/ui";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { useAuth } from "../../lib/auth-context";
import { hasPermission } from "../../lib/rbac";
import type { PopupTypeDefaults } from "./types";

export function PopupTypesPage() {
  const { api, staff } = useAuth();
  const { t } = useOptionalAdminI18n();
  const [types, setTypes] = useState<PopupTypeDefaults[] | null>(null);
  const [failed, setFailed] = useState(false);
  const canRead = hasPermission(staff, "popups.read");
  useEffect(() => {
    if (!canRead) return;
    let active = true;
    void api.popups
      .types()
      .then(({ items }) => {
        if (active) setTypes(items);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [api, canRead]);
  if (!canRead || failed) return <ErrorState message={t("popups.types.loadError")} />;
  if (!types) return <AdminContentSkeleton variant="popups-list" />;
  return (
    <div className="pages-manager popups-page">
      <PageHeading
        title={t("shell.navigation.popupTypes")}
        description={t("popups.types.description")}
      />
      <section className="panel pages-table-panel">
        <PopupTypesTable items={types} canWrite={hasPermission(staff, "popups.write")} />
      </section>
    </div>
  );
}

export function PopupTypesTable({
  items,
  canWrite
}: Readonly<{ items: PopupTypeDefaults[]; canWrite: boolean }>) {
  const { locale, t } = useOptionalAdminI18n();
  const [pageSize, setPageSize] = useState(10);
  const columns = useMemo<ColumnDef<PopupTypeDefaults, unknown>[]>(() => {
    const typeName = (kind: PopupTypeDefaults["kind"]) =>
      t(kind === "OFFER" ? "popups.kind.offer" : "popups.kind.contactForm");
    const fields: ColumnDef<PopupTypeDefaults, unknown>[] = [
      {
        id: "type",
        header: t("popups.overview.kind"),
        cell: ({ row }) => <strong>{typeName(row.original.kind)}</strong>
      },
      {
        id: "purpose",
        header: t("popups.types.purpose"),
        cell: ({ row }) =>
          t(
            row.original.kind === "OFFER"
              ? "popups.types.offerDescription"
              : "popups.types.contactDescription"
          )
      },
      {
        id: "defaults",
        header: t("popups.types.defaults"),
        cell: ({ row }) => {
          const values = row.original.defaults;
          return values ? (
            <BilingualTableTitle ar={values.nameAr} en={values.nameEn} locale={locale} />
          ) : (
            t("popups.types.original")
          );
        }
      }
    ];
    if (canWrite)
      fields.push({
        id: "actions",
        header: t("common.table.actions"),
        cell: ({ row }) => (
          <TableRowActions
            edit={{
              href: "/popups/types/" + row.original.kind,
              label: t("popups.types.edit", { type: typeName(row.original.kind) })
            }}
            hideEmptyMenu
            items={[]}
          />
        )
      });
    return fields;
  }, [canWrite, locale, t]);
  return (
    <AdminDataTable
      caption={t("shell.navigation.popupTypes")}
      columns={columns}
      data={items}
      emptyMessage={t("popups.types.empty")}
      getRowId={(row) => row.kind}
      pagination={{
        page: 1,
        pageSize,
        totalItems: items.length,
        totalPages: 1,
        hasPreviousPage: false,
        hasNextPage: false
      }}
      onPageChange={() => undefined}
      onPageSizeChange={setPageSize}
    />
  );
}
