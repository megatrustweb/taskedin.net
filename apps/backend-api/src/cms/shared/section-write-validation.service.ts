import { BadRequestException, Inject, Injectable } from "@nestjs/common";
import { CUSTOM_CODE_RENDERER_KEY } from "@taskedin/shared-types-validation";

import { PrismaService } from "../../database/prisma.service.js";
import { validateBlogMedia } from "./blog-section-validation.js";
import { validateSectionImages } from "./section-image-validation.js";
import {
  normalizeSectionConfig,
  presentationPreset,
  type NormalizedSectionConfig
} from "./section-config-validation.js";
import {
  normalizeSectionContent,
  type NormalizedSectionContent
} from "./section-content-validation.js";
import {
  validateCustomCodeWrite,
  type ValidatedCustomCodeWrite
} from "./custom-code-write-validation.js";

export interface ValidateSectionWriteInput {
  rendererDefinitionId: string;
  contentAr: Record<string, unknown>;
  contentEn: Record<string, unknown>;
  config?: Record<string, unknown> | null;
}

export interface ValidatedSectionWrite extends NormalizedSectionContent {
  config: NormalizedSectionConfig;
  auditMetadata?: ValidatedCustomCodeWrite["auditMetadata"];
}

@Injectable()
export class SectionWriteValidationService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async validate(input: ValidateSectionWriteInput): Promise<ValidatedSectionWrite> {
    const renderer = await this.prisma.widgetDefinition.findUnique({
      where: { id: input.rendererDefinitionId },
      select: { key: true }
    });
    if (!renderer) throw new BadRequestException("Renderer definition does not exist.");
    if (renderer.key === CUSTOM_CODE_RENDERER_KEY) return validateCustomCodeWrite(input);

    const config = normalizeSectionConfig(renderer.key, input.config);
    const content = normalizeSectionContent(renderer.key, input.contentAr, input.contentEn, config);
    if (renderer.key === "blog_post_content" || renderer.key === "feature_guide") {
      await validateBlogMedia(this.prisma, content, input.config?.coverMediaId, "coverMediaId");
    }
    if (renderer.key === "inner_hero" && (presentationPreset(config) ?? "default") === "default") {
      await validateBlogMedia(this.prisma, null, input.config?.mediaId, "mediaId");
    }
    if (renderer.key === "benefits" && presentationPreset(config) === "mediaSplit") {
      const rows = content.contentEn.benefits;
      if (Array.isArray(rows))
        await validateSectionImages(
          this.prisma,
          rows.flatMap((row, index) => {
            if (!row || typeof row !== "object" || Array.isArray(row) || !("iconMediaId" in row))
              return [];
            const id = row.iconMediaId;
            return typeof id === "string" && id.trim()
              ? [{ id: id.trim(), path: `contentEn.benefits.${index}.iconMediaId` }]
              : [];
          })
        );
    }
    if (renderer.key === "logo_grid" && presentationPreset(config) === "integrationsOrbit") {
      const id = input.config?.hubMediaId;
      if (typeof id === "string" && id.trim()) {
        await validateSectionImages(this.prisma, [{ id: id.trim(), path: "config.hubMediaId" }]);
      }
    }
    const cardsKey = renderer.key === "cards_grid" ? "cards_grid" : "featureHighlights";
    if (renderer.key === "cards_grid" || renderer.key === "feature_listing") {
      const featurePageIds = new Set<string>();
      const categoryIds = new Set<string>();
      const overrides: { id: string; path: string }[] = [];
      const presentationRefs: { id: string; pageId: string }[] = [];
      for (const locale of [content.contentAr, content.contentEn]) {
        const cards = locale[cardsKey];
        if (!Array.isArray(cards)) continue;
        for (const [index, card] of cards.entries()) {
          if (
            card &&
            typeof card === "object" &&
            "featureCategoryId" in card &&
            typeof card.featureCategoryId === "string"
          ) {
            categoryIds.add(card.featureCategoryId);
            const key = cardsKey === "cards_grid" ? "imageMediaId" : "mediaId";
            const id = (card as Record<string, unknown>)[key];
            if (locale === content.contentEn && typeof id === "string" && id) {
              overrides.push({ id, path: `contentEn.${cardsKey}.${index}.${key}` });
            }
          }
          if (
            card &&
            typeof card === "object" &&
            "featurePageId" in card &&
            typeof card.featurePageId === "string"
          ) {
            featurePageIds.add(card.featurePageId);
            if ("featurePresentationId" in card && typeof card.featurePresentationId === "string") {
              presentationRefs.push({ id: card.featurePresentationId, pageId: card.featurePageId });
            }
          }
        }
      }
      if (
        categoryIds.size &&
        (await this.prisma.featureCategory.count({
          where: { id: { in: [...categoryIds] } }
        })) !== categoryIds.size
      ) {
        throw new BadRequestException("Select existing categories for linked cards.");
      }
      await validateSectionImages(this.prisma, overrides);
      if (
        featurePageIds.size &&
        (await this.prisma.feature.count({
          where: { pageId: { in: [...featurePageIds] }, page: { purpose: "FEATURE_DETAIL" } }
        })) !== featurePageIds.size
      ) {
        throw new BadRequestException("Select existing features for linked cards.");
      }
      if (presentationRefs.length) {
        const presentations = await this.prisma.featureCardPresentation.findMany({
          where: {
            id: { in: [...new Set(presentationRefs.map(({ id }) => id))] },
            preset: presentationPreset(config) ?? ""
          },
          select: { id: true, feature: { select: { pageId: true } } }
        });
        const owners = new Map(presentations.map(({ id, feature }) => [id, feature.pageId]));
        if (presentationRefs.some(({ id, pageId }) => owners.get(id) !== pageId)) {
          throw new BadRequestException(
            "The saved card does not belong to the selected feature and block."
          );
        }
      }
    }
    return { ...content, config };
  }
}
