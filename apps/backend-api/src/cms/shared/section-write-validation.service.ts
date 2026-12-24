import { BadRequestException, Inject, Injectable } from "@nestjs/common";
import type { Prisma } from "@taskedin/database/client";
import {
  CUSTOM_CODE_RENDERER_KEY,
  isLocalizedImages,
  type ComparisonGroup
} from "@taskedin/shared-types-validation";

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

  async validate(
    input: ValidateSectionWriteInput,
    client: Prisma.TransactionClient = this.prisma
  ): Promise<ValidatedSectionWrite> {
    const renderer = await client.widgetDefinition.findUnique({
      where: { id: input.rendererDefinitionId },
      select: { key: true }
    });
    if (!renderer) throw new BadRequestException("Renderer definition does not exist.");
    if (renderer.key === CUSTOM_CODE_RENDERER_KEY) return validateCustomCodeWrite(input);

    const config = normalizeSectionConfig(renderer.key, input.config);
    const content = normalizeSectionContent(renderer.key, input.contentAr, input.contentEn, config);
    if (renderer.key === "comparison_table") {
      // normalizeSectionConfig has already parsed the table schema.
      const groups =
        (config as { comparisonGroups?: ComparisonGroup[] } | undefined)?.comparisonGroups ?? [];
      await validateSectionImages(
        client,
        groups.flatMap((group, i) =>
          group.rows.flatMap((row, j) =>
            row.iconMediaId
              ? [
                  {
                    id: row.iconMediaId,
                    path: `config.comparisonGroups.${i}.rows.${j}.iconMediaId`
                  }
                ]
              : []
          )
        )
      );
    }
    const gallery =
      renderer.key === "media_gallery" && presentationPreset(config) === "featureDetailMedia";
    if (gallery) {
      const items = content.contentEn.mediaItems;
      // Feature Detail validates paired IDs and ordering before resolving Media Library references.
      if (Array.isArray(items)) {
        await validateSectionImages(
          client,
          items.flatMap((item, index) => {
            if (
              !item ||
              typeof item !== "object" ||
              Array.isArray(item) ||
              typeof item.mediaId !== "string"
            )
              return [];
            return [
              { id: item.mediaId, path: `contentEn.mediaItems.${index}.mediaId`, allowVideo: true }
            ];
          })
        );
      }
    }
    const images = input.config?.localizedImages;
    if (isLocalizedImages(images)) {
      await validateSectionImages(
        client,
        images.flatMap((item, index) =>
          (["mediaIdEn", "mediaIdAr"] as const).flatMap((key) =>
            item[key]
              ? [
                  {
                    id: item[key],
                    path: `config.localizedImages.${index}.${key}`,
                    ...(gallery && item.path[0] === "mediaItems" && { allowVideo: true })
                  }
                ]
              : []
          )
        )
      );
    }
    if (renderer.key === "blog_post_content" || renderer.key === "feature_guide") {
      await validateBlogMedia(client, content, input.config?.coverMediaId, "coverMediaId");
    }
    if (renderer.key === "inner_hero" && (presentationPreset(config) ?? "default") === "default") {
      await validateBlogMedia(client, null, input.config?.mediaId, "mediaId");
    }
    const quote =
      renderer.key === "cards_grid" && presentationPreset(config) === "testimonialCarousel";
    const benefits =
      (renderer.key === "benefits" && presentationPreset(config) === "mediaSplit") ||
      (renderer.key === "hero" && presentationPreset(config) === "homeHeroV2") ||
      (renderer.key === "cta_banner" &&
        ["default", "featuresIndex", "blogsIndexCta", "pricingCta"].includes(
          presentationPreset(config) ?? "default"
        ));
    if (renderer.key === "hero" && presentationPreset(config) === "homeHeroV2") {
      for (const lang of ["contentAr", "contentEn"] as const) {
        const logos = content[lang].evidenceLogos;
        if (Array.isArray(logos))
          await validateSectionImages(
            client,
            logos.flatMap((row, index) => {
              const id =
                row && typeof row === "object" && !Array.isArray(row) ? row.mediaId : undefined;
              return typeof id === "string" && id.trim()
                ? [{ id: id.trim(), path: lang + ".evidenceLogos." + index + ".mediaId" }]
                : [];
            })
          );
      }
    }
    const accents =
      renderer.key === "inner_hero" &&
      ["aboutHero", "contactHero"].includes(presentationPreset(config) ?? "");
    const points = renderer.key === "rich_text" && presentationPreset(config) === "aboutStory";
    const badges = renderer.key === "cta_banner" && presentationPreset(config) === "aboutCta";
    if (quote || benefits || accents || points || badges) {
      let collection = "benefits";
      if (quote) collection = "testimonials";
      else if (accents) collection = "accents";
      else if (points) collection = "bullets";
      else if (badges) collection = "badges";
      const field = quote ? "mediaId" : "iconMediaId";
      const rows = content.contentEn[collection];
      if (Array.isArray(rows))
        await validateSectionImages(
          client,
          rows.flatMap((row, index) => {
            if (!row || typeof row !== "object" || Array.isArray(row)) return [];
            const id = row[field];
            return typeof id === "string" && id.trim()
              ? [{ id: id.trim(), path: `contentEn.${collection}.${index}.${field}` }]
              : [];
          })
        );
    }
    if (renderer.key === "logo_grid" && presentationPreset(config) === "integrationsOrbit") {
      const id = input.config?.hubMediaId;
      if (typeof id === "string" && id.trim()) {
        await validateSectionImages(client, [{ id: id.trim(), path: "config.hubMediaId" }]);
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
            const key =
              cardsKey === "cards_grid" && presentationPreset(config) !== "aboutCapabilities"
                ? "imageMediaId"
                : "mediaId";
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
        (await client.featureCategory.count({
          where: { id: { in: [...categoryIds] } }
        })) !== categoryIds.size
      ) {
        throw new BadRequestException("Select existing categories for linked cards.");
      }
      await validateSectionImages(client, overrides);
      if (
        featurePageIds.size &&
        (await client.feature.count({
          where: { pageId: { in: [...featurePageIds] }, page: { purpose: "FEATURE_DETAIL" } }
        })) !== featurePageIds.size
      ) {
        throw new BadRequestException("Select existing features for linked cards.");
      }
      if (presentationRefs.length) {
        const presentations = await client.featureCardPresentation.findMany({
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
