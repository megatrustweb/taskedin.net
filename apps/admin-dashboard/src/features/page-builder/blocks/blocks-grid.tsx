"use client";

import { Copy, Eye, Pencil } from "lucide-react";

import { AdminTablePagination } from "../../../components/data-table/admin-data-table";
import { TableActionsMenu } from "../../../components/data-table/table-actions-menu";
import { Badge } from "../../../components/ui";
import { useOptionalAdminI18n } from "../../../i18n/admin-i18n-provider";
import { BlockPreviewThumbnail } from "../composition-editor/block-preview-thumbnail";
import {
  localizedBlockName,
  pageBuilderStatusLabel,
  secondaryIdentityName
} from "../page-builder-localization";
import type { BlockSummary, PaginationMeta, PreviewBlockSummary } from "../types";
import { protectedBlockPreviewHref } from "../preview-links";
import { BlockDescription, BlockLabels } from "./block-metadata";
import type { BlockStatusActions } from "./use-block-status";
import { BlockUsageCounts, type BlockUsageActions } from "./block-usage";
import { blockPageSizes } from "./blocks-library-view";

export function BlocksGrid({
  blocks,
  isLoading = false,
  onCopyKey,
  onPageChange,
  onPageSizeChange,
  onSelectionChange,
  pagination,
  previewBaseUrl,
  selectedIds,
  canWrite = true,
  statusActions,
  usageActions
}: Readonly<{
  blocks: BlockSummary[];
  isLoading?: boolean;
  onCopyKey: (block: BlockSummary) => void;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  onSelectionChange: (ids: Set<string>) => void;
  pagination: PaginationMeta;
  previewBaseUrl: string;
  selectedIds: ReadonlySet<string>;
  canWrite?: boolean;
  statusActions?: BlockStatusActions;
  usageActions?: BlockUsageActions;
}>) {
  const translator = useOptionalAdminI18n();
  const { locale, t } = translator;
  function toggle(id: string) {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onSelectionChange(next);
  }

  return (
    <div aria-busy={isLoading} className={`blocks-grid-shell${isLoading ? " is-loading" : ""}`}>
      {blocks.length ? (
        <div className="blocks-grid" role="list">
          {blocks.map((block) => {
            const selected = selectedIds.has(block.id);
            const name = localizedBlockName(block, locale);
            return (
              <article
                className="blocks-grid-card"
                data-selected={selected || undefined}
                key={block.id}
                role="listitem"
              >
                <label
                  className="blocks-grid-card__select"
                  onClick={(event) => event.stopPropagation()}
                >
                  <input
                    aria-label={t("pageBuilder.actions.selectNamed", { name })}
                    checked={selected}
                    className="admin-table-checkbox"
                    onChange={() => toggle(block.id)}
                    type="checkbox"
                  />
                </label>
                <div
                  className="blocks-grid-card__actions"
                  onClick={(event) => event.stopPropagation()}
                >
                  <TableActionsMenu
                    triggerId={"block-actions-" + block.id}
                    items={[
                      {
                        href: protectedBlockPreviewHref(block.id),
                        icon: <Eye aria-hidden size={17} />,
                        label: t("pageBuilder.actions.previewNamed", { name }),
                        newTab: true
                      },
                      ...(canWrite
                        ? [
                            {
                              href: `/pages/blocks/${block.id}`,
                              icon: <Pencil aria-hidden size={17} />,
                              label: t("pageBuilder.actions.editNamed", { name })
                            }
                          ]
                        : []),
                      {
                        icon: <Copy aria-hidden size={17} />,
                        label: t("pageBuilder.actions.copyBlockKey", { name }),
                        onSelect: () => onCopyKey(block)
                      },
                      ...(statusActions?.(block) ?? [])
                    ]}
                    label={t("pageBuilder.actions.moreFor", { name })}
                  />
                </div>
                {hasPreview(block) ? (
                  <BlockPreviewThumbnail block={block} previewBaseUrl={previewBaseUrl} />
                ) : (
                  <div
                    className="block-preview-thumbnail"
                    title={t("pageBuilder.actions.previewNamed", { name })}
                  >
                    <span className="block-preview-thumbnail__fallback">
                      {t("pageBuilder.preview.unavailable")}
                    </span>
                  </div>
                )}
                <div className="blocks-grid-card__body">
                  <div className="blocks-grid-card__heading">
                    <strong dir={locale === "ar" ? "rtl" : "ltr"} lang={locale}>
                      {name}
                    </strong>
                    <Badge tone={block.status === "ACTIVE" ? "green" : "orange"}>
                      {pageBuilderStatusLabel(block.status, translator)}
                    </Badge>
                  </div>
                  <span dir={locale === "ar" ? "ltr" : "rtl"} lang={locale === "ar" ? "en" : "ar"}>
                    {secondaryIdentityName(block, locale)}
                  </span>
                  <BlockDescription block={block} />
                  <BlockLabels block={block} />
                  <code dir="ltr">{block.key}</code>
                  <div className="blocks-grid-card__meta">
                    <BlockUsageCounts actions={usageActions} block={block} />
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="blocks-grid-empty">{t("pageBuilder.blocks.empty")}</div>
      )}
      <AdminTablePagination
        onPageChange={onPageChange}
        onPageSizeChange={onPageSizeChange}
        pagination={pagination}
        pageSizeOptions={blockPageSizes}
      />
    </div>
  );
}

function hasPreview(block: BlockSummary): block is PreviewBlockSummary {
  return Boolean(block.preview);
}
