import type { Prisma } from "@taskedin/database/client";
import type { PrismaService } from "../database/prisma.service.js";
import type { SupportedLanguage } from "@taskedin/shared-types-validation";
import { safePageSelect } from "./public-page-projection.js";
import { pageTreeLocaleAvailability } from "./public-page-tree.js";
import { isRouteReachablePage } from "./public-route-reachability.js";
import { publishedHomeWhere, publishedSegmentWhere } from "./public-route-lookup.js";

export function normalizePath(path: string) {
  return (
    path
      .split("?")[0]
      ?.split("#")[0]
      ?.split("/")
      .map((segment) => segment.trim())
      .filter(Boolean) ?? []
  );
}

function pageTreeSelect() {
  return {
    id: true,
    purpose: true,
    titleAr: true,
    titleEn: true,
    slugAr: true,
    slugEn: true,
    parentId: true,
    indexable: true,
    updatedAt: true,
    sourceTemplate: {
      select: {
        key: true,
        nameAr: true,
        nameEn: true
      }
    }
  } satisfies Prisma.PageSelect;
}

type PageTreeRow = Prisma.PageGetPayload<{ select: ReturnType<typeof pageTreeSelect> }>;

function projectPublicPageTreeRow(row: PageTreeRow, pagesById: ReadonlyMap<string, PageTreeRow>) {
  return {
    id: row.id,
    purpose: row.purpose ?? "STANDARD",
    titleAr: row.titleAr,
    titleEn: row.titleEn,
    slugAr: row.slugAr,
    slugEn: row.slugEn,
    parentId: row.parentId,
    indexable: row.indexable,
    updatedAt: row.updatedAt,
    localeAvailability: pageTreeLocaleAvailability(row, pagesById),
    template: {
      key: row.sourceTemplate.key,
      nameAr: row.sourceTemplate.nameAr,
      nameEn: row.sourceTemplate.nameEn
    }
  };
}

// A child is reachable only if every ancestor is published and the chain is acyclic.
export async function loadPublicPagesTree(prisma: PrismaService) {
  const pages = await prisma.page.findMany({
    where: { purpose: { not: "NOT_FOUND" }, status: "PUBLISHED" },
    select: pageTreeSelect(),
    orderBy: [{ parentId: "asc" }, { ordering: "asc" }]
  });
  const pagesById = new Map(pages.map((page) => [page.id, page]));
  return pages
    .filter((page) => isRouteReachablePage(page, pagesById))
    .map((page) => projectPublicPageTreeRow(page, pagesById));
}

// Collection filters need only the ancestry and page purpose, without titles or widget content.
export async function loadPublishedPageReachabilityMap(prisma: PrismaService) {
  const pages = await prisma.page.findMany({
    where: { status: "PUBLISHED" },
    select: { id: true, parentId: true, purpose: true }
  });
  return new Map(pages.map((page) => [page.id, page]));
}

// Fetch the page body only for the final segment or the home route.
export async function loadPublishedPage(
  prisma: PrismaService,
  segments: string[],
  language: SupportedLanguage
) {
  if (segments.length === 0) {
    return prisma.page.findFirst({
      where: publishedHomeWhere,
      select: safePageSelect()
    });
  }
  let parentId: string | null = null;

  for (const [index, segment] of segments.entries()) {
    const where = publishedSegmentWhere(parentId, segment, language);
    const isFinalSegment = index === segments.length - 1;
    if (isFinalSegment) {
      return prisma.page.findFirst({
        where,
        select: safePageSelect()
      });
    }

    const matchedPage: { id: string } | null = await prisma.page.findFirst({
      where,
      select: { id: true }
    });
    if (!matchedPage) return null;
    parentId = matchedPage.id;
  }

  return null;
}
