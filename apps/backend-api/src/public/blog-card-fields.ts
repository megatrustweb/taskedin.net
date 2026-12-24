import type { Prisma } from "@taskedin/database/client";
import { publicPageSummarySelect } from "./public-page-projection.js";

const facet = {
  id: true,
  nameAr: true,
  nameEn: true,
  slugAr: true,
  slugEn: true,
  ordering: true
} as const;

// The public collection and authenticated article preview use the same
// presentation metadata. Each caller owns its page and visibility constraints.
export const blogCardFields = {
  id: true,
  pageId: true,
  titleAr: true,
  titleEn: true,
  slugAr: true,
  slugEn: true,
  excerptAr: true,
  excerptEn: true,
  ctaLabelAr: true,
  ctaLabelEn: true,
  authorNameAr: true,
  authorNameEn: true,
  readingTimeMinutesAr: true,
  readingTimeMinutesEn: true,
  coverMediaId: true,
  isFeatured: true,
  featuredOrder: true,
  publishedAt: true,
  updatedAt: true,
  category: { select: facet },
  tags: { select: { tag: { select: facet } } }
} satisfies Prisma.BlogPostSelect;

// Listing and related cards omit the article body and detailed SEO fields.
export function blogCardSelect() {
  return {
    ...blogCardFields,
    page: { select: publicPageSummarySelect() }
  } satisfies Prisma.BlogPostSelect;
}

export function blogDetailSelect() {
  return {
    ...blogCardSelect(),
    contentAr: true,
    contentEn: true,
    seoJson: true,
    ogJson: true,
    canonicalUrlAr: true,
    canonicalUrlEn: true,
    indexable: true
  } satisfies Prisma.BlogPostSelect;
}
