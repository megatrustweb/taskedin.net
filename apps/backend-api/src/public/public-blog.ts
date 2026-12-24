import { arabicArticlePage } from "./arabic-article-search.js";
import type { Prisma } from "@taskedin/database/client";
import type { PrismaService } from "../database/prisma.service.js";
import { sanitizePublicCanonicalUrl } from "@taskedin/shared-types-validation";
import type { PublicBlogQueryDto } from "./dto/public.dto.js";
import { blogCardFields, blogCardSelect, blogDetailSelect } from "./blog-card-fields.js";
import { projectPublicPageSummary } from "./public-page-projection.js";
import { relatedArticles } from "./related-articles.js";
import { loadPublishedPageReachabilityMap } from "./public-page-queries.js";
import { collectPublicMediaIds } from "./public-media.js";
import { loadPublicMedia } from "./public-media-loader.js";
import { isRouteReachablePage } from "./public-route-reachability.js";

type SafeBlogCardRow = Prisma.BlogPostGetPayload<{ select: ReturnType<typeof blogCardSelect> }>;
type SafeBlogDetailRow = Prisma.BlogPostGetPayload<{ select: ReturnType<typeof blogDetailSelect> }>;
type SafeBlogPostRow = SafeBlogCardRow | SafeBlogDetailRow;

function projectPublicBlogPost(row: SafeBlogPostRow, includeDetail = false) {
  const page = row.page ? projectPublicPageSummary(row.page) : null;
  const detail =
    includeDetail && "contentAr" in row
      ? {
          contentAr: row.contentAr,
          contentEn: row.contentEn,
          seoJson: row.seoJson,
          ogJson: row.ogJson,
          canonicalUrlAr: sanitizePublicCanonicalUrl(row.canonicalUrlAr),
          canonicalUrlEn: sanitizePublicCanonicalUrl(row.canonicalUrlEn),
          indexable: row.indexable
        }
      : {};

  return {
    id: row.id,
    pageId: row.pageId,
    titleAr: row.titleAr,
    titleEn: row.titleEn,
    slugAr: row.slugAr,
    slugEn: row.slugEn,
    excerptAr: row.excerptAr,
    excerptEn: row.excerptEn,
    ctaLabelAr: row.ctaLabelAr,
    ctaLabelEn: row.ctaLabelEn,
    authorNameAr: row.authorNameAr,
    authorNameEn: row.authorNameEn,
    readingTimeMinutesAr: row.readingTimeMinutesAr,
    readingTimeMinutesEn: row.readingTimeMinutesEn,
    coverMediaId: row.coverMediaId,
    isFeatured: row.isFeatured,
    featuredOrder: row.featuredOrder,
    publishedAt: row.publishedAt,
    updatedAt: row.updatedAt,
    category: row.category
      ? {
          id: row.category.id,
          nameAr: row.category.nameAr,
          nameEn: row.category.nameEn,
          slugAr: row.category.slugAr,
          slugEn: row.category.slugEn,
          ordering: row.category.ordering
        }
      : null,
    tags: (row.tags ?? []).map(({ tag }) => ({
      tag: {
        id: tag.id,
        nameAr: tag.nameAr,
        nameEn: tag.nameEn,
        slugAr: tag.slugAr,
        slugEn: tag.slugEn,
        ordering: tag.ordering
      }
    })),
    page,
    ...detail
  };
}

// Use the same fields for the search facets and the categories and tags on a card.
const facetSelect = blogCardFields.category.select;

function resolveBlogFilters(query: PublicBlogQueryDto) {
  const language = query.language ?? "en";
  const search = query.q?.trim();
  const arabicSearch = language === "ar" && Boolean(search);
  const category = query.category?.trim();
  const tag = query.tag?.trim();
  const localizedTitle = language === "ar" ? "titleAr" : "titleEn";
  const localizedExcerpt = language === "ar" ? "excerptAr" : "excerptEn";
  const localizedContent = language === "ar" ? "contentAr" : "contentEn";
  const localizedCategorySlug = language === "ar" ? "slugAr" : "slugEn";
  const localizedCategoryName = language === "ar" ? "nameAr" : "nameEn";
  const where: Prisma.BlogPostWhereInput = {
    status: "PUBLISHED",
    ...(query.pageId ? { pageId: query.pageId } : {}),
    ...(query.ids?.length ? { id: { in: query.ids } } : {}),
    ...(category ? { category: { is: { [localizedCategorySlug]: category } } } : {}),
    ...(tag ? { tags: { some: { tag: { [localizedCategorySlug]: tag } } } } : {}),
    ...(search && !arabicSearch
      ? {
          OR: [
            { [localizedTitle]: { contains: search, mode: "insensitive" } },
            { [localizedExcerpt]: { contains: search, mode: "insensitive" } },
            { [localizedContent]: { contains: search, mode: "insensitive" } },
            {
              category: {
                is: { [localizedCategoryName]: { contains: search, mode: "insensitive" } }
              }
            },
            {
              tags: {
                some: {
                  tag: {
                    [localizedCategoryName]: { contains: search, mode: "insensitive" }
                  }
                }
              }
            }
          ]
        }
      : {})
  };
  return { where, search, category, tag, arabicSearch };
}

