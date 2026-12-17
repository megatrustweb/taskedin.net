import { Inject, Injectable } from "@nestjs/common";

import { PrismaService } from "../../database/prisma.service.js";

export type TemplateUsageClient = Pick<PrismaService, "page" | "pageWidget">;

export interface TemplateDependencyPage {
  id: string;
  titleAr: string;
  titleEn: string;
  compositionMode: "TEMPLATE" | "CUSTOM";
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  slugAr: string;
  slugEn: string;
  parent: { slugAr: string; slugEn: string } | null;
}

export interface TemplateDependencies {
  pageCount: number;
  pages: TemplateDependencyPage[];
}

@Injectable()
export class TemplateUsageService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async dependencies(
    templateId: string,
    client: TemplateUsageClient = this.prisma
  ): Promise<TemplateDependencies> {
    const [directPages, sectionPages] = await Promise.all([
      client.page.findMany({
        where: { sourceTemplateId: templateId },
        select: { id: true }
      }),
      client.pageWidget.findMany({
        where: { sourceTemplateId: templateId },
        select: { pageId: true }
      })
    ]);
    const ids = uniqueSorted([
      ...directPages.map((page) => page.id),
      ...sectionPages.map((section) => section.pageId)
    ]);
    if (ids.length === 0) return { pageCount: 0, pages: [] };

    const pages = await client.page.findMany({
      where: { id: { in: ids } },
      select: {
        id: true,
        titleAr: true,
        titleEn: true,
        compositionMode: true,
        status: true,
        slugAr: true,
        slugEn: true,
        parent: { select: { slugAr: true, slugEn: true } }
      },
      orderBy: [{ updatedAt: "desc" }, { id: "asc" }],
      take: 100
    });
    return { pageCount: ids.length, pages };
  }

  async counts(templateIds: string[]): Promise<Map<string, number>> {
    if (templateIds.length === 0) return new Map();
    const [directPages, sectionPages] = await Promise.all([
      this.prisma.page.findMany({
        where: { sourceTemplateId: { in: templateIds } },
        select: { id: true, sourceTemplateId: true }
      }),
      this.prisma.pageWidget.findMany({
        where: { sourceTemplateId: { in: templateIds } },
        select: { pageId: true, sourceTemplateId: true }
      })
    ]);
    const pagesByTemplate = new Map<string, Set<string>>();
    for (const reference of [...directPages, ...sectionPages]) {
      if (!reference.sourceTemplateId) continue;
      const pages = pagesByTemplate.get(reference.sourceTemplateId) ?? new Set<string>();
      pages.add("id" in reference ? reference.id : reference.pageId);
      pagesByTemplate.set(reference.sourceTemplateId, pages);
    }
    return new Map(
      templateIds.map((templateId) => [templateId, pagesByTemplate.get(templateId)?.size ?? 0])
    );
  }
}

function uniqueSorted(ids: string[]): string[] {
  return [...new Set(ids)].sort((left, right) => left.localeCompare(right));
}
