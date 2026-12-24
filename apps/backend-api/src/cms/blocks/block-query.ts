import type { PagePurpose, Prisma } from "@taskedin/database/client";
import { blockMetadata } from "@taskedin/shared-types-validation";
import type { ListBlocksQueryDto } from "./dto/blocks.dto.js";

const metadata = Object.entries(blockMetadata);

export function readablePages(permissions: readonly string[]): Prisma.PageWhereInput {
  if (!permissions.includes("pages.read")) return { id: { in: [] } };
  const restricted: PagePurpose[] = [];
  if (!permissions.includes("features.read")) restricted.push("FEATURE_DETAIL");
  if (!permissions.includes("blog.read")) restricted.push("BLOG_POST");
  return restricted.length ? { purpose: { notIn: restricted } } : {};
}

export function blockFilter(
  query: ListBlocksQueryDto,
  permissions: readonly string[]
): Prisma.BlockDefinitionWhereInput {
  const { search, family } = query;
  const needle = search?.toLowerCase();
  const aliases = needle
    ? metadata
        .filter(([, value]) =>
          [value.nameEn, value.nameAr, value.previousEn, value.previousAr].some((name) =>
            name.toLowerCase().includes(needle)
          )
        )
        .map(([key]) => key)
    : [];
  return {
    category: query.category || undefined,
    key: family
      ? { in: metadata.filter(([, value]) => value.family === family).map(([key]) => key) }
      : undefined,
    status: query.status,
    pageWidgets: query.pageId
      ? { some: { pageId: query.pageId, page: readablePages(permissions) } }
      : undefined,
    OR: search
      ? [
          { key: { contains: search, mode: "insensitive" } },
          { nameAr: { contains: search, mode: "insensitive" } },
          { nameEn: { contains: search, mode: "insensitive" } },
          { styleKey: { contains: search, mode: "insensitive" } },
          { category: { contains: search, mode: "insensitive" } },
          { key: { in: aliases } }
        ]
      : undefined
  };
}

export function blockPagination(requestedPage: number, pageSize: number, totalItems: number) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const page = Math.min(requestedPage, totalPages);
  return {
    page,
    pageSize,
    totalItems,
    totalPages,
    hasPreviousPage: page > 1,
    hasNextPage: page < totalPages
  };
}
