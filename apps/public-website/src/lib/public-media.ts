import type { PublicMedia, PublicMediaVariant } from "@taskedin/shared-types-validation";
import { publicMediaVariantMimeTypes } from "@taskedin/shared-types-validation/public-media-values";
import {
  currentUploadUrl,
  sanitizePublicCanonicalUrl,
  sanitizePublicHttpUrl
} from "@taskedin/shared-types-validation/public-url-sanitizers";

import { getPublicApiBaseUrl } from "./api-base-url";
import { parsePublicMedia, parsePublicMediaVariant } from "./public-media-validation";
import type { SupportedLanguage } from "./types";

const defaultMediaSize = { height: 900, width: 1200 } as const;
const maximumPathDecodePasses = 16;
const imageMimeTypes = new Set<PublicMedia["mimeType"]>([
  ...publicMediaVariantMimeTypes,
  "image/svg+xml"
]);
const responsiveMimeOrder: readonly PublicMediaVariant["mimeType"][] = [
  "image/avif",
  "image/webp",
  "image/jpeg",
  "image/png"
];

export type PublicMediaUsage = "decorative" | "meaningful";

export interface SelectedPublicMediaSource {
  mimeType: PublicMediaVariant["mimeType"];
  srcSet: string;
}

export interface ReadyPublicMedia {
  alt: string;
  caption?: string;
  aspectRatio: string;
  decorative: boolean;
  focalPoint?: PublicMedia["focalPoint"];
  height: number;
  id: string;
  imageRevision?: number;
  mimeType: PublicMedia["mimeType"];
  sources: SelectedPublicMediaSource[];
  src: string;
  status: "ready";
  width: number;
}

export interface MissingPublicMedia {
  aspectRatio: string;
  label: string;
  status: "missing";
}

export type SelectedPublicMedia = ReadyPublicMedia | MissingPublicMedia;

export interface SelectPublicMediaOptions {
  apiBaseUrl?: string;
  fallbackAlt?: string | null;
  fallbackSize?: Readonly<{ height: number; width: number }>;
  language: SupportedLanguage;
  mediaId?: string | null;
  missingLabel?: string | null;
  required: boolean;
  usage: PublicMediaUsage;
}

/**
 * Creates the one lookup used by all components rendering a public response.
 * Invalid records are excluded and the first valid occurrence of an ID wins,
 * so duplicate API data cannot change earlier selections.
 */
export function buildPublicMediaMap(
  media: readonly PublicMedia[]
): ReadonlyMap<string, PublicMedia> {
  const mediaById = new Map<string, PublicMedia>();

  for (const candidate of media) {
    const parsed = parsePublicMedia(candidate);
    if (!parsed || mediaById.has(parsed.id)) continue;
    mediaById.set(parsed.id, parsed);
  }

  return mediaById;
}

/**
 * Root-relative storage paths use only the configured API origin. Absolute
 * HTTP(S) CDN URLs are preserved exactly. Everything else fails closed.
 */
export function resolvePublicMediaUrl(
  input: unknown,
  apiBaseUrl: string = getPublicApiBaseUrl()
): string | null {
  const validated = sanitizePublicCanonicalUrl(input);
  if (!validated) return null;
  const mediaUrl = currentUploadUrl(validated);
  if (hasForbiddenDocumentationPath(mediaUrl)) return null;
  if (!mediaUrl.startsWith("/")) return mediaUrl;

  const safeApiBaseUrl = sanitizePublicHttpUrl(apiBaseUrl);
  if (!safeApiBaseUrl) return /^\/(?!\/)/.test(apiBaseUrl) ? mediaUrl : null;

  try {
    const apiOrigin = new URL(safeApiBaseUrl).origin;
    return new URL(mediaUrl, `${apiOrigin}/`).toString();
  } catch {
    return null;
  }
}

function fullyDecodedPathname(pathname: string): string | null {
  let decodedPathname = pathname;

  try {
    for (let pass = 0; pass < maximumPathDecodePasses; pass += 1) {
      const nextPathname = decodeURIComponent(decodedPathname);
      if (nextPathname === decodedPathname) return decodedPathname;
      decodedPathname = nextPathname;
    }
  } catch {
    return null;
  }

  return null;
}

function hasForbiddenDocumentationPath(mediaUrl: string): boolean {
  try {
    const pathname = new URL(mediaUrl, "https://public-media.invalid").pathname;
    const decodedPathname = fullyDecodedPathname(pathname);
    if (decodedPathname === null) return true;

    const normalizedPathname = decodedPathname.normalize("NFKC").toLowerCase();
    return normalizedPathname === "/docs/design" || normalizedPathname.startsWith("/docs/design/");
  } catch {
    return true;
  }
}

