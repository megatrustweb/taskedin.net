import type { Prisma } from "@taskedin/database/client";
import {
  featureCategoryIconKeySchema,
  type PublicFeatureCategory
} from "@taskedin/shared-types-validation";
import type { PrismaService } from "../database/prisma.service.js";
import { isRouteReachablePage } from "./public-route-reachability.js";

export const publicCategorySelect = {
  id: true,
  nameAr: true,
  nameEn: true,
  slugAr: true,
  slugEn: true,
  descriptionAr: true,
  descriptionEn: true,
  imageMediaId: true,
  iconMediaId: true,
  iconKey: true
} satisfies Prisma.FeatureCategorySelect;
type Category = Prisma.FeatureCategoryGetPayload<{ select: typeof publicCategorySelect }>;
type Route = { id: string; parentId: string | null };

export function projectFeatureCategory(row: Category): PublicFeatureCategory {
  const {
    id,
    nameAr,
    nameEn,
    slugAr,
    slugEn,
    descriptionAr,
    descriptionEn,
    imageMediaId,
    iconMediaId
  } = row;
  const key = featureCategoryIconKeySchema.safeParse(row.iconKey);
  return {
    id,
    nameAr,
    nameEn,
    slugAr,
    slugEn,
    descriptionAr,
    descriptionEn,
    imageMediaId,
    iconMediaId,
    iconKey: key.success ? key.data : "layers"
  };
}

function collectLinkedIds(content: Prisma.JsonValue, key: string, ids: Set<string>) {
  if (!content || typeof content !== "object" || Array.isArray(content)) return;
  const cards = content[key];
  if (!Array.isArray(cards)) return;
  for (const card of cards) {
    if (
      card &&
      typeof card === "object" &&
      !Array.isArray(card) &&
      typeof card.featureCategoryId === "string"
    )
      ids.add(card.featureCategoryId);
  }
}

export async function visibleCategories(
  db: Pick<PrismaService, "pageWidget">,
  categories: Category[],
  items: { category: { id: string } | null }[],
  pages: ReadonlyMap<string, Route>
) {
  const ids = new Set(items.flatMap((item) => (item.category ? [item.category.id] : [])));
  // Empty categories are public only where explicitly linked from a live card.
  let cursor: string | undefined;
  const take = 64;
  while (categories.some((category) => !ids.has(category.id))) {
    const sections = await db.pageWidget.findMany({
      take,
      orderBy: { id: "asc" },
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      where: {
        status: "ACTIVE",
        page: { status: "PUBLISHED" },
        widgetDefinition: { status: "ACTIVE", key: { in: ["cards_grid", "feature_listing"] } }
      },
      select: {
        id: true,
        pageId: true,
        contentAr: true,
        contentEn: true,
        widgetDefinition: { select: { key: true } }
      }
    });
    for (const row of sections) {
      const page = pages.get(row.pageId);
      if (!page || !isRouteReachablePage(page, pages)) continue;
      const key = row.widgetDefinition.key === "cards_grid" ? "cards_grid" : "featureHighlights";
      collectLinkedIds(row.contentAr, key, ids);
      collectLinkedIds(row.contentEn, key, ids);
    }
    if (sections.length < take) break;
    cursor = sections[sections.length - 1]!.id;
  }
  return categories.filter((row) => ids.has(row.id)).map(projectFeatureCategory);
}
