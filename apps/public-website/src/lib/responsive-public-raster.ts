import { getImageProps } from "next/image";
import {
  isLibraryRasterUrl,
  namedUploadUrl,
  originalUploadPath
} from "@taskedin/shared-types-validation/public-url-sanitizers";

import type { ReadyPublicMedia } from "./public-media";

type Raster = {
  src: string;
  imageRevision?: number;
  mimeType: string;
  width?: number;
};

function optimizerPath({ src, imageRevision, mimeType }: Raster) {
  const original = originalUploadPath(src);
  if (!isLibraryRasterUrl(src, mimeType)) return;
  if (imageRevision === undefined && original.startsWith("/uploads/public-design/")) return src;
  if (!imageRevision || !Number.isSafeInteger(imageRevision) || imageRevision < 1) return;

  // A library edit preserves the original URL. The existing alias rewrite
  // strips the revision label only after Next has keyed its image cache.
  return namedUploadUrl(original, "v-" + imageRevision);
}

// Avoid shipping every configured device width for repeated 22px icons.
// Include the first candidate at or above the limit for high density displays.
function fittedCandidates(srcSet: string, sizes: string, width?: number) {
  const fixed = /^([1-9]\d*)px$/u.exec(sizes);
  const slot = fixed ? Number(fixed[1]) : undefined;
  const limit = Math.min(width ?? Infinity, slot ? 2 * slot : Infinity);
  const selected: string[] = [];
  for (const candidate of srcSet.split(", ")) {
    const pixels = Number(/ (\d+)w$/u.exec(candidate)?.[1]);
    if (!pixels) return srcSet;
    if (pixels >= Math.min(slot ?? 128, limit)) selected.push(candidate);
    if (pixels >= limit) break;
  }
  return selected.join(", ");
}

export function responsiveWebpSource(media: Raster, sizes: string) {
  const src = optimizerPath(media);
  if (!src) return;
  const { srcSet } = getImageProps({ src, alt: "", fill: true, sizes }).props;
  if (!srcSet) return;
  const candidates = fittedCandidates(srcSet, sizes, media.width);
  if (candidates) return { mimeType: "image/webp" as const, srcSet: candidates };
}

export function responsivePublicRaster(media: ReadyPublicMedia, sizes: string): ReadyPublicMedia {
  if (media.sources.length) return media;
  const source = responsiveWebpSource(media, sizes);
  return source ? { ...media, sources: [source] } : media;
}
