export const publicMediaMimeTypes = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/svg+xml",
  "video/mp4",
  "video/webm",
  "application/pdf"
] as const;

// A bilingual document shares the 512-ID public media sidecar with other blocks.
// Count assets, not rows, so short rows can be interleaved freely with prose.
export const articleMediaLimit = 200;
export const articleRowSize = 4;

export const publicMediaVariantMimeTypes = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif"
] as const;

export type PublicMediaMimeType = (typeof publicMediaMimeTypes)[number];
export type PublicMediaVariantMimeType = (typeof publicMediaVariantMimeTypes)[number];

const publicMediaMimeTypeSet = new Set<string>(publicMediaMimeTypes);
const publicMediaVariantMimeTypeSet = new Set<string>(publicMediaVariantMimeTypes);

export function isPublicMediaMimeType(value: unknown): value is PublicMediaMimeType {
  return typeof value === "string" && publicMediaMimeTypeSet.has(value);
}

export function isPublicMediaVariantMimeType(value: unknown): value is PublicMediaVariantMimeType {
  return typeof value === "string" && publicMediaVariantMimeTypeSet.has(value);
}

// Section-local editorial copies. URLs, dimensions and formats always come
// from the Media Library, never from the editable section configuration.
const sectionTextLimit = 200;
export type SectionMediaText = {
  id: string;
  altTextAr: string;
  altTextEn: string;
  captionAr: string;
  captionEn: string;
};

export function isSectionMediaText(value: unknown): value is SectionMediaText[] {
  if (!Array.isArray(value) || value.length > sectionTextLimit) return false;
  const seen = new Set<string>();
  return value.every((item) => {
    if (
      !item ||
      typeof item !== "object" ||
      Array.isArray(item) ||
      typeof item.id !== "string" ||
      !/^[a-zA-Z0-9_-]{1,128}$/.test(item.id) ||
      seen.has(item.id) ||
      Object.keys(item).length !== 5
    )
      return false;
    seen.add(item.id);
    return ["altTextAr", "altTextEn", "captionAr", "captionEn"].every(
      (key) =>
        Object.hasOwn(item, key) &&
        typeof item[key] === "string" &&
        item[key].length <= (key.startsWith("alt") ? 500 : 1000) &&
        !/[<>]/.test(item[key])
    );
  });
}
