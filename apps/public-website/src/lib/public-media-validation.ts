import type { PublicMedia, PublicMediaVariant } from "@taskedin/shared-types-validation";
import {
  isPublicMediaMimeType,
  isPublicMediaVariantMimeType
} from "@taskedin/shared-types-validation/public-media-values";
import { sanitizePublicCanonicalUrl } from "@taskedin/shared-types-validation/public-url-sanitizers";

const publicMediaIdPattern = /^[A-Za-z0-9_-]+$/;

function plainRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function hasOnlyKeys(record: Record<string, unknown>, keys: readonly string[]) {
  const allowed = new Set(keys);
  return Object.keys(record).every((key) => allowed.has(key));
}

function validInteger(value: unknown, minimum: number, maximum: number) {
  return Number.isInteger(value) && Number(value) >= minimum && Number(value) <= maximum;
}

export function parsePublicMediaVariant(value: unknown): PublicMediaVariant | null {
  const record = plainRecord(value);
  if (!record || !hasOnlyKeys(record, ["height", "mimeType", "url", "width"])) return null;
  if (!isPublicMediaVariantMimeType(record.mimeType)) return null;
  const url = sanitizePublicCanonicalUrl(record.url);
  if (!url || !validInteger(record.width, 64, 3_840) || !validInteger(record.height, 1, 3_840)) {
    return null;
  }
  return {
    height: Number(record.height),
    mimeType: record.mimeType,
    url,
    width: Number(record.width)
  };
}

function safeAltText(value: unknown): value is string {
  return typeof value === "string" && value.length <= 500 && !/[<>]/.test(value);
}

export function parsePublicMedia(value: unknown): PublicMedia | null {
  const record = plainRecord(value);
  if (
    !record ||
    !hasOnlyKeys(record, [
      "altTextAr",
      "altTextEn",
      "captionAr",
      "captionEn",
      "focalPoint",
      "height",
      "id",
      "imageRevision",
      "mimeType",
      "url",
      "variants",
      "width"
    ]) ||
    typeof record.id !== "string" ||
    record.id.length < 1 ||
    record.id.length > 128 ||
    !publicMediaIdPattern.test(record.id) ||
    !isPublicMediaMimeType(record.mimeType) ||
    !safeAltText(record.altTextAr) ||
    !safeAltText(record.altTextEn) ||
    [record.captionAr, record.captionEn].some(
      (text) =>
        text !== undefined && (typeof text !== "string" || text.length > 1000 || /[<>]/.test(text))
    )
  ) {
    return null;
  }
  const url = sanitizePublicCanonicalUrl(record.url);
  if (!url) return null;

  const revision = record.imageRevision;
  if (revision !== undefined && !validInteger(revision, 1, Number.MAX_SAFE_INTEGER)) return null;

  const hasWidth = record.width !== undefined;
  const hasHeight = record.height !== undefined;
  if (hasWidth !== hasHeight) return null;
  if (
    hasWidth &&
    (!validInteger(record.width, 1, 16_384) || !validInteger(record.height, 1, 16_384))
  ) {
    return null;
  }

  const focalPoint = record.focalPoint === undefined ? null : plainRecord(record.focalPoint);
  if (
    record.focalPoint !== undefined &&
    (!focalPoint ||
      !hasOnlyKeys(focalPoint, ["x", "y"]) ||
      typeof focalPoint.x !== "number" ||
      !Number.isFinite(focalPoint.x) ||
      focalPoint.x < 0 ||
      focalPoint.x > 1 ||
      typeof focalPoint.y !== "number" ||
      !Number.isFinite(focalPoint.y) ||
      focalPoint.y < 0 ||
      focalPoint.y > 1)
  ) {
    return null;
  }

  const rawVariants = record.variants ?? [];
  if (!Array.isArray(rawVariants) || rawVariants.length > 10) return null;
  const variants = rawVariants.map(parsePublicMediaVariant);
  if (variants.some((variant) => variant === null)) return null;

  return {
    altTextAr: record.altTextAr,
    altTextEn: record.altTextEn,
    ...(typeof record.captionAr === "string" && { captionAr: record.captionAr }),
    ...(typeof record.captionEn === "string" && { captionEn: record.captionEn }),
    ...(focalPoint ? { focalPoint: { x: focalPoint.x as number, y: focalPoint.y as number } } : {}),
    ...(hasWidth ? { height: Number(record.height), width: Number(record.width) } : {}),
    id: record.id,
    ...(typeof revision === "number" && { imageRevision: revision }),
    mimeType: record.mimeType,
    url,
    variants: variants as PublicMediaVariant[]
  };
}
