import { BadRequestException, Inject, Injectable } from "@nestjs/common";
import type { Prisma } from "@taskedin/database/client";

import { PrismaService } from "../../database/prisma.service.js";
import { collectPublicMediaIds } from "../../public/public-media.js";
import {
  validatePagePurposeReadiness,
  validatePublishedCustomCodeSections,
  validatePublicMediaReadiness
} from "../cms-publication-validation.js";

@Injectable()
export class PagePublicationService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async validateMany(
    pageIds: readonly string[],
    database: Pick<Prisma.TransactionClient, "page" | "requestType" | "mediaFile"> = this.prisma
  ): Promise<void> {
    const pages = await database.page.findMany({
      where: { id: { in: [...pageIds] } },
      select: {
        id: true,
        purpose: true,
        blogPost: { select: { id: true } },
        widgets: {
          where: { status: "ACTIVE", widgetDefinition: { status: "ACTIVE" } },
          select: {
            id: true,
            status: true,
            config: true,
            contentAr: true,
            contentEn: true,
            widgetDefinition: { select: { key: true } }
          }
        }
      }
    });
    const activeRequestTypeCount = pages.some((page) => page.purpose === "CONTACT")
      ? await database.requestType.count({ where: { isActive: true } })
      : 0;
    const invalidPages: Array<{
      pageId: string;
      issues: Array<{ code: string; message: string }>;
    }> = pages.flatMap((page) => {
      const readiness = validatePagePurposeReadiness({
        purpose: page.purpose,
        sections: page.widgets.map((section) => ({
          status: section.status,
          rendererKey: section.widgetDefinition.key
        })),
        hasBlogPost: Boolean(page.blogPost),
        activeRequestTypeCount
      });
      const customCode = validatePublishedCustomCodeSections(
        page.widgets.map((section) => ({
          id: section.id,
          status: section.status,
          rendererKey: section.widgetDefinition.key,
          contentAr: section.contentAr,
          contentEn: section.contentEn,
          config: section.config
        }))
      );
      const issues = [...readiness.issues, ...customCode.issues];
      return issues.length === 0 ? [] : [{ pageId: page.id, issues }];
    });

    const mediaIds = collectPublicMediaIds(pages);
    const mediaFiles = mediaIds.length
      ? await database.mediaFile.findMany({
          where: { id: { in: mediaIds }, deletedAt: null },
          select: {
            id: true,
            publicUrl: true,
            storageKey: true,
            storageProvider: true
          }
        })
      : [];
    const media = await validatePublicMediaReadiness({ mediaFiles, mediaIds });
    if (media.missingIds.length > 0) {
      invalidPages.push({
        pageId: "media",
        issues: [
          {
            code: "MEDIA_MISSING",
            message: `Missing media: ${media.missingIds.slice(0, 10).join(", ")}.`
          }
        ]
      });
    }
    if (invalidPages.length > 0) {
      throw new BadRequestException({
        code: "PAGE_PUBLICATION_INVALID",
        message: "One or more pages do not meet publication requirements.",
        pages: invalidPages
      });
    }
  }
}
