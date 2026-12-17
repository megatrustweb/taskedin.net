"use client";

import { Check, Images, UploadCloud } from "lucide-react";
import { useEffect, useState } from "react";
import type { MediaFile } from "../../lib/types";
import type { MediaCategory } from "../../lib/media-picker";
import { useAuth } from "../../lib/auth-context";
import { hasPermission } from "../../lib/rbac";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { MediaBrowser } from "./media-browser";
import { MediaDialog } from "./media-dialog";
import { MediaUploadPanel } from "./media-upload-panel";

type MediaDialogTab = "library" | "upload";
const emptySelection: readonly MediaFile[] = [];

export function MediaLibraryDialog({
  allowedCategories,
  initialTab = "library",
  initialSelectedItems = emptySelection,
  multiple = false,
  onClose,
  onSelect,
  onSelectMany,
  open
}: Readonly<{
  allowedCategories?: readonly MediaCategory[];
  initialTab?: MediaDialogTab;
  initialSelectedItems?: readonly MediaFile[];
  multiple?: boolean;
  onClose: () => void;
  onSelect?: (item: MediaFile) => void;
  onSelectMany?: (items: MediaFile[]) => void;
  open: boolean;
}>) {
  const i18n = useAdminI18n();
  const { t } = i18n;
  const { staff } = useAuth();
  const canWrite = hasPermission(staff, "media.write");
  const [tab, setTab] = useState<MediaDialogTab>(initialTab);
  const [refreshSignal, setRefreshSignal] = useState(0);
  const [selectedItems, setSelectedItems] = useState<MediaFile[]>([]);
  const [focusRequest, setFocusRequest] = useState<{ id: string; token: number } | null>(null);
  const [focusIndex, setFocusIndex] = useState(0);
  const selectionEnabled = Boolean(onSelect || onSelectMany);

  useEffect(() => {
    if (!open) return;
    setTab(initialTab === "upload" && !canWrite ? "library" : initialTab);
    setSelectedItems([...initialSelectedItems]);
    setFocusRequest(null);
    setFocusIndex(0);
  }, [canWrite, initialSelectedItems, initialTab, open]);

  function commitSelection() {
    if (!selectedItems.length) return;
    if (multiple) onSelectMany?.(selectedItems);
    else if (selectedItems[0]) onSelect?.(selectedItems[0]);
    onClose();
  }

  function focusNextSelected() {
    if (!selectedItems.length) return;
    const index = focusIndex % selectedItems.length;
    const item = selectedItems[index];
    if (!item) return;
    setFocusRequest({ id: item.id, token: Date.now() });
    setFocusIndex((index + 1) % selectedItems.length);
  }

  return (
    <MediaDialog
      description={t("media.dialog.description")}
      onClose={onClose}
      open={open}
      size="wide"
      title={onSelect ? t("media.actions.choose") : t("media.page.title")}
    >
      <div className="media-library-dialog-tabs" role="tablist" aria-label={t("media.dialog.mode")}>
        <button
          aria-selected={tab === "library"}
          onClick={() => setTab("library")}
          role="tab"
          type="button"
        >
          <Images aria-hidden="true" size={18} />
          {t("media.dialog.tab.library")}
        </button>
        {canWrite ? (
          <button
            aria-selected={tab === "upload"}
            onClick={() => setTab("upload")}
            role="tab"
            type="button"
          >
            <UploadCloud aria-hidden="true" size={18} />
            {t("media.dialog.tab.upload")}
          </button>
        ) : null}
      </div>
      {tab === "library" ? (
        <MediaBrowser
          allowedCategories={allowedCategories}
          focusRequest={focusRequest}
          multipleSelection={multiple}
          onSelectedItemsChange={setSelectedItems}
          refreshSignal={refreshSignal}
          selectedItems={selectedItems}
          selectionMode={selectionEnabled}
        />
      ) : canWrite ? (
        <MediaUploadPanel
          onUploadComplete={(items) => {
            setRefreshSignal((current) => current + 1);
            if (selectionEnabled) setSelectedItems(multiple ? items : items.slice(-1));
            setTab("library");
          }}
        />
      ) : null}
      {tab === "library" && selectionEnabled && selectedItems.length ? (
        <div className="media-chooser-confirm" aria-live="polite">
          <button
            className="media-chooser-selection-jump"
            onClick={focusNextSelected}
            type="button"
          >
            {i18n.plural("media.selection.count", selectedItems.length)}
          </button>
          <button className="button" onClick={commitSelection} type="button">
            <Check aria-hidden="true" size={18} />
            {multiple ? t("media.actions.addSelected") : t("media.actions.useSelected")}
          </button>
        </div>
      ) : null}
    </MediaDialog>
  );
}
