import { publicCtaPageIdSchema } from "@taskedin/shared-types-validation";
import { z } from "zod";
import { relatedArticleLimit } from "./blog-listing-config";
import type { PublicBlogPost } from "./types";

// Page slugs permit 200 characters, including Arabic letters.
const segment = z
  .string()
  .max(200)
  .regex(/^[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*$/u);
const route = {
  id: publicCtaPageIdSchema,
  titleAr: z.string(),
  titleEn: z.string(),
  slugAr: segment,
  slugEn: segment
};

// Only pass the card projection to the renderer. An invalid optional suggestion
// should not prevent the current article or its siblings from rendering.
const article = z.object({
  ...route,
  slugAr: z.string(),
  slugEn: z.string(),
  pageId: publicCtaPageIdSchema,
  page: z.object({
    ...route,
    purpose: z.literal("BLOG_POST"),
    parent: z.object({ ...route, purpose: z.literal("BLOG_INDEX") }).nullish()
  }),
  category: z
    .object({
      id: publicCtaPageIdSchema,
      nameAr: z.string(),
      nameEn: z.string(),
      slugAr: z.string(),
      slugEn: z.string()
    })
    .nullish(),
  publishedAt: z.iso.datetime().nullish(),
  coverMediaId: z.string().nullish(),
  authorNameAr: z.string().nullish(),
  authorNameEn: z.string().nullish(),
  readingTimeMinutesAr: z.number().nullish(),
  readingTimeMinutesEn: z.number().nullish(),
  excerptAr: z.string().nullish(),
  excerptEn: z.string().nullish(),
  ctaLabelAr: z.string().nullish(),
  ctaLabelEn: z.string().nullish()
});

export function parseRelatedArticles(input: unknown): PublicBlogPost[] {
  if (!Array.isArray(input) || input.length > relatedArticleLimit) return [];
  return input.flatMap((item) => {
    const parsed = article.safeParse(item);
    return parsed.success && parsed.data.pageId === parsed.data.page.id ? [parsed.data] : [];
  });
}

export function otherArticles(posts: readonly PublicBlogPost[], currentPageId: string) {
  const pages = new Set([currentPageId]);
  const ids = new Set<string>();
  const cards: PublicBlogPost[] = [];
  for (const post of posts) {
    if (!post.page || pages.has(post.page.id) || ids.has(post.id) || post.pageId === currentPageId)
      continue;
    pages.add(post.page.id);
    ids.add(post.id);
    cards.push(post);
    if (cards.length === relatedArticleLimit) break;
  }
  return cards;
}
