"use client";

import { Copy, Download, Eye, ImageDown, MoreHorizontal, Move, Pencil, Trash2 } from "lucide-react";
import { createPortal } from "react-dom";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { mediaFileTypeFor, resolveMediaUrl } from "../../lib/media-picker";
import type { MediaFile } from "../../lib/types";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { TableIconButton } from "../data-table/admin-data-table";

const editableImageTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/tiff"
]);

export function canEditMediaImage(item: MediaFile) {
  return (
    Boolean(item.publicUrl) &&
    mediaFileTypeFor(item) === "IMAGE" &&
    editableImageTypes.has(item.mimeType)
  );
}

export interface MediaItemActions {
  onDelete: (item: MediaFile) => void;
  onEdit: (item: MediaFile) => void;
  onEditImage: (item: MediaFile) => void;
  onMove: (item: MediaFile) => void;
  onView: (item: MediaFile) => void;
}

export function MediaActionsMenu({
  actions,
  canManage,
  item
}: Readonly<{
  actions: MediaItemActions;
  canManage: boolean;
  item: MediaFile;
}>) {
  const { t } = useAdminI18n();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ left: 0, top: 0, ready: false });
  const url = resolveMediaUrl(item);

  useLayoutEffect(() => {
    if (!open || !triggerRef.current || !menuRef.current) return;
    const trigger = triggerRef.current.getBoundingClientRect();
    const menu = menuRef.current.getBoundingClientRect();
    const left = Math.max(
      8,
      Math.min(trigger.right - menu.width, window.innerWidth - menu.width - 8)
    );
    const roomBelow = window.innerHeight - trigger.bottom;
    const top = roomBelow >= menu.height + 8 ? trigger.bottom + 6 : trigger.top - menu.height - 6;
    setPosition({ left, top: Math.max(8, top), ready: true });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const close = (event: Event) => {
      if (
        event instanceof PointerEvent &&
        event.target instanceof Node &&
        (menuRef.current?.contains(event.target) || triggerRef.current?.contains(event.target))
      ) {
        return;
      }
      setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", close);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);
    window.addEventListener("keydown", escape, true);
    return () => {
      document.removeEventListener("pointerdown", close);
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("keydown", escape, true);
    };
  }, [open]);

  const invoke = (action: () => void) => {
    setOpen(false);
    action();
  };

  return (
    <>
      <TableIconButton
        aria-expanded={open}
        aria-haspopup="menu"
        icon={<MoreHorizontal aria-hidden="true" size={18} />}
        label={t("media.actions.actionsFor", { name: item.fileName })}
        onClick={() => setOpen((current) => !current)}
        ref={triggerRef}
      />
      {open && typeof document !== "undefined"
        ? createPortal(
            <div
              aria-label={t("media.actions.actionsFor", { name: item.fileName })}
              className="media-actions-menu"
              data-ready={position.ready}
              ref={menuRef}
              role="menu"
              style={{ left: position.left, top: position.top }}
            >
              <button
                disabled={!url}
                onClick={() => invoke(() => actions.onView(item))}
                role="menuitem"
                type="button"
              >
                <Eye aria-hidden="true" size={17} /> {t("media.actions.view")}
              </button>
              {canManage ? (
                <>
                  <button
                    onClick={() => invoke(() => actions.onEdit(item))}
                    role="menuitem"
                    type="button"
                  >
                    <Pencil aria-hidden="true" size={17} /> {t("media.actions.editDetails")}
                  </button>
                  {mediaFileTypeFor(item) === "IMAGE" ? (
                    <button
                      disabled={!canEditMediaImage(item)}
                      onClick={() => invoke(() => actions.onEditImage(item))}
                      role="menuitem"
                      type="button"
                    >
                      <ImageDown aria-hidden="true" size={17} />
                      <span>
                        {t("media.actions.editImage")}
                        {!url ? (
                          <small>{t("media.picker.fileUnavailable")}</small>
                        ) : !canEditMediaImage(item) ? (
                          <small>{t("media.picker.formatNotEditable")}</small>
                        ) : null}
                      </span>
                    </button>
                  ) : null}
                  <button
                    onClick={() => invoke(() => actions.onMove(item))}
                    role="menuitem"
                    type="button"
                  >
                    <Move aria-hidden="true" size={17} /> {t("media.actions.move")}
                  </button>
                </>
              ) : null}
              <button
                disabled={!url}
                onClick={() => invoke(() => void navigator.clipboard.writeText(url))}
                role="menuitem"
                type="button"
              >
                <Copy aria-hidden="true" size={17} /> {t("media.actions.copyUrl")}
              </button>
              {url ? (
                <a
                  download={item.fileName}
                  href={url}
                  onClick={() => setOpen(false)}
                  role="menuitem"
                >
                  <Download aria-hidden="true" size={17} /> {t("media.actions.download")}
                </a>
              ) : null}
              {canManage ? (
                <button
                  className="danger"
                  onClick={() => invoke(() => actions.onDelete(item))}
                  role="menuitem"
                  type="button"
                >
                  <Trash2 aria-hidden="true" size={17} /> {t("media.actions.delete")}
                </button>
              ) : null}
            </div>,
            document.body
          )
        : null}
    </>
  );
}
