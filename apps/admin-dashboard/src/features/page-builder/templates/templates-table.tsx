"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { Archive, Copy, Eye, RotateCcw } from "lucide-react";
import { useMemo } from "react";

import { AdminDataTable, TableDateTime } from "../../../components/data-table/admin-data-table";
import { TableRowActions } from "../../../components/data-table/table-row-actions";
import { Badge } from "../../../components/ui";
import { useOptionalAdminI18n } from "../../../i18n/admin-i18n-provider";
import {
  localizedTemplateName,
  pageBuilderStatusLabel,
  pagePurposeLabel,
  secondaryIdentityName,
  templateKindLabel
} from "../page-builder-localization";
import type { PaginationMeta, TemplateSummary } from "../types";
import { protectedTemplatePreviewHref } from "../preview-links";

export function TemplatesTable({
  busyIds,
  isLoading,
  canWrite = false,
  onPageChange,
  onPageSizeChange,
  onSelectionChange,
  onStatusChange,
  pagination,
  selectedIds,
  templates
}: Readonly<{
  busyIds: ReadonlySet<string>;
  isLoading: boolean;
  canWrite?: boolean;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  onSelectionChange: (ids: Set<string>) => void;
  onStatusChange: (template: TemplateSummary, status: "ACTIVE" | "ARCHIVED") => void;
  pagination: PaginationMeta;
  selectedIds: ReadonlySet<string>;
  templates: TemplateSummary[];
}>) {
  const translator = useOptionalAdminI18n();
  const { locale, plural, t } = translator;
  const columns = useMemo<ColumnDef<TemplateSummary, unknown>[]>(
    () => [
      {
        id: "template",
        header: t("common.entities.template.one"),
        cell: ({ row }) => {
          const template = row.original;
          return (
            <div className="pages-table-title">
              <strong lang={locale}>{localizedTemplateName(template, locale)}</strong>
              <span lang={locale === "ar" ? "en" : "ar"}>
                {secondaryIdentityName(template, locale)}
              </span>
              <code>{template.key}</code>
            </div>
          );
        }
      },
      {
        id: "purpose",
        header: t("pageBuilder.table.purpose"),
        cell: ({ row }) => pagePurposeLabel(row.original.purpose, translator)
      },
      {
        id: "composition",
        header: t("pageBuilder.table.composition"),
        cell: ({ row }) => (
          <div className="blocks-usage-counts">
            <span>{plural("pageBuilder.templates.sectionCount", row.original.sectionCount)}</span>
            <span>{plural("pageBuilder.templates.pageCount", row.original.pageCount)}</span>
          </div>
        )
      },
      {
        id: "kind",
        header: t("pageBuilder.table.kind"),
        cell: ({ row }) => templateKindLabel(row.original.isSystem, translator)
      },
      {
        id: "status",
        header: t("pageBuilder.table.status"),
        cell: ({ row }) => (
          <Badge tone={row.original.status === "ACTIVE" ? "green" : "orange"}>
            {pageBuilderStatusLabel(row.original.status, translator)}
          </Badge>
        )
      },
      {
        id: "updated",
        header: t("pageBuilder.table.updated"),
        cell: ({ row }) => (
          <TableDateTime createdAt={row.original.updatedAt} updatedAt={row.original.updatedAt} />
        )
      },
      {
        id: "actions",
        header: () => <span className="sr-only">{t("common.table.actions")}</span>,
        cell: ({ row }) => {
          const template = row.original;
          const busy = busyIds.has(template.id);
          const name = localizedTemplateName(template, locale);
          return (
            <TableRowActions
              edit={
                canWrite
                  ? {
                      href: `/pages/templates/${template.id}`,
                      label: t("pageBuilder.actions.editNamed", { name })
                    }
                  : undefined
              }
              items={[
                {
                  href: protectedTemplatePreviewHref(template.id),
                  icon: <Eye aria-hidden size={17} />,
                  label: t("pageBuilder.actions.previewNamed", { name }),
                  newTab: true
                },
                ...(canWrite
                  ? [
                      {
                        href: `/pages/templates/new?duplicate=${template.id}`,
                        icon: <Copy aria-hidden size={17} />,
                        label: t("pageBuilder.actions.duplicateNamed", { name })
                      },
                      ...(template.status !== "ACTIVE"
                        ? [
                            {
                              disabled: busy,
                              icon: <RotateCcw aria-hidden size={17} />,
                              label: t("pageBuilder.actions.activate") + " " + name,
                              onSelect: () => onStatusChange(template, "ACTIVE")
                            }
                          ]
                        : []),
                      ...(template.status !== "ARCHIVED"
                        ? [
                            {
                              disabled: busy,
                              icon: <Archive aria-hidden size={17} />,
                              label: t("common.actions.archive") + " " + name,
                              onSelect: () => onStatusChange(template, "ARCHIVED")
                            }
                          ]
                        : [])
                    ]
                  : [])
              ]}
              moreLabel={t("pageBuilder.actions.moreFor", { name })}
            />
          );
        }
      }
    ],
    [busyIds, locale, canWrite, onStatusChange, plural, t, translator]
  );

  return (
    <AdminDataTable
      caption={t("pageBuilder.templates.caption")}
      columns={columns}
      data={templates}
      emptyMessage={t("pageBuilder.templates.empty")}
      getRowId={(template) => template.id}
      isLoading={isLoading}
      onPageChange={onPageChange}
      onPageSizeChange={onPageSizeChange}
      onSelectionChange={canWrite ? onSelectionChange : undefined}
      pagination={pagination}
      selectedIds={selectedIds}
    />
  );
}
