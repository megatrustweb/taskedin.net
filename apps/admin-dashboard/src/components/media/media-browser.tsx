"use client";

import { Move, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import type { MediaFile } from "../../lib/types";
import { useAuth } from "../../lib/auth-context";
import { hasPermission } from "../../lib/rbac";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { BulkActionBar } from "../data-table/admin-data-table";
import { Button } from "../ui";
import type { MediaItemActions } from "./media-actions-menu";
import { MediaGrid } from "./media-grid";
import { MediaImageEditorDialog } from "./media-image-editor-dialog";
import { MediaMetadataDialog } from "./media-metadata-dialog";
import { MediaTable } from "./media-table";
import { MediaViewerDialog } from "./media-viewer-dialog";
import { MediaFilters } from "./media-filters";
import { FolderSidebar, MediaResultsHeading } from "./media-browser-controls";
import { MediaFileDialogs } from "./media-file-dialogs";
import { MediaFolderDialogs } from "./media-folder-dialogs";
import { useMediaCommands } from "./use-media-commands";
import { useMediaListing, type MediaFocusRequest } from "./use-media-listing";

type ImageEditorSource = "details" | "preview" | null;

/** Share the library between the management page and controlled single/multiple pickers. */
export function MediaBrowser({
  allowedCategories,
  focusRequest,
  multipleSelection = false,
  onChoose,
  onSelectedItemsChange,
  refreshSignal = 0,
  selectedItems: chosenItems = [],
  selectionMode = false
}: Readonly<{
  allowedCategories?: readonly string[];
  focusRequest?: MediaFocusRequest | null;
  multipleSelection?: boolean;
  onChoose?: (item: MediaFile) => void;
  onSelectedItemsChange?: (items: MediaFile[]) => void;
  refreshSignal?: number;
  selectedItems?: readonly MediaFile[];
  selectionMode?: boolean;
}>) {
  const { staff } = useAuth();
  const { t } = useAdminI18n();
  const canWrite = hasPermission(staff, "media.write");
  const listing = useMediaListing({ allowedCategories, focusRequest, refreshSignal });
  const {
    browserRef,
    items,
    folders,
    foldersCollapsed,
    view,
    isLoading,
    pagination,
    setPage,
    setPageSize,
    selectedIds,
    setSelectedIds,
    reload
  } = listing;
  const commands = useMediaCommands(listing, (deleteItems) => {
    if (selectionMode) {
      const deletedIds = new Set(deleteItems.map((item) => item.id));
      onSelectedItemsChange?.(chosenItems.filter((item) => !deletedIds.has(item.id)));
    }
  });
  const { openMediaMove, setDeleteItems } = commands.files;
  const [editing, setEditing] = useState<MediaFile | null>(null);
  const [viewing, setViewing] = useState<MediaFile | null>(null);
  const [editingImage, setEditingImage] = useState<MediaFile | null>(null);
  const [imageEditorSource, setImageEditorSource] = useState<ImageEditorSource>(null);
  const chosenIds = useMemo(() => new Set(chosenItems.map((item) => item.id)), [chosenItems]);
  const visibleSelectedIds = selectionMode ? chosenIds : selectedIds;

  function chooseItem(item: MediaFile) {
    if (!selectionMode) {
      onChoose?.(item);
      return;
    }
    const selected = chosenIds.has(item.id);
    const next = multipleSelection
      ? selected
        ? chosenItems.filter((candidate) => candidate.id !== item.id)
        : [...chosenItems, item]
      : selected
        ? []
        : [item];
    onSelectedItemsChange?.([...next]);
  }

  function chooseVisibleItems(visibleItems: MediaFile[]) {
    if (selectionMode) {
      if (!multipleSelection) return;
      const visibleIds = new Set(visibleItems.map((item) => item.id));
      const allSelected = visibleItems.every((item) => chosenIds.has(item.id));
      const next = allSelected
        ? chosenItems.filter((item) => !visibleIds.has(item.id))
        : [...chosenItems, ...visibleItems.filter((item) => !chosenIds.has(item.id))];
      onSelectedItemsChange?.(next);
      return;
    }
    const allSelected = visibleItems.every((item) => selectedIds.has(item.id));
    setSelectedIds((current) => {
      const next = new Set(current);
      for (const item of visibleItems) {
        if (allSelected) next.delete(item.id);
        else next.add(item.id);
      }
      return next;
    });
  }

  const selectedItems = items.filter((item) => selectedIds.has(item.id));
  const mediaActions: MediaItemActions = {
    onDelete: (item) => setDeleteItems([item]),
    onEdit: setEditing,
    onEditImage: (item) => {
      setImageEditorSource(null);
      setEditingImage(item);
    },
    onMove: (item) => openMediaMove([item]),
    onView: setViewing
  };

  return (
    <div className="media-browser" ref={browserRef}>
      <MediaFilters listing={listing} />
      <div className="media-library-layout" data-folders-collapsed={foldersCollapsed || undefined}>
        <FolderSidebar listing={listing} commands={commands.folders} canWrite={canWrite} />
        <section className="media-results-panel" aria-busy={isLoading}>
          <MediaResultsHeading listing={listing} commands={commands.folders} canWrite={canWrite} />
          {view === "table" ? (
            <MediaTable
              actions={mediaActions}
              canManage={canWrite}
              isLoading={isLoading}
              items={items}
              onPageChange={setPage}
              onPageSizeChange={(next) => {
                setPageSize(next);
                setPage(1);
              }}
              onSelectionChange={setSelectedIds}
              onChoose={chooseItem}
              pagination={pagination}
              selectedIds={visibleSelectedIds}
              selectionMode={selectionMode}
            />
          ) : (
            <MediaGrid
              actions={mediaActions}
              allowPageSelection={
                (!selectionMode && canWrite) || (selectionMode && multipleSelection)
              }
              canManage={canWrite}
              items={items}
              onChoose={chooseItem}
              onPageChange={setPage}
              onPageSizeChange={(next) => {
                setPageSize(next);
                setPage(1);
              }}
              onSelectPage={chooseVisibleItems}
              onSelectionChange={setSelectedIds}
              pagination={pagination}
              selectedIds={visibleSelectedIds}
              selectionMode={selectionMode}
            />
          )}
        </section>
      </div>

      {!selectionMode && canWrite ? (
        <BulkActionBar count={selectedIds.size} onClear={() => setSelectedIds(new Set())}>
          <Button onClick={() => openMediaMove(selectedItems)} type="button" variant="secondary">
            <Move aria-hidden="true" size={17} /> {t("media.actions.move")}
          </Button>
          <Button onClick={() => setDeleteItems(selectedItems)} type="button" variant="danger">
            <Trash2 aria-hidden="true" size={17} /> {t("media.actions.delete")}
          </Button>
        </BulkActionBar>
      ) : null}

      <MediaMetadataDialog
        folders={folders}
        item={editing}
        onClose={() => setEditing(null)}
        onEditImage={(item) => {
          setImageEditorSource("details");
          setEditingImage(item);
        }}
        onSaved={reload}
        onView={setViewing}
      />
      <MediaViewerDialog
        item={viewing}
        onClose={() => setViewing(null)}
        onEditImage={
          canWrite
            ? (item) => {
                setImageEditorSource("preview");
                setEditingImage(item);
              }
            : undefined
        }
      />
      <MediaImageEditorDialog
        backLabel={
          imageEditorSource === "details"
            ? t("media.editor.backDetails")
            : t("media.editor.backPreview")
        }
        item={editingImage}
        onBack={
          imageEditorSource && editingImage
            ? () => {
                if (imageEditorSource === "details") setEditing(editingImage);
                else setViewing(editingImage);
                setEditingImage(null);
                setImageEditorSource(null);
              }
            : undefined
        }
        onClose={() => {
          setEditingImage(null);
          setImageEditorSource(null);
        }}
        onSaved={reload}
      />
      <MediaFileDialogs folders={folders} commands={commands} />
      <MediaFolderDialogs folders={folders} commands={commands} />
    </div>
  );
}
