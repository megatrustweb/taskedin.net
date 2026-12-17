import { Inject, Injectable, NotFoundException, ServiceUnavailableException } from "@nestjs/common";
import { validateCustomCodePolicy } from "@taskedin/cms-page-builder-engine";
import type { Prisma } from "@taskedin/database/client";
import {
  CUSTOM_CODE_BLOCK_KEY,
  CUSTOM_CODE_PRESET,
  CUSTOM_CODE_RENDERER_KEY,
  customCodeWriteSchema,
  publicCustomCodeSourceSchema,
  type PublicCustomCodeSource
} from "@taskedin/shared-types-validation";

import { PrismaService } from "../database/prisma.service.js";
import { isRouteReachablePage } from "./public-route-reachability.js";

const sourceSelect = {
  id: true,
  status: true,
  contentAr: true,
  contentEn: true,
  config: true,
  widgetDefinition: { select: { key: true, status: true } },
  blockDefinition: { select: { key: true, styleKey: true, status: true } },
  page: { select: { id: true, parentId: true, status: true } }
} satisfies Prisma.PageWidgetSelect;

type CustomCodeSection = Prisma.PageWidgetGetPayload<{ select: typeof sourceSelect }>;

@Injectable()
export class PublicCustomCodeService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async resolve(pageWidgetId: string, language: "ar" | "en"): Promise<PublicCustomCodeSource> {
    try {
      return await this.resolveAvailableSource(pageWidgetId, language);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException({
        code: "CUSTOM_CODE_SOURCE_UNAVAILABLE",
        message: "Custom-code source is temporarily unavailable."
      });
    }
  }

  private async resolveAvailableSource(
    pageWidgetId: string,
    language: "ar" | "en"
  ): Promise<PublicCustomCodeSource> {
    const section = await this.prisma.pageWidget.findUnique({
      where: { id: pageWidgetId },
      select: sourceSelect
    });
    if (!isEligibleSection(section)) throw sourceNotFound();

    const routePages = await this.prisma.page.findMany({
      where: { status: "PUBLISHED" },
      select: { id: true, parentId: true }
    });
    const pagesById = new Map(routePages.map((page) => [page.id, page]));
    const routePage = pagesById.get(section.page.id);
    if (!routePage || !isRouteReachablePage(routePage, pagesById)) throw sourceNotFound();

    const source = customCodeWriteSchema.safeParse({
      contentAr: section.contentAr,
      contentEn: section.contentEn,
      config: section.config
    });
    if (!source.success || !validateCustomCodePolicy(source.data).success) {
      throw sourceNotFound();
    }

    const content = language === "ar" ? source.data.contentAr : source.data.contentEn;
    return publicCustomCodeSourceSchema.parse({
      version: 1,
      pageWidgetId,
      language,
      html: content.html,
      frameTitle: content.frameTitle,
      css: source.data.config.css,
      javascript: source.data.config.javascript,
      javascriptEnabled: source.data.config.javascriptEnabled,
      frame: source.data.config.frame
    });
  }
}

function isEligibleSection(section: CustomCodeSection | null): section is CustomCodeSection {
  return Boolean(
    section &&
    section.status === "ACTIVE" &&
    section.page.status === "PUBLISHED" &&
    section.widgetDefinition.status === "ACTIVE" &&
    section.widgetDefinition.key === CUSTOM_CODE_RENDERER_KEY &&
    section.blockDefinition?.status === "ACTIVE" &&
    section.blockDefinition.key === CUSTOM_CODE_BLOCK_KEY &&
    section.blockDefinition.styleKey === CUSTOM_CODE_PRESET
  );
}

function sourceNotFound(): NotFoundException {
  return new NotFoundException({
    code: "CUSTOM_CODE_SOURCE_NOT_FOUND",
    message: "Published custom-code source was not found."
  });
}
