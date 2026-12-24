import type { PageStatus, Prisma } from "@taskedin/database/client";
import type { PrismaService } from "../../database/prisma.service.js";
import type { ListPagesQueryDto } from "./dto/pages.dto.js";
import { editorialPageDefaults } from "./editorial-page-record.js";
import { hiddenPurposes } from "./page-domain.guard.js";
import { normalizeSlug } from "./page-persistence.js";

export async function listPages(
  prisma: PrismaService,
  filters: ListPagesQueryDto,
  permissions?: readonly string[]
) {
  const hidden = permissions ? hiddenPurposes(permissions) : [];
  const search = filters.search || undefined;
  const { categoryId, tagId, scope } = filters;
  const taxonomyNames = { id: true, nameAr: true, nameEn: true } as const;
  const where: Prisma.PageWhereInput = {
    ...(hidden.length ? { AND: [{ purpose: { notIn: hidden } }] } : {}),
    ...(filters.scope
      ? {
          purpose:
            filters.scope === "general"
              ? { notIn: ["FEATURE_DETAIL", "BLOG_POST"] }
              : editorialPageDefaults[filters.scope].purpose
        }
      : {}),
    ...(scope === "features" && categoryId ? { feature: { is: { categoryId } } } : {}),
    ...(scope === "blogs" && (categoryId || tagId)
      ? {
          blogPost: {
            is: {
              categoryId,
              tags: tagId ? { some: { tagId } } : undefined
            }
          }
        }
      : {}),
    status: filters.status as PageStatus | undefined,
    parentId: filters.parentId,
    sourceTemplateId: filters.templateId,
    OR: search
      ? [
          { titleAr: { contains: search, mode: "insensitive" } },
          { titleEn: { contains: search, mode: "insensitive" } },
          { slugAr: { contains: search, mode: "insensitive" } },
          { slugEn: { contains: search, mode: "insensitive" } }
        ]
      : undefined
  };
  // Options span all matching pages, including references to archived templates.
  // Ignore only the current template so the editor can switch directly to another.
  const [totalItems, sourceTemplates] = await Promise.all([
    prisma.page.count({ where }),
    scope === "features" || scope === "blogs"
      ? prisma.template.findMany({
          where: { sourcePages: { some: { ...where, sourceTemplateId: undefined } } },
          select: taxonomyNames,
          orderBy: [{ nameEn: "asc" }, { id: "asc" }]
        })
      : undefined
  ]);
  const totalPages = Math.max(1, Math.ceil(totalItems / filters.pageSize));
  const page = Math.min(filters.page, totalPages);
  const items = await prisma.page.findMany({
    where,
    include: {
      sourceTemplate: true,
      parent: true,
      ...(scope === "features"
        ? { feature: { select: { category: { select: taxonomyNames } } } }
        : {}),
      ...(scope === "blogs"
        ? {
            blogPost: {
              select: {
                category: { select: taxonomyNames },
                tags: {
                  select: { tag: { select: taxonomyNames } },
                  orderBy: [{ tag: { ordering: "asc" } }, { tagId: "asc" }]
                }
              }
            }
          }
        : {})
    },
    orderBy: [{ updatedAt: "desc" }, { id: "asc" }],
    skip: (page - 1) * filters.pageSize,
    take: filters.pageSize
  });
  return {
    items,
    ...(sourceTemplates && { sourceTemplates }),
    pagination: {
      page,
      pageSize: filters.pageSize,
      totalItems,
      totalPages,
      hasPreviousPage: page > 1,
      hasNextPage: page < totalPages
    }
  };
}

export function pageOptions(prisma: PrismaService, permissions?: readonly string[]) {
  const hidden = permissions ? hiddenPurposes(permissions) : [];
  return prisma.page.findMany({
    ...(hidden.length ? { where: { purpose: { notIn: hidden } } } : {}),
    select: {
      id: true,
      titleAr: true,
      titleEn: true,
      slugAr: true,
      slugEn: true,
      purpose: true,
      status: true,
      parentId: true
    },
    orderBy: [{ titleEn: "asc" }, { id: "asc" }]
  });
}

export async function slugAvailability(
  prisma: PrismaService,
  value: string,
  language: "ar" | "en",
  excludeId?: string
) {
  const slug = normalizeSlug(value);
  const existing = await prisma.page.findFirst({
    where: {
      id: excludeId ? { not: excludeId } : undefined,
      [language === "ar" ? "slugAr" : "slugEn"]: slug
    },
    select: { id: true }
  });
  return { available: !existing, slug };
}
