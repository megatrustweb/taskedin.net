import {
  isLocalizedImages,
  localizedImageSource,
  type LocalizedImage
} from "@taskedin/shared-types-validation";
import type { SectionEditorValue } from "./types";

export type ImageChange = { path: readonly string[]; entry?: LocalizedImage };

function samePath(first: readonly string[], second: readonly string[]) {
  return first.length === second.length && first.every((key, index) => second[index] === key);
}

export function imageForField(config: SectionEditorValue["config"], path: readonly string[]) {
  const images = config.localizedImages;
  const current = isLocalizedImages(images) && images.find((entry) => samePath(entry.path, path));
  if (current) return current;
  // Split Hero stored its overrides next to the shared media. Upgrade only this field on edit.
  if (!samePath(path, ["mediaId"])) return;
  const { mediaIdEn, mediaIdAr, mediaId } = config;
  if (!mediaIdEn && !mediaIdAr) return;
  const fallback = typeof mediaId === "string" && mediaId;
  return {
    path: ["mediaId"],
    ...(fallback ? { mediaIdEn: fallback, mediaIdAr: fallback } : {}),
    ...(typeof mediaIdEn === "string" && mediaIdEn ? { mediaIdEn } : {}),
    ...(typeof mediaIdAr === "string" && mediaIdAr ? { mediaIdAr } : {})
  };
}

export function updateImage(entry: LocalizedImage, language: "ar" | "en", mediaId: string) {
  const key = language === "ar" ? "mediaIdAr" : "mediaIdEn";
  const next = { ...entry };
  if (mediaId) next[key] = mediaId;
  else delete next[key];
  return next;
}

export function withImageChange(
  previous: SectionEditorValue,
  next: SectionEditorValue,
  change?: ImageChange
): SectionEditorValue {
  const images = next.config.localizedImages;
  const entries = isLocalizedImages(images) ? images : [];
  if (!change && !entries.length) return next;
  const remaining = entries.filter(({ path }) => {
    if (change && samePath(path, change.path)) return false;
    // Changing the card's source, resetting its icon or removing the item must also
    // release its image references. A reorder keeps the same id and shared image.
    return (
      localizedImageSource(next.config, next.contentEn, path) ===
      localizedImageSource(previous.config, previous.contentEn, path)
    );
  });
  if (!change && remaining.length === entries.length) return next;
  if (change?.entry) remaining.push(change.entry);
  const config = { ...next.config };
  if (change && samePath(change.path, ["mediaId"])) {
    delete config.mediaIdAr;
    delete config.mediaIdEn;
  }
  if (remaining.length) config.localizedImages = remaining;
  else delete config.localizedImages;
  return { ...next, config };
}
