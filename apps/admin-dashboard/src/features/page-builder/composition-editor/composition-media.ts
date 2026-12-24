import { resolvePublicMedia, type PublicMedia } from "@taskedin/shared-types-validation";
import { createContext, useMemo, useState } from "react";
import type { MediaFile } from "../../../lib/types";
import { selectedText } from "./section-media-text";
import type { CompositionOwner } from "./types";

export const compositionImageCategories = ["IMAGE", "OG_IMAGE"] as const;
export const compositionMediaCategories = [...compositionImageCategories, "VIDEO"] as const;
export const sectionImageCategories = [...compositionImageCategories, "LOGO", "ICON"] as const;

export function compositionPreviewImage(
  item: MediaFile,
  allowed: readonly MediaFile["category"][] = compositionImageCategories
): PublicMedia | null {
  if (
    item.fileType !== "IMAGE" ||
    !item.mimeType.startsWith("image/") ||
    !allowed.includes(item.category)
  )
    return null;
  return previewMedia(item);
}

export function compositionPreviewMedia(item: MediaFile): PublicMedia | null {
  if (item.fileType !== "VIDEO") return compositionPreviewImage(item);
  if (item.category !== "VIDEO" || !item.mimeType.startsWith("video/")) return null;
  return previewMedia(item);
}

function previewMedia(item: MediaFile) {
  const text = selectedText(item);
  return resolvePublicMedia({
    id: item.id,
    url: item.publicUrl,
    mimeType: item.mimeType,
    ...(item.width && item.height && { width: item.width, height: item.height }),
    altTextAr: text.altTextAr,
    altTextEn: text.altTextEn,
    ...(text.captionAr && { captionAr: text.captionAr }),
    ...(text.captionEn && { captionEn: text.captionEn })
  }).data;
}

type CompositionMedia = {
  media: PublicMedia[];
  previewImage: (item: PublicMedia) => void;
};

export const CompositionMediaContext = createContext<CompositionMedia>({
  media: [],
  previewImage: () => {}
});

// Keep drafts local to the current owner. Only the public projection reaches the iframe.
export function useCompositionMedia(
  owner: CompositionOwner,
  saved: PublicMedia[]
): CompositionMedia {
  const [selection, setSelection] = useState<{ ownerId: string; media: PublicMedia[] }>({
    ownerId: owner.id,
    media: []
  });
  return useMemo(() => {
    const media =
      selection.ownerId === owner.id && selection.media.length
        ? [
            ...saved,
            ...selection.media.filter((item) => !saved.some((entry) => entry.id === item.id))
          ]
        : saved;
    return {
      media,
      previewImage: (image: PublicMedia) =>
        setSelection((current) => ({
          ownerId: owner.id,
          media: [
            ...(current.ownerId === owner.id
              ? current.media.filter((item) => item.id !== image.id)
              : []),
            image
          ]
        }))
    };
  }, [owner.id, saved, selection]);
}
