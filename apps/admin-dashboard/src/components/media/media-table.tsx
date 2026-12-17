"use client";

import { useMemo } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import {
  formatDimensions,
  formatFileSize,
  mediaFileTypeFor,
  mediaFileTypeLabelKey
} from "../../lib/media-picker";
import type { MediaFile, PaginationMeta } from "../../lib/types";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { BidiIsolate } from "../bidi-isolate";
import { AdminDataTable, TableDateTime } from "../data-table/admin-data-table";
import { MediaActionsMenu, type MediaItemActions } from "./media-actions-menu";
import { MediaThumbnail } from "./media-thumbnail";

export function MediaTable({
  actions,
  canManage,
  isLoading,
  items,
  onPageChange,
  onPageSizeChange,
  onChoose,
  onSelectionChange,
  pagination,
  selectionMode = false,
  selectedIds
}: Readonly<{
  actions: MediaItemActions;
  canManage: boolean;
  isLoading: boolean;
  items: MediaFile[];
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  onChoose?: (item: MediaFile) => void;
  onSelectionChange: (ids: Set<string>) => void;
  pagination: PaginationMeta;
  selectionMode?: boolean;
  selectedIds: ReadonlySet<string>;
}>) {
  const { locale, t } = useAdminI18n();
  const columns = useMemo<ColumnDef<MediaFile, unknown>[]>(
    () => [
      {
        id: "media",
        header: t("media.table.media"),
        cell: ({ row }) => (
          <div className="media-table-file" data-media-id={row.original.id} tabIndex={-1}>
            <MediaThumbnail item={row.original} />
            <span>
              <strong>
                <BidiIsolate kind="authored">
                  {(locale === "ar" ? row.original.titleAr : row.original.titleEn) ||
                    row.original.titleEn ||
                    row.original.titleAr ||
                    row.original.fileName}
                </BidiIsolate>
              </strong>
              <small>
                <BidiIsolate kind="technical">{row.original.fileName}</BidiIsolate>
              </small>
            </span>
          </div>
        )
      },
      {
        id: "fileType",
        header: t("media.table.fileType"),
        cell: ({ row }) => (
          <div className="media-table-type">
            <span className="media-file-type-badge" data-file-type={mediaFileTypeFor(row.original)}>
              {t(mediaFileTypeLabelKey(mediaFileTypeFor(row.original)))}
            </span>
            <small>
              <BidiIsolate kind="technical">{row.original.mimeType}</BidiIsolate>
            </small>
          </div>
        )
      },
      {
        id: "details",
        header: t("media.table.details"),
        cell: ({ row }) => (
          <div className="media-table-details">
            <span>
              <BidiIsolate kind="technical">{formatFileSize(row.original.fileSize)}</BidiIsolate>
            </span>
            <small>
              <BidiIsolate kind="technical">
                {formatDimensions(row.original, t("media.notAvailable"))}
              </BidiIsolate>
            </small>
          </div>
        )
      },
      {
        id: "folder",
        header: t("media.table.folder"),
        cell: ({ row }) =>
          row.original.folder?.name ?? <span className="muted">{t("media.folders.unfiled")}</span>
      },
      {
        id: "altText",
        header: t("media.table.altText"),
        cell: ({ row }) => (
          <div className="media-table-alt">
            <span>{row.original.altTextEn || t("media.metadata.altTextEnMissing")}</span>
            <small lang="ar">
              {row.original.altTextAr || t("media.metadata.altTextArMissing")}
            </small>
          </div>
        )
      },
      {
        id: "updated",
        header: t("media.table.updated"),
        cell: ({ row }) => (
          <TableDateTime createdAt={row.original.createdAt} updatedAt={row.original.updatedAt} />
        )
      },
      {
        id: "actions",
        header: "",
        cell: ({ row }) => (
          <MediaActionsMenu actions={actions} canManage={canManage} item={row.original} />
        )
      }
    ],
    [actions, canManage, locale, selectionMode, t]
  );

  return (
    <AdminDataTable
      caption={t("media.table.caption")}
      columns={columns}
      data={items}
      emptyMessage={t("media.browser.empty")}
      getRowId={(item) => item.id}
      isLoading={isLoading}
      onPageChange={onPageChange}
      onPageSizeChange={onPageSizeChange}
      onRowClick={selectionMode ? onChoose : undefined}
      onSelectionChange={!selectionMode && canManage ? onSelectionChange : undefined}
      pagination={pagination}
      selectedIds={selectedIds}
    />
  );
}