export async function loadPublicBlog(
  prisma: PrismaService,
  query: PublicBlogQueryDto = {
    language: "en",
    page: 1,
    pageSize: 6,
    featuredLimit: 3
  }
) {
  const { where, search, category, tag, arabicSearch } = resolveBlogFilters(query);
  const pagesById = await loadPublishedPageReachabilityMap(prisma);
  // Keep standalone posts and posts reachable through a published page.
  const reachablePageIds = [...pagesById.values()]
    .filter((page) => page.purpose !== "NOT_FOUND" && isRouteReachablePage(page, pagesById))
    .map((page) => page.id);
  const reachabilityWhere = {
    OR: [{ pageId: null }, { pageId: { in: reachablePageIds } }]
  } satisfies Prisma.BlogPostWhereInput;
  const reachableWhere = {
    ...where,
    AND: [reachabilityWhere]
  } satisfies Prisma.BlogPostWhereInput;

  // Featured articles follow their own ordering and the same visibility constraint.
  const featuredPromise = query.featuredLimit
    ? prisma.blogPost.findMany({
        where: {
          status: "PUBLISHED",
          isFeatured: true,
          AND: [reachabilityWhere]
        },
        select: blogCardSelect(),
        orderBy: [
          { featuredOrder: "asc" },
          { publishedAt: "desc" },
          { updatedAt: "desc" },
          { id: "asc" }
        ],
        take: query.featuredLimit
      })
    : Promise.resolve([] as SafeBlogPostRow[]);
  // Keep filters stable across searches and pages, excluding draft-only or unreachable topics.
  const published = {
    status: "PUBLISHED",
    ...reachabilityWhere
  } satisfies Prisma.BlogPostWhereInput;
  const facets = {
    select: facetSelect,
    orderBy: [{ ordering: "asc" }, { nameEn: "asc" }, { id: "asc" }]
  } satisfies Prisma.BlogTagFindManyArgs;
  const [result, featuredRows, categories, tags] = await Promise.all([
    arabicSearch
      ? arabicArticlePage(prisma, query, reachablePageIds)
      : prisma.blogPost.count({ where: reachableWhere }),
    featuredPromise,
    prisma.blogCategory.findMany({ ...facets, where: { posts: { some: published } } }),
    prisma.blogTag.findMany({
      ...facets,
      where: { posts: { some: { blogPost: { is: published } } } }
    })
  ]);
  const totalItems = typeof result === "number" ? result : result.total;
  const totalPages = Math.max(1, Math.ceil(totalItems / query.pageSize));
  const page = Math.min(query.page, totalPages);
  const offset = (page - 1) * query.pageSize;
  const selectedIds = typeof result === "number" ? (query.ids ?? []) : result.ids;
  const rows = await prisma.blogPost.findMany({
    where:
      typeof result === "number" ? reachableWhere : { ...reachableWhere, id: { in: result.ids } },
    select: query.pageId ? blogDetailSelect() : blogCardSelect(),
    orderBy: [{ publishedAt: "desc" }, { updatedAt: "desc" }, { id: "asc" }],
    skip: selectedIds.length > 0 ? 0 : offset,
    take: selectedIds.length > 0 ? selectedIds.length : query.pageSize
  });
  const selectedOrder = new Map(selectedIds.map((id, index) => [id, index]));
  const pageRows =
    selectedIds.length > 0
      ? [...rows]
          .sort(
            (left, right) =>
              (selectedOrder.get(left.id) ?? Number.MAX_SAFE_INTEGER) -
              (selectedOrder.get(right.id) ?? Number.MAX_SAFE_INTEGER)
          )
          .slice(arabicSearch ? 0 : offset, (arabicSearch ? 0 : offset) + query.pageSize)
      : rows;
  const items = pageRows.map((row) => projectPublicBlogPost(row, Boolean(query.pageId)));
  const featuredItems = featuredRows.map((row) => projectPublicBlogPost(row));
  const relatedRows =
    query.relatedLimit && query.pageId && pageRows[0]?.pageId === query.pageId
      ? await relatedArticles(prisma, pageRows[0], reachablePageIds)
      : [];
  const relatedItems = relatedRows.map((row) => projectPublicBlogPost(row));
  const mediaIds = collectPublicMediaIds([...items, ...featuredItems, ...relatedItems]);
  return {
    items,
    featuredItems,
    ...(query.relatedLimit ? { relatedItems } : {}),
    categories,
    tags,
    pagination: {
      page,
      pageSize: query.pageSize,
      totalItems,
      totalPages
    },
    query: { q: search ?? "", category: category ?? "", tag: tag ?? "" },
    media: await loadPublicMedia(prisma, mediaIds)
  };
}
