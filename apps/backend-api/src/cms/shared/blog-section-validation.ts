import { blogRichTextMaximumLength, sanitizeBlogRichText } from "@taskedin/cms-page-builder-engine";
import { z } from "zod";

import type { PrismaService } from "../../database/prisma.service.js";
import { validateSectionImages } from "./section-image-validation.js";
import { previewMediaIdPattern } from "./preview-media.service.js";
import type { NormalizedSectionContent } from "./section-content-validation.js";

const label = z.string().max(200).optional();
// Older editors saved limits as strings. Normalize bounded decimal values
// without coercing empty strings, booleans or null into valid limits.
const listingNumber = z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]);
const featuredLimit = listingNumber.pipe(z.number().int().min(0).max(6));

export const featuredArticleSettings = z.strictObject({
  featuredLimit: featuredLimit.default(3),
  localPlaceholder: z.boolean().optional()
});
export const featuredArticleLabels = z.strictObject({
  featuredLabel: label,
  readMoreLabel: label
});
export const articleGridSettings = z.strictObject({
  pageSize: listingNumber.pipe(z.number().int().min(1).max(24)).default(6),
  searchEnabled: z.boolean().optional(),
  tagFilterEnabled: z.boolean().optional(),
  localPlaceholder: z.boolean().optional(),
  // Preserve pre-split snapshots without adding rail fields to new grids.
  featuredLimit: featuredLimit.optional()
});
export const articleGridLabels = z.strictObject({
  searchPlaceholder: label,
  tagFilterLabel: label,
  allLabel: label,
  applyLabel: label,
  readMoreLabel: label,
  noPostsLabel: label,
  noResultsLabel: label,
  previousLabel: label,
  nextLabel: label,
  pageLabel: label,
  featuredLabel: label
});

const html = z.string().max(blogRichTextMaximumLength).optional();
const mediaId = z.uuid().refine((id) => previewMediaIdPattern.test(id));
const cover = z.union([mediaId, z.literal("")]).nullish();
const figure = z.strictObject({
  mediaId,
  alt: z.string().max(500).optional(),
  caption: z.string().max(1_000).optional(),
  html
});

const body = z.strictObject({
  title: z.string().max(500).optional(),
  heading: z.string().max(500).optional(),
  tocLabel: label,
  copyLabel: label,
  copiedLabel: label,
  html,
  figures: z.array(figure).max(20).optional()
});

function withinBudget(value: z.infer<typeof body>) {
  return (
    (value.figures ?? []).reduce(
      (size, item) => size + (item.html?.length ?? 0),
      value.html?.length ?? 0
    ) <= blogRichTextMaximumLength
  );
}

function clean<T extends { html?: string }>(segment: T): T {
  if (segment.html === undefined) return segment;
  return { ...segment, html: sanitizeBlogRichText(segment.html) };
}

// Count the whole article before parsing HTML and after escaping entities.
// Never save a value that would be truncated on the next render or edit.
export const blogContentSchema = body
  .refine(withinBudget, { path: ["html"] })
  .transform((value) => {
    const result = clean(value);
    return value.figures ? { ...result, figures: value.figures.map(clean) } : result;
  })
  .refine(withinBudget, { path: ["html"] });

export const blogConfigSchema = z.strictObject({
  showToc: z.boolean().optional(),
  showCopyLink: z.boolean().optional(),
  showTags: z.boolean().optional(),
  coverMediaId: cover,
  author: z.string().max(500).optional(),
  publishDate: z.string().max(100).optional(),
  localPlaceholder: z.boolean().optional()
});

// The default inner hero is shared by multiple page purposes. These overrides
// are managed text, not HTML, and do not replace its original localized fields.
export const heroOverridesSchema = z.object({
  titleOverride: z.string().max(500).optional(),
  descriptionOverride: z.string().max(5_000).optional()
});

export const defaultHeroConfigSchema = z.object({
  showBreadcrumbs: z.boolean().optional(),
  mediaId: cover
});

export async function validateBlogMedia(
  prisma: PrismaService,
  content: NormalizedSectionContent | null,
  coverMediaId: unknown,
  coverKey: "mediaId" | "coverMediaId"
) {
  const refs: { id: string; path: string }[] = [];
  if (typeof coverMediaId === "string" && coverMediaId) {
    refs.push({ id: coverMediaId, path: `config.${coverKey}` });
  }
  for (const locale of ["contentAr", "contentEn"] as const) {
    const figures = content?.[locale].figures;
    if (!Array.isArray(figures)) continue;
    figures.forEach((item: z.infer<typeof figure>, index) => {
      refs.push({ id: item.mediaId, path: `${locale}.figures.${index}.mediaId` });
    });
  }
  await validateSectionImages(prisma, refs);
}
