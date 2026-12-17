import { ConflictException, NotFoundException } from "@nestjs/common";
import { Prisma } from "@taskedin/database/client";
import type { AuditService } from "../audit/audit.service.js";
import { deletionDestinations } from "../cms/deletions/deletion-destinations.js";
import { lockDestinations } from "../cms/deletions/deletion-lock.js";
import { pageFields, type Subject } from "../cms/deletions/deletion-subject.js";
import type { PrismaService } from "../database/prisma.service.js";

const taxonomies = {
  featureCategory: {
    table: Prisma.sql`"FeatureCategory"`,
    entityType: "FeatureCategory",
    action: "feature_category.delete",
    remove: (tx: Prisma.TransactionClient, id: string) =>
      tx.featureCategory.deleteMany({ where: { id, features: { none: {} } } })
  },
  blogCategory: {
    table: Prisma.sql`"BlogCategory"`,
    entityType: "BlogCategory",
    action: "blog_category.delete",
    remove: (tx: Prisma.TransactionClient, id: string) =>
      tx.blogCategory.deleteMany({ where: { id, posts: { none: {} } } })
  },
  blogTag: {
    table: Prisma.sql`"BlogTag"`,
    entityType: "BlogTag",
    action: "blog_tag.delete",
    remove: (tx: Prisma.TransactionClient, id: string) =>
      tx.blogTag.deleteMany({ where: { id, posts: { none: {} } } })
  }
} as const;

export type EditorialTaxonomyKind = keyof typeof taxonomies;

const pageDependency = { id: true, titleAr: true, titleEn: true, status: true } as const;
const blogDependency = { ...pageDependency, pageId: true } as const;

// Section links are stored in JSON, outside the Feature foreign key.
async function checkCategoryCards(
  tx: Pick<Prisma.TransactionClient, "pageWidget" | "templateSection" | "blockDefinition">,
  id: string
) {
  const filters = ["cards_grid", "featureHighlights"].map((key) => ({
    path: [key],
    array_contains: [{ featureCategoryId: id }]
  }));
  const where = { OR: filters.flatMap((filter) => [{ contentAr: filter }, { contentEn: filter }]) };
  const defaults = {
    OR: filters.flatMap((filter) => [{ defaultContentAr: filter }, { defaultContentEn: filter }])
  };
  if (
    (await tx.pageWidget.findFirst({ where, select: { id: true } })) ||
    (await tx.templateSection.findFirst({ where, select: { id: true } })) ||
    (await tx.blockDefinition.findFirst({ where: defaults, select: { id: true } }))
  ) {
    throw new ConflictException({
      code: "FEATURE_CATEGORY_IN_CARDS",
      message:
        "Remove the category from cards on pages, templates and block defaults before deleting it."
    });
  }
}

export async function editorialTaxonomyDependencies(
  prisma: PrismaService,
  kind: EditorialTaxonomyKind,
  id: string
) {
  if (kind === "featureCategory") {
    const category = await prisma.featureCategory.findUnique({
      where: { id },
      select: {
        features: {
          select: { page: { select: pageDependency } },
          orderBy: [{ page: { titleEn: "asc" } }, { id: "asc" }]
        }
      }
    });
    if (category) {
      if (!category.features.length) await checkCategoryCards(prisma, id);
      return category.features.map(({ page }) => ({ ...page, pageId: page.id }));
    }
  } else if (kind === "blogCategory") {
    const category = await prisma.blogCategory.findUnique({
      where: { id },
      select: {
        posts: { select: blogDependency, orderBy: [{ titleEn: "asc" }, { id: "asc" }] }
      }
    });
    if (category) return category.posts;
  } else {
    const tag = await prisma.blogTag.findUnique({
      where: { id },
      select: {
        posts: {
          select: { blogPost: { select: blogDependency } },
          orderBy: [{ blogPost: { titleEn: "asc" } }, { blogPostId: "asc" }]
        }
      }
    });
    if (tag) return tag.posts.map(({ blogPost }) => blogPost);
  }
  throw new NotFoundException("Editorial taxonomy record not found.");
}

export function deleteUnusedEditorialTaxonomy(
  prisma: PrismaService,
  audit: AuditService,
  kind: EditorialTaxonomyKind,
  id: string,
  actorId?: string
) {
  const taxonomy = taxonomies[kind];
  return prisma.$transaction(
    async (tx) => {
      await lockDestinations(tx);
      // Foreign-key writers need a key-share lock on the same row. Holding this lock
      // through the dependency check prevents a late attachment from being removed.
      const [record] = await tx.$queryRaw<NonNullable<Subject["taxonomy"]>[]>`
      SELECT id,"slugAr","slugEn","updatedAt" FROM ${taxonomy.table} WHERE id = ${id} FOR UPDATE
    `;
      if (!record) throw new NotFoundException("Editorial taxonomy record not found.");
      if (kind === "featureCategory") await checkCategoryCards(tx, id);
      // Keep legacy DELETE limited to unused entries, including references in JSON and managed links.
      const { blockers } = await deletionDestinations(
        tx,
        { kind, id },
        {
          taxonomy: record,
          owner: undefined,
          features: [],
          posts: [],
          pageIds: new Set(),
          allPages: await tx.page.findMany({ select: pageFields, orderBy: { id: "asc" } })
        },
        { permissions: [] }
      );
      const removed = blockers.length ? { count: 0 } : await taxonomy.remove(tx, id);
      if (!removed.count) {
        throw new ConflictException({
          code: "TAXONOMY_IN_USE",
          message: "This record is linked to content and cannot be deleted."
        });
      }
      await audit.write(
        { actorId, action: taxonomy.action, entityType: taxonomy.entityType, entityId: id },
        tx
      );
      return { id };
    },
    { isolationLevel: "ReadCommitted", timeout: 10000 }
  );
}
