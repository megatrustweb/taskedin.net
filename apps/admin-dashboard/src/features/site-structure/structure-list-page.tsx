"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { useState } from "react";
import { AdminDataTable } from "../../components/data-table/admin-data-table";
import { TableRowActions } from "../../components/data-table/table-row-actions";
import { BilingualTableTitle } from "../../components/pages/bilingual-table-cells";
import { PageHeading } from "../../components/ui";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { createAdminTranslator } from "../../i18n/translator";
import { useAuth } from "../../lib/auth-context";
import { hasPermission } from "../../lib/rbac";
import type { StructureKind } from "./structure-shared";
import styles from "./structure.module.css";

export function StructureListPage({
  kind,
  editorLanguage
}: Readonly<{ kind: StructureKind; editorLanguage?: "ar" | "en" }>) {
  const { staff } = useAuth();
  const { locale, t } = useAdminI18n();
  const [pageSize, setPageSize] = useState(20);
  if (!hasPermission(staff, "navigation.read"))
    return <div className="notice">{t("structure.readOnly")}</div>;

  const header = kind === "navigation";
  const canWrite =
    hasPermission(staff, "navigation.write") ||
    (header && hasPermission(staff, "branding.read") && hasPermission(staff, "branding.write"));
  const title = t(header ? "shell.navigation.navigationMenus" : "shell.navigation.footer");
  const nameKey = header ? "structure.shell.header" : "structure.shell.footer";
  const description = t(header ? "structure.shell.headerInfo" : "structure.shell.footerInfo");
  const href = `/site/${header ? "header" : "footer"}/main${editorLanguage ? `?language=${editorLanguage}` : ""}`;
  const action = {
    href,
    label: t(canWrite ? "structure.editNamed" : "structure.viewNamed", { name: t(nameKey) })
  };

  // The two site surfaces are fixed. Only their editors need to fetch the underlying records.
  const item = {
    id: kind,
    ar: createAdminTranslator("ar").t(nameKey),
    en: createAdminTranslator("en").t(nameKey)
  };
  const columns: ColumnDef<typeof item>[] = [
    {
      id: "name",
      header: t("structure.name"),
      cell: ({ row }) => (
        <>
          <BilingualTableTitle locale={locale} ar={row.original.ar} en={row.original.en} />
          <small className={styles.compactDescription}>{description}</small>
        </>
      )
    },
    {
      id: "content",
      header: t("structure.content"),
      cell: () => description
    },
    {
      id: "languages",
      header: t("structure.shell.languages"),
      cell: () => t("structure.shell.both")
    },
    {
      id: "actions",
      header: t("structure.actions"),
      cell: () => (
        <TableRowActions
          edit={canWrite ? action : undefined}
          view={canWrite ? undefined : action}
          hideEmptyMenu
          items={[]}
        />
      )
    }
  ];
  return (
    <div className={`${styles.page} ${styles.surfaceList}`}>
      <PageHeading title={title} />
      <AdminDataTable
        caption={title}
        columns={columns}
        data={[item]}
        emptyMessage={t("structure.empty")}
        getRowId={(row) => row.id}
        onPageChange={() => undefined}
        onPageSizeChange={setPageSize}
        pagination={{
          page: 1,
          pageSize,
          totalItems: 1,
          totalPages: 1,
          hasPreviousPage: false,
          hasNextPage: false
        }}
      />
    </div>
  );
}
