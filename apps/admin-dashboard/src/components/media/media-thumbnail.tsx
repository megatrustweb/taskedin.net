"use client";

import { FileText, ImageOff, Video } from "lucide-react";
import { useState } from "react";
import { mediaFileTypeFor, resolveMediaUrl } from "../../lib/media-picker";
import type { MediaFile } from "../../lib/types";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";

export function MediaThumbnail({
  item,
  size = "table"
}: Readonly<{ item: MediaFile; size?: "table" | "grid" | "detail" }>) {
  const { locale, t } = useAdminI18n();
  const [failed, setFailed] = useState(false);
  const fileType = mediaFileTypeFor(item);
  const url = resolveMediaUrl(item);
  const unavailable = !url || failed;
  const label =
    (locale === "ar" ? item.altTextAr || item.titleAr : item.altTextEn || item.titleEn) ||
    item.altTextEn ||
    item.altTextAr ||
    item.titleEn ||
    item.titleAr ||
    item.fileName;

  return (
    <div
      className={`media-thumbnail media-thumbnail--${size}`}
      data-orientation={
        item.width && item.height
          ? item.height > item.width
            ? "portrait"
            : "landscape"
          : undefined
      }
    >
      {fileType === "IMAGE" && !unavailable ? (
        <img alt={label} loading="lazy" onError={() => setFailed(true)} src={url} />
      ) : null}
      {fileType === "VIDEO" && !unavailable ? (
        <video
          aria-label={t("media.thumbnail.videoPreview", { name: label })}
          muted
          onError={() => setFailed(true)}
          preload="metadata"
          src={url}
        />
      ) : null}
      {fileType === "IMAGE" && unavailable ? (
        <ImageOff aria-hidden="true" size={size === "grid" ? 32 : 22} />
      ) : null}
      {fileType === "VIDEO" && unavailable ? <Video aria-hidden="true" size={26} /> : null}
      {fileType === "DOCUMENT" ? (
        <FileText aria-hidden="true" size={size === "grid" ? 36 : 24} />
      ) : null}
    </div>
  );
}
