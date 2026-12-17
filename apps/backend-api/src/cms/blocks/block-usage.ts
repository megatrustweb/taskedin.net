import type { Prisma, WidgetStatus } from "@taskedin/database/client";
import type { PrismaService } from "../../database/prisma.service.js";
import type { BlockUsageQueryDto } from "./dto/blocks.dto.js";
import { blockPagination, readablePages } from "./block-query.js";

export interface BlockUsage {
  templateCount: number;
  pageCount: number;
}

export async function usageByBlock(
  prisma: PrismaService,
  ids: string[],
  permissions: readonly string[]
) {
  const usage = new Map<string, BlockUsage>();
  if (!ids.length) return usage;
  const [templates, pages] = await Promise.all([
    permissions.includes("templates.read")
      ? prisma.templateSection.groupBy({
          by: ["blockDefinitionId", "templateId"],
          where: { blockDefinitionId: { in: ids } }
        })
      : [],
    permissions.includes("pages.read")
      ? prisma.pageWidget.groupBy({
          by: ["blockDefinitionId", "pageId"],
          where: { blockDefinitionId: { in: ids }, page: readablePages(permissions) }
        })
      : []
  ]);
  for (const id of ids) usage.set(id, { templateCount: 0, pageCount: 0 });
  for (const { blockDefinitionId } of templates) {
    const counts = usage.get(blockDefinitionId);
    if (counts) counts.templateCount += 1;
  }
  for (const { blockDefinitionId } of pages) {
    const counts = usage.get(blockDefinitionId);
    if (counts) counts.pageCount += 1;
  }
  return usage;
}

function visibility(sections: { status: WidgetStatus }[]) {
  const active = sections.filter((section) => section.status === "ACTIVE").length;
  return { active, hidden: sections.length - active };
}

// Page the owners, not the placements. Repeating a block in one composition
// should only make one entry in the list and expose all its visibility states.
export async function blockPageUsage(
  prisma: PrismaService,
  blockDefinitionId: string,
  query: BlockUsageQueryDto,
  permissions: readonly string[]
) {
  const where: Prisma.PageWhereInput = {
    widgets: { some: { blockDefinitionId } },
    ...readablePages(permissions)
  };
  const total = await prisma.page.count({ where });
  const pagination = blockPagination(query.page, query.pageSize, total);
  const pages = await prisma.page.findMany({
    where,
    select: {
      id: true,
      titleAr: true,
      titleEn: true,
      purpose: true,
      status: true,
      widgets: { where: { blockDefinitionId }, select: { status: true } }
    },
    orderBy: [{ titleEn: "asc" }, { id: "asc" }],
    skip: (pagination.page - 1) * query.pageSize,
    take: query.pageSize
  });
  return {
    items: pages.map(({ widgets, ...owner }) => ({ ...owner, ...visibility(widgets) })),
    pagination
  };
}

export async function blockTemplateUsage(
  prisma: PrismaService,
  blockDefinitionId: string,
  query: BlockUsageQueryDto
) {
  const where = { sections: { some: { blockDefinitionId } } };
  const total = await prisma.template.count({ where });
  const pagination = blockPagination(query.page, query.pageSize, total);
  const templates = await prisma.template.findMany({
    where,
    select: {
      id: true,
      nameAr: true,
      nameEn: true,
      purpose: true,
      status: true,
      sections: { where: { blockDefinitionId }, select: { status: true } }
    },
    orderBy: [{ nameEn: "asc" }, { id: "asc" }],
    skip: (pagination.page - 1) * query.pageSize,
    take: query.pageSize
  });
  return {
    items: templates.map(({ sections, nameAr, nameEn, ...owner }) => ({
      ...owner,
      titleAr: nameAr,
      titleEn: nameEn,
      ...visibility(sections)
    })),
    pagination
  };
}
