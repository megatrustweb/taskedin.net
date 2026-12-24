import { BadRequestException } from "@nestjs/common";
import type { Page, Prisma } from "@taskedin/database/client";
import { featureDetailTemplates } from "@taskedin/shared-types-validation";
import { featureCardData } from "../../content/feature-card-details.js";
import type {
  CreateBlogPageDto,
  CreateFeaturePageDto,
  UpdateBlogPageTaxonomyDto
} from "./dto/pages.dto.js";

export type EditorialPageInput =
  | { scope: "features"; input: CreateFeaturePageDto; canApplyTemplates?: boolean }
  | { scope: "blogs"; input: CreateBlogPageDto };

export const editorialPageDefaults = {
  features: {
    purpose: "FEATURE_DETAIL",
    parent: "FEATURES_INDEX",
    template: featureDetailTemplates[0].key
  },
  blogs: { purpose: "BLOG_POST", parent: "BLOG_INDEX", template: "blog_post_template" }
} as const;

export async function createEditorialRecord(
  tx: Prisma.TransactionClient,
  page: Page,
  editorial: EditorialPageInput,
  actorId?: string
) {
  if (editorial.scope === "features") {
    const { categoryId, details } = editorial.input;
    if (
      !(await tx.featureCategory.findUnique({ where: { id: categoryId }, select: { id: true } }))
    ) {
      throw new BadRequestException("Select an existing Feature Category.");
    }
    await tx.feature.create({
      data: {
        pageId: page.id,
        categoryId,
        ...(await featureCardData(tx, details))
      }
    });
    return;
  }
  await updateEditorialBlog(tx, page, editorial.input, actorId);
}

export async function updateEditorialBlog(
  tx: Prisma.TransactionClient,
  page: Page,
  taxonomy: Omit<UpdateBlogPageTaxonomyDto, "expectedVersion">,
  actorId?: string
) {
  const {
    categoryId,
    tagIds,
    excerptAr,
    excerptEn,
    ctaLabelAr,
    ctaLabelEn,
    authorNameAr,
    authorNameEn,
    readingTimeMinutesAr,
    readingTimeMinutesEn,
    coverMediaId,
    isFeatured,
    featuredOrder
  } = taxonomy;
  const presentation = {
    excerptAr,
    excerptEn,
    ctaLabelAr,
    ctaLabelEn,
    authorNameAr,
    authorNameEn,
    readingTimeMinutesAr,
    readingTimeMinutesEn,
    coverMediaId,
    isFeatured: isFeatured ?? undefined,
    featuredOrder: featuredOrder ?? undefined
  };
  if (
    coverMediaId &&
    !(await tx.mediaFile.findFirst({
      where: { id: coverMediaId, deletedAt: null, mimeType: { startsWith: "image/" } },
      select: { id: true }
    }))
  ) {
    throw new BadRequestException("Select an available cover image from the media library.");
  }
  if (
    categoryId &&
    !(await tx.blogCategory.findUnique({ where: { id: categoryId }, select: { id: true } }))
  ) {
    throw new BadRequestException("Select an existing Blog Category.");
  }
  if (
    tagIds?.length &&
    (await tx.blogTag.count({ where: { id: { in: tagIds } } })) !== tagIds.length
  ) {
    throw new BadRequestException("Select existing Blog Tags.");
  }
  return tx.blogPost.upsert({
    where: { pageId: page.id },
    create: {
      ...presentation,
      pageId: page.id,
      categoryId,
      titleAr: page.titleAr,
      titleEn: page.titleEn,
      slugAr: page.slugAr,
      slugEn: page.slugEn,
      status: page.status,
      publishedAt: page.publishedAt,
      indexable: page.indexable,
      createdById: actorId,
      updatedById: actorId,
      tags: tagIds?.length ? { create: tagIds.map((tagId) => ({ tagId })) } : undefined
    },
    update: {
      ...presentation,
      publishedAt: page.publishedAt,
      categoryId,
      updatedById: actorId,
      tags: tagIds ? { deleteMany: {}, create: tagIds.map((tagId) => ({ tagId })) } : undefined
    },
    include: { tags: { include: { tag: true } } }
  });
}
