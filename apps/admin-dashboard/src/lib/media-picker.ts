import type { MediaFile } from "./types";
import { currentUploadUrl } from "@taskedin/shared-types-validation";
import type { AdminMessageKey } from "../i18n/messages/catalog";

export const mediaCategories = [
  "IMAGE",
  "VIDEO",
  "DOCUMENT",
  "PDF",
  "ICON",
  "LOGO",
  "COMPANY_PROFILE",
  "OG_IMAGE",
  "OTHER",
  "FAVICON"
] as const;

export type MediaCategory = (typeof mediaCategories)[number];

export const mediaFileTypes = ["IMAGE", "VIDEO", "DOCUMENT"] as const;
export type MediaFileType = (typeof mediaFileTypes)[number];

const mediaFileTypeLabelKeys = {
  DOCUMENT: "media.fileType.document",
  IMAGE: "media.fileType.image",
  VIDEO: "media.fileType.video"
} as const satisfies Record<MediaFileType, AdminMessageKey>;

const mediaCategoryLabelKeys = {
  COMPANY_PROFILE: "media.category.companyProfile",
  DOCUMENT: "media.category.document",
  FAVICON: "media.category.favicon",
  ICON: "media.category.icon",
  IMAGE: "media.category.image",
  LOGO: "media.category.logo",
  OG_IMAGE: "media.category.ogImage",
  OTHER: "media.category.other",
  PDF: "media.category.pdf",
  VIDEO: "media.category.video"
} as const satisfies Record<MediaCategory, AdminMessageKey>;

const mediaUsageTypeLabelKeys = {
  "Blog post": "media.usage.blogPost",
  "Block defaults": "media.usage.blockDefaults",
  Branding: "media.usage.branding",
  "External link": "media.usage.externalLink",
  Footer: "media.usage.footer",
  "Form submission": "media.usage.formSubmission",
  Navigation: "media.usage.navigation",
  "Onboarding video": "media.usage.onboardingVideo",
  Page: "media.usage.page",
  "Page Section": "media.usage.pageSection",
  "Popup type": "popups.overview.kind",
  "Popup campaign": "media.usage.popupCampaign",
  "Pricing module": "media.usage.pricingModule",
  "Site settings": "media.usage.siteSettings",
  "Template Section": "media.usage.templateSection"
} as const satisfies Record<string, AdminMessageKey>;

export function mediaFileTypeLabelKey(fileType: MediaFileType) {
  return mediaFileTypeLabelKeys[fileType];
}

export function mediaCategoryLabelKey(category: MediaCategory) {
  return mediaCategoryLabelKeys[category];
}

export function mediaUsageTypeLabelKey(usageType: string): AdminMessageKey | null {
  return mediaUsageTypeLabelKeys[usageType as keyof typeof mediaUsageTypeLabelKeys] ?? null;
}

export const acceptedMediaExtensions = [
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  ".avif",
  ".gif",
  ".svg",
  ".bmp",
  ".tif",
  ".tiff",
  ".heic",
  ".heif",
  ".mp4",
  ".webm",
  ".mov",
  ".ogv",
  ".avi",
  ".mpeg",
  ".pdf",
  ".txt",
  ".csv",
  ".rtf",
  ".doc",
  ".docx",
  ".xls",
  ".xlsx",
  ".ppt",
  ".pptx",
  ".odt",
  ".ods",
  ".odp"
].join(",");

export const mediaUploadLimits = {
  IMAGE: 25 * 1024 * 1024,
  VIDEO: 100 * 1024 * 1024,
  DOCUMENT: 50 * 1024 * 1024
} as const;

export type MediaUploadValidation = Readonly<{
  key: AdminMessageKey;
  values?: Readonly<Record<string, string | number>>;
}>;

export function mediaUploadValidation(
  file: Pick<File, "name" | "size" | "type">
): MediaUploadValidation | null {
  const fileType = mediaFileTypeFor({ mimeType: file.type });
  const extension = `.${file.name.split(".").pop()?.toLowerCase() ?? ""}`;
  if (
    !file.type ||
    (!file.type.startsWith("image/") &&
      !file.type.startsWith("video/") &&
      !acceptedMediaExtensions.includes(extension))
  ) {
    return { key: "media.upload.validation.unsupported" };
  }
  if (file.size === 0) return { key: "media.upload.validation.empty" };
  const limit = mediaUploadLimits[fileType];
  if (file.size > limit) {
    return {
      key: "media.upload.validation.tooLarge",
      values: { limit: Math.round(limit / 1024 / 1024), type: fileType }
    };
  }
  return null;
}

export function mediaFileTypeFor(item: Pick<MediaFile, "mimeType">): MediaFileType {
  if (item.mimeType.startsWith("image/")) return "IMAGE";
  if (item.mimeType.startsWith("video/")) return "VIDEO";
  return "DOCUMENT";
}

export function resolveMediaUrl(
  value: (Pick<MediaFile, "publicUrl" | "storageKey"> & { updatedAt?: string }) | string
) {
  const source = currentUploadUrl(typeof value === "string" ? value : (value.publicUrl ?? ""));
  if (typeof value === "string" || !value.updatedAt || !source.startsWith("/uploads/"))
    return source;
  const hash = source.indexOf("#");
  const path = hash < 0 ? source : source.slice(0, hash);
  return (
    path +
    (path.includes("?") ? "&" : "?") +
    "v=" +
    encodeURIComponent(value.updatedAt) +
    source.slice(path.length)
  );
}

export function mediaMatchesSearch(item: MediaFile, search: string) {
  const term = search.trim().toLowerCase();
  if (!term) return true;
  return [
    item.fileName,
    item.storageKey,
    item.publicUrl,
    item.altTextAr,
    item.altTextEn,
    item.titleAr,
    item.titleEn,
    item.captionAr,
    item.captionEn,
    item.folder?.name
  ]
    .filter(Boolean)
    .some((value) => String(value).toLowerCase().includes(term));
}

export function filterMediaItems(
  items: MediaFile[],
  search: string,
  category: string,
  allowedCategories: readonly MediaCategory[] = mediaCategories
) {
  return items.filter(
    (item) =>
      allowedCategories.includes(item.category as MediaCategory) &&
      (!category || item.category === category) &&
      mediaMatchesSearch(item, search)
  );
}

export function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function formatDimensions(
  item: Pick<MediaFile, "width" | "height">,
  unavailable = "Not available"
) {
  return item.width && item.height ? `${item.width} x ${item.height} px` : unavailable;
}
