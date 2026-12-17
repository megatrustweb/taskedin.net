"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { mediaColumns } from "./grid-layout";
import styles from "./media-grid.module.css";
import { formatFileSize, mediaFileTypeFor, mediaFileTypeLabelKey } from "../../lib/media-picker";
import type { MediaFile, PaginationMeta } from "../../lib/types";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { BidiIsolate } from "../bidi-isolate";
import { AdminTablePagination } from "../data-table/admin-data-table";
import { MediaActionsMenu, type MediaItemActions } from "./media-actions-menu";
import { MediaThumbnail } from "./media-thumbnail";

export function MediaGrid({
  actions,
  canManage,
  items,
  onPageChange,
  onPageSizeChange,
  onChoose,
  onSelectPage,
  onSelectionChange,
  pagination,
  allowPageSelection = false,
  selectionMode = false,
  selectedIds
}: Readonly<{
  actions: MediaItemActions;
  canManage: boolean;
  items: MediaFile[];
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  onChoose?: (item: MediaFile) => void;
  onSelectPage?: (items: MediaFile[]) => void;
  onSelectionChange: (ids: Set<string>) => void;
  pagination: PaginationMeta;
  allowPageSelection?: boolean;
  selectionMode?: boolean;
  selectedIds: ReadonlySet<string>;
}>) {
  const { locale, t } = useAdminI18n();
  const gridRef = useRef<HTMLDivElement>(null);
  const [{ width, gap }, setSize] = useState({ width: 0, gap: 12 });
  const hasItems = Boolean(items.length);
  useEffect(() => {
    const element = gridRef.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return;
      const width = Math.floor(entry.contentRect.width);
      const gap = parseFloat(getComputedStyle(element).columnGap) || 0;
      setSize((old) => (old.width === width && old.gap === gap ? old : { width, gap }));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [hasItems]);
  const columns = mediaColumns(pagination.pageSize, width, gap);
  const selectPageRef = useRef<HTMLInputElement>(null);
  const selectedOnPage = items.filter((item) => selectedIds.has(item.id)).length;
  const allOnPageSelected = Boolean(items.length && selectedOnPage === items.length);

  useEffect(() => {
    if (selectPageRef.current) {
      selectPageRef.current.indeterminate = selectedOnPage > 0 && !allOnPageSelected;
    }
  }, [allOnPageSelected, selectedOnPage]);

  function toggle(id: string) {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onSelectionChange(next);
  }

  return (
    <div className="media-grid-shell">
      {allowPageSelection && items.length ? (
        <div className="media-grid-selection">
          <label>
            <input
              aria-label={t("media.actions.selectPageLabel")}
              checked={allOnPageSelected}
              className="admin-table-checkbox"
              onChange={() => onSelectPage?.(items)}
              ref={selectPageRef}
              type="checkbox"
            />
            <span>{t("media.actions.selectPage")}</span>
          </label>
        </div>
      ) : null}
      {items.length ? (
        <div
          ref={gridRef}
          className={`media-grid ${styles.grid}`}
          role="list"
          style={width ? ({ "--media-columns": columns } as CSSProperties) : undefined}
        >
          {items.map((item) => {
            const selected = selectedIds.has(item.id);
            return (
              <article
                className="media-grid-card"
                data-media-id={item.id}
                data-selected={selected || undefined}
                key={item.id}
                onClick={() => {
                  if (selectionMode) onChoose?.(item);
                }}
                onKeyDown={(event) => {
                  if (
                    event.currentTarget !== event.target ||
                    !selectionMode ||
                    (event.key !== "Enter" && event.key !== " ")
                  )
                    return;
                  event.preventDefault();
                  onChoose?.(item);
                }}
                role="listitem"
                tabIndex={selectionMode ? 0 : -1}
              >
                {selectionMode || canManage ? (
                  <label
                    className="media-grid-card__select"
                    onClick={(event) => event.stopPropagation()}
                  >
                    <input
                      aria-label={t("media.actions.select", { name: item.fileName })}
                      checked={selected}
                      className="admin-table-checkbox"
                      onChange={() => {
                        if (selectionMode) onChoose?.(item);
                        else toggle(item.id);
                      }}
                      type="checkbox"
                    />
                  </label>
                ) : null}
                <div
                  className="media-grid-card__actions"
                  onClick={(event) => event.stopPropagation()}
                >
                  <MediaActionsMenu actions={actions} canManage={canManage} item={item} />
                </div>
                <MediaThumbnail item={item} size="grid" />
                <div className="media-grid-card__body">
                  <div className="media-grid-card__title">
                    <strong>
                      <BidiIsolate kind="authored">
                        {(locale === "ar" ? item.titleAr : item.titleEn) ||
                          item.titleEn ||
                          item.titleAr ||
                          item.fileName}
                      </BidiIsolate>
                    </strong>
                    <span>
                      <BidiIsolate kind="technical">{item.fileName}</BidiIsolate>
                    </span>
                  </div>
                  <div className="media-grid-card__meta">
                    <span className="media-file-type-badge" data-file-type={mediaFileTypeFor(item)}>
                      {t(mediaFileTypeLabelKey(mediaFileTypeFor(item)))}
                    </span>
                    <span>
                      <BidiIsolate kind="technical">{formatFileSize(item.fileSize)}</BidiIsolate>
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="media-grid-empty">{t("media.browser.empty")}</div>
      )}
      <AdminTablePagination
        onPageChange={onPageChange}
        onPageSizeChange={onPageSizeChange}
        pagination={pagination}
      />
    </div>
  );
}
