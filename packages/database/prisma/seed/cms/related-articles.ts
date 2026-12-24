import type { Prisma } from "@taskedin/database/client";
import { blockCatalog } from "./block-catalog.ts";

export const relatedArticlesKey = "blog_post.blog_listing.blogsRelated";
export const relatedArticlesDefaults = {
  contentAr: { title: "مقالات ذات صلة", readMoreLabel: "اقرأ المزيد" },
  contentEn: { title: "Related articles", readMoreLabel: "Read more" },
  config: {
    presentation: {
      widgetKey: "blog_listing",
      preset: "blogsRelated",
      layout: "default",
      alignment: "start",
      background: "soft",
      motion: "none"
    }
  }
} as const;

// Existing installations may already have staff-edited or archived defaults.
// Only register the missing identity. Applying it to compositions is a separate CMS action.
export async function ensureRelatedArticlesBlock(
  tx: Pick<Prisma.TransactionClient, "blockDefinition" | "widgetDefinition">
) {
  const entry = blockCatalog.find(({ key }) => key === relatedArticlesKey);
  if (!entry) throw new Error("Related Articles is missing from the Block catalogue.");
  const { id } = await tx.widgetDefinition.findUniqueOrThrow({
    where: { key: entry.rendererKey, status: "ACTIVE" },
    select: { id: true }
  });
  const block = await tx.blockDefinition.upsert({
    where: { key: entry.key },
    update: {},
    create: {
      key: entry.key,
      nameAr: entry.nameAr,
      nameEn: entry.nameEn,
      descriptionAr: entry.descriptionAr,
      descriptionEn: entry.descriptionEn,
      category: entry.category,
      styleKey: entry.styleKey,
      widgetDefinitionId: id,
      catalogRevision: entry.catalogRevision,
      schemaVersion: entry.schemaVersion,
      defaultContentAr: relatedArticlesDefaults.contentAr,
      defaultContentEn: relatedArticlesDefaults.contentEn,
      defaultConfig: relatedArticlesDefaults.config
    }
  });
  if (
    block.status !== "ACTIVE" ||
    block.widgetDefinitionId !== id ||
    block.styleKey !== entry.styleKey
  ) {
    throw new Error("Related Articles is archived or bound to a different renderer.");
  }
  return block;
}
