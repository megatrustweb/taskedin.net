"use client";

import { ImageDown, RotateCcw, RotateCw, Scan, ZoomIn, ZoomOut } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { mediaFileTypeFor, resolveMediaUrl } from "../../lib/media-picker";
import type { MediaFile } from "../../lib/types";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { TableIconButton } from "../data-table/admin-data-table";
import { Button } from "../ui";
import { canEditMediaImage } from "./media-actions-menu";
import { MediaDialog } from "./media-dialog";

export function MediaViewerDialog({
  item,
  onClose,
  onEditImage
}: Readonly<{
  item: MediaFile | null;
  onClose: () => void;
  onEditImage?: (item: MediaFile) => void;
}>) {
  const { locale, t } = useAdminI18n();
  const dragRef = useRef<{ pointerId: number; x: number; y: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  useEffect(() => {
    setZoom(1);
    setRotation(0);
    setOffset({ x: 0, y: 0 });
  }, [item]);

  const reset = () => {
    setZoom(1);
    setRotation(0);
    setOffset({ x: 0, y: 0 });
  };

  function pointerDown(event: PointerEvent<HTMLDivElement>) {
    if (zoom <= 1) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
  }

  function pointerMove(event: PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const deltaX = event.clientX - drag.x;
    const deltaY = event.clientY - drag.y;
    dragRef.current = { ...drag, x: event.clientX, y: event.clientY };
    setOffset((current) => ({ x: current.x + deltaX, y: current.y + deltaY }));
  }

  const fileType = item ? mediaFileTypeFor(item) : "DOCUMENT";
  const url = item ? resolveMediaUrl(item) : "";

  return (
    <MediaDialog
      description={item ? t("media.viewer.description", { name: item.fileName }) : undefined}
      onClose={onClose}
      open={Boolean(item)}
      size="viewer"
      title={t("media.viewer.title")}
    >
      {item ? (
        <div className="media-viewer">
          <div className="media-viewer__toolbar">
            {url && fileType === "IMAGE" ? (
              <>
                <TableIconButton
                  disabled={zoom <= 0.5}
                  icon={<ZoomOut aria-hidden="true" size={18} />}
                  label={t("media.viewer.zoomOut")}
                  onClick={() => setZoom((current) => Math.max(0.5, current - 0.25))}
                />
                <span>{Math.round(zoom * 100)}%</span>
                <TableIconButton
                  disabled={zoom >= 4}
                  icon={<ZoomIn aria-hidden="true" size={18} />}
                  label={t("media.viewer.zoomIn")}
                  onClick={() => setZoom((current) => Math.min(4, current + 0.25))}
                />
                <TableIconButton
                  icon={<RotateCcw aria-hidden="true" size={18} />}
                  label={t("media.viewer.rotateLeft")}
                  onClick={() => setRotation((current) => current - 90)}
                />
                <TableIconButton
                  icon={<RotateCw aria-hidden="true" size={18} />}
                  label={t("media.viewer.rotateRight")}
                  onClick={() => setRotation((current) => current + 90)}
                />
                <TableIconButton
                  icon={<Scan aria-hidden="true" size={18} />}
                  label={t("media.viewer.reset")}
                  onClick={reset}
                />
              </>
            ) : null}
            {onEditImage && canEditMediaImage(item) ? (
              <Button
                onClick={() => {
                  onClose();
                  onEditImage(item);
                }}
                type="button"
              >
                <ImageDown aria-hidden="true" size={17} /> {t("media.actions.editImage")}
              </Button>
            ) : null}
          </div>
          <div
            className={`media-viewer__stage${zoom > 1 ? " is-draggable" : ""}`}
            onPointerCancel={() => (dragRef.current = null)}
            onPointerDown={pointerDown}
            onPointerMove={pointerMove}
            onPointerUp={() => (dragRef.current = null)}
          >
            {!url ? (
              <div className="media-viewer__document">
                <p>{t("media.viewer.noFile")}</p>
              </div>
            ) : fileType === "IMAGE" ? (
              <img
                alt={
                  (locale === "ar"
                    ? item.altTextAr || item.titleAr
                    : item.altTextEn || item.titleEn) ||
                  item.altTextEn ||
                  item.altTextAr ||
                  item.titleEn ||
                  item.titleAr ||
                  item.fileName
                }
                draggable={false}
                src={url}
                style={{
                  transform: `translate(${offset.x}px, ${offset.y}px) rotate(${rotation}deg) scale(${zoom})`
                }}
              />
            ) : fileType === "VIDEO" ? (
              <video controls src={url} />
            ) : item.mimeType === "application/pdf" ? (
              <iframe src={url} title={item.fileName} />
            ) : (
              <div className="media-viewer__document">
                <p>{t("media.viewer.downloadOnly")}</p>
                <a className="button" download={item.fileName} href={url}>
                  {t("media.actions.download")}
                </a>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </MediaDialog>
  );
}
