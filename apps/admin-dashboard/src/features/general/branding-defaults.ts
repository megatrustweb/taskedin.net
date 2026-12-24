import type { BrandingSnapshot, MediaFile } from "../../lib/types";

// Product defaults are independent of the last saved record. Keep localized
// content literal and never populate per-page or legacy SEO fields here.
export const identityDefaults = {
  brandNameAr: "تاسكدين",
  brandNameEn: "Taskedin",
  brandSlug: "taskedin",
  brandShortDescriptionAr:
    "نظّم المهام والمشاريع والاجتماعات وتابع تقدّم فريقك من مكان واحد مع تاسكدين.",
  brandShortDescriptionEn:
    "Bring tasks, projects and meeting decisions together and track your team’s progress with Taskedin."
} as const;

const mediaDefaults = [
  ["primaryLogoMediaId", "taskedin-symbol.png", "Taskedin symbol", "IMAGE"],
  ["lightLogoMediaId", "taskedin-logo.png", "Taskedin logo", "IMAGE"],
  ["secondaryLogoMediaId", "taskedin-mark.png", "Stacked logo", "IMAGE"],
  ["faviconMediaId", "taskedin-icon.png", "Taskedin icon", "IMAGE"],
  ["defaultOgImageMediaId", "operations-room.png", "Operations room", "IMAGE"],
  ["companyProfileMediaId", "company-profile.pdf", "Company profile", "DOCUMENT"]
] as const;

// Never copy IDs across environments. A renamed canonical file can be found
// by its exact library title. Ambiguous or missing matches keep the saved link.
export function restoreBrandMedia(
  value: BrandingSnapshot,
  saved: BrandingSnapshot,
  media: readonly MediaFile[]
) {
  const next: BrandingSnapshot = { ...value, darkLogoMediaId: null };
  const missing: string[] = [];
  for (const [field, name, title, type] of mediaDefaults) {
    const matches = media.filter(
      (file) =>
        file.fileType === type &&
        (type !== "DOCUMENT" || file.mimeType === "application/pdf") &&
        (file.fileName.toLowerCase() === name || file.titleEn === title)
    );
    const original = matches.filter(
      (file) => file.fileName.toLowerCase() === name && file.titleEn === title
    );
    const candidate =
      original.length === 1 ? original[0] : matches.length === 1 ? matches[0] : null;
    if (!candidate) missing.push(field);
    next[field] = candidate?.id ?? saved[field] ?? null;
  }
  return { next, missing };
}
