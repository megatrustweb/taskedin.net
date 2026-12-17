"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { Copy, Eye } from "lucide-react";
import { useMemo } from "react";

import { AdminDataTable, TableDateTime } from "../../../components/data-table/admin-data-table";
import { TableRowActions } from "../../../components/data-table/table-row-actions";
import { Badge } from "../../../components/ui";
import { useOptionalAdminI18n } from "../../../i18n/admin-i18n-provider";
import {
  localizedBlockName,
  pageBuilderStatusLabel,
  secondaryIdentityName
} from "../page-builder-localization";
import { protectedBlockPreviewHref } from "../preview-links";
import type { BlockSummary, PaginationMeta } from "../types";
import { BlockDescription, BlockLabels } from "./block-metadata";
import type { BlockStatusActions } from "./use-block-status";
import { BlockUsageCounts, type BlockUsageActions } from "./block-usage";
import { blockPageSizes } from "./blocks-library-view";

export function BlocksTable({
  blocks,
  isLoading,
  onCopyKey,
  onPageChange,
  onPageSizeChange,
  onSelectionChange,
  pagination,
  selectedIds,
  canWrite = true,
  statusActions,
  usageActions
}: Readonly<{
  blocks: BlockSummary[];
  isLoading: boolean;
  onCopyKey: (block: BlockSummary) => void;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  onSelectionChange: (ids: Set<string>) => void;
  pagination: PaginationMeta;
  selectedIds: ReadonlySet<string>;
  canWrite?: boolean;
  statusActions?: BlockStatusActions;
  usageActions?: BlockUsageActions;
}>) {
  const translator = useOptionalAdminI18n();
  const { locale, t } = translator;
  const columns = useMemo<ColumnDef<BlockSummary, unknown>[]>(
    () => [
      {
        id: "block",
        header: t("pageBuilder.blocks.table.block"),
        cell: ({ row }) => {
          const block = row.original;
          return (
            <div className="pages-table-title">
              <strong lang={locale}>{localizedBlockName(block, locale)}</strong>
              <span lang={locale === "ar" ? "en" : "ar"}>
                {secondaryIdentityName(block, locale)}
              </span>
              <BlockDescription block={block} />
              <code>{block.key}</code>
            </div>
          );
        }
      },
      {
        id: "identity",
        header: t("pageBuilder.blocks.identity"),
        cell: ({ row }) => (
          <div className="blocks-technical-identity">
            <code>{row.original.styleKey}</code>
            <span>{row.original.renderer?.key ?? row.original.rendererDefinitionId}</span>
          </div>
        )
      },
      {
        id: "category",
        header: `${t("pageBuilder.blocks.family")} / ${t("pageBuilder.blocks.category")}`,
        cell: ({ row }) => <BlockLabels block={row.original} />
      },
      {
        id: "usage",
        header: t("pageBuilder.table.usage"),
        cell: ({ row }) => (
          <div className="blocks-usage-counts">
            <BlockUsageCounts actions={usageActions} block={row.original} />
          </div>
        )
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
          const block = row.original;
          const name = localizedBlockName(block, locale);
          return (
            <TableRowActions
              triggerId={"block-actions-" + block.id}
              edit={
                canWrite
                  ? {
                      href: `/pages/blocks/${block.id}`,
                      label: t("pageBuilder.actions.editNamed", { name })
                    }
                  : undefined
              }
              items={[
                {
                  href: protectedBlockPreviewHref(block.id),
                  icon: <Eye aria-hidden size={17} />,
                  label: t("pageBuilder.actions.previewNamed", { name }),
                  newTab: true
                },
                {
                  icon: <Copy aria-hidden size={17} />,
                  label: t("pageBuilder.actions.copyBlockKey", { name }),
                  onSelect: () => onCopyKey(block)
                },
                ...(statusActions?.(block) ?? [])
              ]}
              moreLabel={t("pageBuilder.actions.moreFor", { name })}
            />
          );
        }
      }
    ],
    [canWrite, locale, onCopyKey, statusActions, t, translator, usageActions]
  );

  return (
    <AdminDataTable
      caption={t("pageBuilder.blocks.caption")}
      columns={columns}
      data={blocks}
      emptyMessage={t("pageBuilder.blocks.empty")}
      getRowId={(block) => block.id}
      isLoading={isLoading}
      onPageChange={onPageChange}
      onPageSizeChange={onPageSizeChange}
      onSelectionChange={onSelectionChange}
      pagination={pagination}
      pageSizeOptions={blockPageSizes}
      selectedIds={selectedIds}
    />
  );
}