function safeSize(
  candidate: SelectPublicMediaOptions["fallbackSize"]
): Readonly<{ height: number; width: number }> {
  if (
    candidate &&
    Number.isInteger(candidate.height) &&
    Number.isInteger(candidate.width) &&
    candidate.height > 0 &&
    candidate.height <= 16_384 &&
    candidate.width > 0 &&
    candidate.width <= 16_384
  ) {
    return candidate;
  }

  return defaultMediaSize;
}

function safeLabel(candidate: string | null | undefined): string | null {
  const value = candidate?.trim();
  return value && value.length <= 500 && !/[<>]/.test(value) ? value : null;
}

function genericLabel(language: SupportedLanguage) {
  return language === "ar" ? "وسائط Taskedin" : "Taskedin media";
}

function missingLabel(language: SupportedLanguage, candidate: string | null | undefined) {
  return safeLabel(candidate) ?? (language === "ar" ? "الوسائط غير متاحة" : "Media unavailable");
}

/**
 * Meaningful alt fallback order is requested locale, other locale, caller
 * fallback, then the localized generic label. Decorative media always uses an
 * empty alt and never borrows meaningful copy.
 */
function selectedAlt(
  media: PublicMedia,
  language: SupportedLanguage,
  usage: PublicMediaUsage,
  fallbackAlt?: string | null
) {
  if (usage === "decorative") return "";

  // Keep the description, excluding the exact provenance suffix from the local design manifest.
  const description = (label?: string | null) =>
    safeLabel(label)?.replace(
      / — (?:local development placeholder|عنصر نائب للتطوير المحلي)\.$/u,
      ""
    );
  const requested = description(language === "ar" ? media.altTextAr : media.altTextEn);
  const other = description(language === "ar" ? media.altTextEn : media.altTextAr);
  return requested ?? other ?? safeLabel(fallbackAlt) ?? genericLabel(language);
}

function responsiveSources(
  variants: readonly PublicMediaVariant[],
  apiBaseUrl: string
): SelectedPublicMediaSource[] {
  const variantsByMime = new Map<
    PublicMediaVariant["mimeType"],
    Map<number, { src: string; width: number }>
  >();

  for (const candidate of variants) {
    const parsed = parsePublicMediaVariant(candidate);
    if (!parsed) continue;

    const src = resolvePublicMediaUrl(parsed.url, apiBaseUrl);
    if (!src) continue;

    const variantsByWidth = variantsByMime.get(parsed.mimeType) ?? new Map();
    if (!variantsByWidth.has(parsed.width)) {
      variantsByWidth.set(parsed.width, { src, width: parsed.width });
    }
    variantsByMime.set(parsed.mimeType, variantsByWidth);
  }

  return responsiveMimeOrder.flatMap((mimeType) => {
    const entries = variantsByMime.get(mimeType);
    if (!entries) return [];

    const srcSet = [...entries.values()]
      .sort((left, right) => left.width - right.width || left.src.localeCompare(right.src))
      .map(({ src, width }) => `${src} ${width}w`)
      .join(", ");

    return srcSet ? [{ mimeType, srcSet }] : [];
  });
}

function absentMedia(options: SelectPublicMediaOptions): MissingPublicMedia | null {
  if (options.usage === "decorative" || !options.required) return null;
  const size = safeSize(options.fallbackSize);
  return {
    aspectRatio: `${size.width} / ${size.height}`,
    label: missingLabel(options.language, options.missingLabel),
    status: "missing"
  };
}

/** Selects a serializable image model; components never receive raw API data. */
export function selectPublicMedia(
  mediaById: ReadonlyMap<string, PublicMedia>,
  options: SelectPublicMediaOptions
): SelectedPublicMedia | null {
  const media = options.mediaId ? mediaById.get(options.mediaId) : undefined;
  if (!media || !imageMimeTypes.has(media.mimeType)) return absentMedia(options);

  const apiBaseUrl = options.apiBaseUrl ?? getPublicApiBaseUrl();
  const src = resolvePublicMediaUrl(media.url, apiBaseUrl);
  if (!src) return absentMedia(options);

  const fallbackSize = safeSize(options.fallbackSize);
  const width = media.width ?? fallbackSize.width;
  const height = media.height ?? fallbackSize.height;

  return {
    alt: selectedAlt(media, options.language, options.usage, options.fallbackAlt),
    ...(options.usage !== "decorative" && {
      caption: (options.language === "ar" ? media.captionAr : media.captionEn)?.trim() || undefined
    }),
    aspectRatio: `${width} / ${height}`,
    decorative: options.usage === "decorative",
    ...(media.focalPoint ? { focalPoint: media.focalPoint } : {}),
    height,
    id: media.id,
    ...(media.imageRevision && { imageRevision: media.imageRevision }),
    mimeType: media.mimeType,
    sources: responsiveSources(media.variants, apiBaseUrl),
    src,
    status: "ready",
    width
  };
}
