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
