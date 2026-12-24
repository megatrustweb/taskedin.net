import {
  isLibraryRasterUrl,
  namedUploadUrl,
  publicMediaSchema,
  publicMediaVariantSchema,
  retiredHeroMediaFields,
  type PublicMedia
} from "@taskedin/shared-types-validation";

const publicMediaIdPattern = /^[A-Za-z0-9_-]{1,128}$/;

export const mediaSelect = () =>
  ({
    id: true,
    fileName: true,
    publicUrl: true,
    mimeType: true,
    width: true,
    height: true,
    altTextAr: true,
    altTextEn: true,
    captionAr: true,
    captionEn: true,
    metadata: true,
    updatedAt: true,
    deletedAt: true
  }) as const;
const maximumTraversalDepth = 32;
const ignoredPropertyNames = new Set([
  "__proto__",
  "prototype",
  "constructor",
  "mediaText",
  ...retiredHeroMediaFields.filter((key) => key !== "backgroundMediaId")
]);

export const MAX_PUBLIC_MEDIA_IDS = 512;
export const MAX_PUBLIC_MEDIA_INSPECTED_VALUES = 4_096;

function isPublicMediaId(value: unknown): value is string {
  return typeof value === "string" && publicMediaIdPattern.test(value);
}

function isSingleMediaProperty(key: string) {
  return key.endsWith("MediaId") || key === "mediaId" || key === "mediaIdAr" || key === "mediaIdEn";
}

function dataPropertyValue(value: object, key: string): unknown {
  const descriptor = Object.getOwnPropertyDescriptor(value, key);
  return descriptor && "value" in descriptor ? descriptor.value : undefined;
}

export function collectPublicMediaIds(
  value: unknown,
  knownBrandingIds: readonly unknown[] = []
): string[] {
  const result: string[] = [];
  const collected = new Set<string>();
  const visited = new WeakSet<object>();
  let inspectedValueCount = 0;

  const consumeInspection = () => {
    if (inspectedValueCount >= MAX_PUBLIC_MEDIA_INSPECTED_VALUES) return false;
    inspectedValueCount += 1;
    return true;
  };

  const add = (candidate: unknown) => {
    if (
      result.length < MAX_PUBLIC_MEDIA_IDS &&
      isPublicMediaId(candidate) &&
      !collected.has(candidate)
    ) {
      collected.add(candidate);
      result.push(candidate);
    }
  };

  for (const brandingId of knownBrandingIds) {
    if (!consumeInspection()) break;
    add(brandingId);
    if (result.length >= MAX_PUBLIC_MEDIA_IDS) break;
  }

  const visit = (current: unknown, depth: number, inspectionConsumed = false): void => {
    if (!inspectionConsumed && !consumeInspection()) return;
    if (
      current === null ||
      typeof current !== "object" ||
      depth > maximumTraversalDepth ||
      visited.has(current) ||
      result.length >= MAX_PUBLIC_MEDIA_IDS
    ) {
      return;
    }

    visited.add(current);
    for (const key of Object.keys(current)) {
      if (result.length >= MAX_PUBLIC_MEDIA_IDS || !consumeInspection()) return;
      if (ignoredPropertyNames.has(key)) continue;
      // Other blocks still use their background media, including file downloads.
      if (key === "backgroundMediaId") {
        const style = dataPropertyValue(current, "presentation");
        if (
          style &&
          typeof style === "object" &&
          dataPropertyValue(style, "preset") === "homeHeroV2"
        )
          continue;
      }
      const child = dataPropertyValue(current, key);
      if (key.endsWith("MediaIds")) {
        if (Array.isArray(child)) {
          for (const candidate of child) {
            if (!consumeInspection()) return;
            add(candidate);
            if (result.length >= MAX_PUBLIC_MEDIA_IDS) return;
          }
        }
        continue;
      }
      if (isSingleMediaProperty(key)) {
        add(child);
        continue;
      }
      visit(child, depth + 1, true);
    }
  };

  visit(value, 0);
  return result;
}

function isValidDimension(value: unknown): value is number {
  return Number.isInteger(value) && Number(value) >= 1 && Number(value) <= 16_384;
}

function metadataValue(metadata: unknown, key: string): unknown {
  if (metadata === null || typeof metadata !== "object" || Array.isArray(metadata)) {
    return undefined;
  }
  return dataPropertyValue(metadata, key);
}

export function toPublicMedia(row: unknown): PublicMedia | null {
  if (row === null || typeof row !== "object" || Array.isArray(row)) return null;

  const record = row as Record<string, unknown>;
  if (record.deletedAt !== null && record.deletedAt !== undefined) return null;

  const projected: Record<string, unknown> = {
    id: record.id,
    url:
      typeof record.publicUrl === "string"
        ? namedUploadUrl(record.publicUrl, record.fileName)
        : record.publicUrl,
    mimeType: record.mimeType,
    altTextAr: typeof record.altTextAr === "string" ? record.altTextAr : "",
    altTextEn: typeof record.altTextEn === "string" ? record.altTextEn : "",
    variants: []
  };

  for (const key of ["captionAr", "captionEn"] as const) {
    const caption = record[key];
    if (
      typeof caption === "string" &&
      caption.trim() &&
      caption.length <= 1000 &&
      !/[<>]/.test(caption)
    )
      projected[key] = caption.trim();
  }

  if (isValidDimension(record.width) && isValidDimension(record.height)) {
    projected.width = record.width;
    projected.height = record.height;
  }

  const base = publicMediaSchema.safeParse(projected);
  if (!base.success) return null;

  const focalPoint = metadataValue(record.metadata, "focalPoint");
  if (focalPoint !== undefined) {
    const parsedWithFocalPoint = publicMediaSchema.safeParse({
      ...base.data,
      focalPoint
    });
    if (parsedWithFocalPoint.success) projected.focalPoint = parsedWithFocalPoint.data.focalPoint;
  }

  const variants = metadataValue(record.metadata, "variants");
  const publicVariants = (Array.isArray(variants) ? variants : [])
    .map((variant) => publicMediaVariantSchema.safeParse(variant))
    .filter((parsed) => parsed.success)
    .slice(0, 10)
    .map(({ data }) => ({ ...data, url: namedUploadUrl(data.url, record.fileName, data.width) }));
  projected.variants = publicVariants;

  // In-place edits retain the original URL. Only locally optimized copies need a cache revision.
  const updatedAt = dataPropertyValue(record, "updatedAt");
  if (
    !publicVariants.length &&
    updatedAt instanceof Date &&
    isLibraryRasterUrl(base.data.url, base.data.mimeType)
  ) {
    const revision = updatedAt.getTime();
    if (Number.isSafeInteger(revision) && revision > 0) projected.imageRevision = revision;
  }

  const parsed = publicMediaSchema.safeParse(projected);
  return parsed.success ? parsed.data : null;
}

export function projectPublicMedia(
  ids: readonly string[],
  rows: readonly unknown[]
): PublicMedia[] {
  const firstRowById = new Map<string, unknown>();
  for (const row of rows) {
    if (row !== null && typeof row === "object" && !Array.isArray(row)) {
      const id = (row as Record<string, unknown>).id;
      if (typeof id === "string" && !firstRowById.has(id)) firstRowById.set(id, row);
    }
  }

  const result: PublicMedia[] = [];
  const emitted = new Set<string>();
  for (const id of ids) {
    if (emitted.has(id)) continue;
    const media = toPublicMedia(firstRowById.get(id));
    if (media) {
      emitted.add(id);
      result.push(media);
    }
  }
  return result;
}
