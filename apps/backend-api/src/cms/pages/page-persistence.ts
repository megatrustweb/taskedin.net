import { BadRequestException } from "@nestjs/common";
import type { Prisma } from "@taskedin/database/client";
import { blockIdentityUpdate } from "../shared/block-identity.js";
import type { PageMetadataDto } from "./dto/pages.dto.js";

export const pageEditorInclude = {
  sourceTemplate: true,
  parent: true,
  children: true,
  widgets: {
    include: {
      widgetDefinition: true,
      blockDefinition: true,
      sourceTemplate: {
        select: { id: true, key: true, nameAr: true, nameEn: true, revision: true }
      },
      sourceTemplateSection: { select: { id: true, ordering: true } }
    },
    orderBy: [{ ordering: "asc" }, { id: "asc" }]
  }
} satisfies Prisma.PageInclude;

export function pageMetadata(dto: PageMetadataDto) {
  return {
    titleAr: dto.titleAr.trim(),
    titleEn: dto.titleEn.trim(),
    slugAr: normalizeSlug(dto.slugAr),
    slugEn: normalizeSlug(dto.slugEn),
    parentId: dto.parentId || null,
    seoJson: compactJson(dto.seo),
    ogJson: compactJson(dto.openGraph),
    canonicalUrlAr: dto.canonicalUrlAr?.trim() || null,
    canonicalUrlEn: dto.canonicalUrlEn?.trim() || null,
    indexable: dto.indexable ?? true
  };
}

export function normalizeSlug(value: string): string {
  const slug = value
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
  if (!slug) throw new BadRequestException("Page slugs must contain letters or numbers.");
  return slug;
}

function compactJson(value?: object): Prisma.InputJsonObject {
  return Object.fromEntries(
    Object.entries(value ?? {}).flatMap(([key, current]) => {
      const normalized = typeof current === "string" ? current.trim() : current;
      return normalized === undefined || normalized === "" ? [] : [[key, normalized]];
    })
  ) as Prisma.InputJsonObject;
}

export function normalizePage<
  Page extends {
    widgets?: Array<{
      widgetDefinitionId: string;
      widgetDefinition?: unknown;
      [key: string]: unknown;
    }>;
    sections?: unknown[];
  }
>(page: Page) {
  const { widgets, ...metadata } = page;
  return {
    ...metadata,
    sections:
      widgets?.map(({ widgetDefinitionId, widgetDefinition, ...section }) => ({
        ...section,
        ...(section.blockDefinition && typeof section.blockDefinition === "object"
          ? {
              blockDefinition: {
                ...section.blockDefinition,
                ...blockIdentityUpdate(section.blockDefinition)
              }
            }
          : {}),
        rendererDefinitionId: widgetDefinitionId,
        renderer: widgetDefinition
      })) ??
      page.sections ??
      []
  };
}
