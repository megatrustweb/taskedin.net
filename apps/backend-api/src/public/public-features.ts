import type { Prisma } from "@taskedin/database/client";
import type { PrismaService } from "../database/prisma.service.js";
import {
  publicFeatureIconKeySchema,
  type PublicFeatureIconKey
} from "@taskedin/shared-types-validation";
import {
  publicCategorySelect,
  projectFeatureCategory,
  visibleCategories
} from "./public-feature-category.js";
import { publicPageSummarySelect, projectPublicPageSummary } from "./public-page-projection.js";
import { loadPublishedPageReachabilityMap } from "./public-page-queries.js";
import { collectPublicMediaIds } from "./public-media.js";
import { loadPublicMedia } from "./public-media-loader.js";
import { isRouteReachablePage } from "./public-route-reachability.js";

function featureSelect() {
  return {
    id: true,
    pageId: true,
    nameAr: true,
    nameEn: true,
    imageMediaId: true,
    iconMediaId: true,
    summaryAr: true,
    summaryEn: true,
    ctaLabelAr: true,
    ctaLabelEn: true,
    iconKey: true,
    showOnIndex: true,
    cardPresentations: {
      select: { id: true, preset: true, contentAr: true, contentEn: true }
    },
    category: { select: publicCategorySelect },
    page: { select: publicPageSummarySelect() }
  } satisfies Prisma.FeatureSelect;
}

type SafeFeatureRow = Prisma.FeatureGetPayload<{ select: ReturnType<typeof featureSelect> }>;

export function resolveFeatureIconKey(key: string): PublicFeatureIconKey {
  const icon = publicFeatureIconKeySchema.safeParse(key);
  return icon.success ? icon.data : "layers";
}

function projectPublicFeature(row: SafeFeatureRow) {
  return {
    id: row.id,
    pageId: row.pageId,
    nameAr: row.nameAr,
    nameEn: row.nameEn,
    imageMediaId: row.imageMediaId,
    iconMediaId: row.iconMediaId,
    summaryAr: row.summaryAr,
    summaryEn: row.summaryEn,
    ctaLabelAr: row.ctaLabelAr,
    ctaLabelEn: row.ctaLabelEn,
    iconKey: resolveFeatureIconKey(row.iconKey),
    showOnIndex: row.showOnIndex,
    ...(row.cardPresentations?.length ? { cardPresentations: row.cardPresentations } : {}),
    category: row.category ? projectFeatureCategory(row.category) : null,
    page: projectPublicPageSummary(row.page)
  };
}

// Keep only published detail routes and expose the index when its ancestors are reachable.
export async function loadPublicFeatures(prisma: PrismaService) {
  const [rows, categories, pagesById] = await Promise.all([
    prisma.feature.findMany({
      where: {
        page: { purpose: "FEATURE_DETAIL", status: "PUBLISHED" }
      },
      select: featureSelect(),
      orderBy: [{ page: { ordering: "asc" } }, { createdAt: "asc" }]
    }),
    prisma.featureCategory.findMany({
      select: publicCategorySelect,
      orderBy: [{ ordering: "asc" }, { nameEn: "asc" }]
    }),
    loadPublishedPageReachabilityMap(prisma)
  ]);
  const items = rows
    .filter((row) => {
      const routePage = pagesById.get(row.pageId);
      return routePage ? isRouteReachablePage(routePage, pagesById) : false;
    })
    .map(projectPublicFeature);
  const index = [...pagesById.values()].find(
    (page) => page.purpose === "FEATURES_INDEX" && isRouteReachablePage(page, pagesById)
  );
  const [available, indexRow] = await Promise.all([
    visibleCategories(prisma, categories, items, pagesById),
    index
      ? prisma.page.findFirst({
          where: { id: index.id, purpose: "FEATURES_INDEX", status: "PUBLISHED" },
          select: publicPageSummarySelect()
        })
      : null
  ]);
  return {
    items,
    categories: available,
    indexPage: indexRow ? projectPublicPageSummary(indexRow) : null,
    media: await loadPublicMedia(prisma, collectPublicMediaIds([available, items]))
  };
}
