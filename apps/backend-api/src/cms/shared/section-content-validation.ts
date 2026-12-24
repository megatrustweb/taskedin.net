import { BadRequestException } from "@nestjs/common";
import type { Prisma } from "@taskedin/database/client";
import { sanitizePolicyRichText } from "@taskedin/cms-page-builder-engine";
import {
  CUSTOM_CODE_RENDERER_KEY,
  publicChecklistContentSchema,
  publicDeviceHeroContentSchema,
  publicListBannerContentSchema,
  publicActionBannerContentSchema,
  publicIntegrationIconKeys,
  publicIntegrationsContentSchema,
  publicBackdropCarouselContentSchema,
  publicPlatformCapabilitiesContentSchema,
  publicPolicyCtaContentSchema,
  publicPolicyDocumentContentSchema,
  publicPolicyHeroContentSchema,
  publicPolicyRelatedContentSchema,
  publicQuoteCarouselContentSchema,
  publicSolutionTabsContentSchema,
  publicShowcaseSliderContentSchema
} from "@taskedin/shared-types-validation";

import {
  articleGridLabels,
  blogContentSchema,
  featuredArticleLabels,
  heroOverridesSchema,
  relatedArticleLabels
} from "./blog-section-validation.js";
import { presentationPreset } from "./section-config-validation.js";
import {
  aboutHeroContent,
  aboutBadgeIcons,
  aboutPrincipleEffects,
  aboutReasonIcons,
  aboutCapabilityContent,
  aboutStoryIcons,
  aboutExamples
} from "./about-section-validation.js";
import { logoMarqueeContent } from "./logo-marquee-validation.js";
import { normalizeFeatureDetailSectionContent } from "./feature-detail-section-validation.js";
import { safeSectionValidationException, zodSectionIssues } from "./section-validation-error.js";
import { validateAndCompareManagedRepeatedItems } from "./section-write-validation.helpers.js";
import { z, type ZodIssue } from "zod";

const stepIcons = z.object({
  steps: z
    .array(
      z.object({ id: z.string().optional(), iconKey: z.enum(publicIntegrationIconKeys).optional() })
    )
    .optional()
});

export interface NormalizedSectionContent {
  contentAr: Prisma.InputJsonObject;
  contentEn: Prisma.InputJsonObject;
}

const structuredPresets = new Set([
  "showcaseSlider",
  "testimonialCarousel",
  "featuresWheelV2",
  "solutionTabs",
  "capabilityColumns",
  "useCasesSlider",
  "integrationsOrbit",
  "mediaSplit",
  "editorialFeature",
  "faqsNextSteps",
  "contactHelpPaths",
  "policyHero",
  "policyDocument",
  "policyRelated",
  "policyCta"
]);

export function normalizeSectionContent(
  rendererKey: string,
  contentAr: Record<string, unknown>,
  contentEn: Record<string, unknown>,
  config: unknown
): NormalizedSectionContent {
  if (rendererKey === CUSTOM_CODE_RENDERER_KEY) {
    throw new BadRequestException("Custom code requires combined source validation.");
  }
  const preset = presentationPreset(config);
  const featureDetail = preset
    ? normalizeFeatureDetailSectionContent({ rendererKey, preset, contentAr, contentEn })
    : null;
  if (featureDetail) {
    return {
      contentAr: featureDetail.contentAr as Prisma.InputJsonObject,
      contentEn: featureDetail.contentEn as Prisma.InputJsonObject
    };
  }
  const parseLocalized = <Value extends Record<string, unknown>>(schema: {
    safeParse: (
      value: unknown
    ) =>
      | { success: true; data: Value }
      | { success: false; error: { issues: readonly ZodIssue[] } };
  }) => {
    const ar = schema.safeParse(contentAr);
    const en = schema.safeParse(contentEn);
    if (!ar.success || !en.success) {
      throw safeSectionValidationException("SECTION_CONTENT_VALIDATION_FAILED", [
        ...(!ar.success ? zodSectionIssues("contentAr", ar.error.issues) : []),
        ...(!en.success ? zodSectionIssues("contentEn", en.error.issues) : [])
      ]);
    }
    return { ar: ar.data, en: en.data };
  };

  if (rendererKey === "blog_post_content" || rendererKey === "feature_guide") {
    return parsedContent(parseLocalized(blogContentSchema));
  }
  if (rendererKey === "blog_listing" && preset === "blogsFeatured") {
    return parsedContent(parseLocalized(featuredArticleLabels));
  }
  if (rendererKey === "blog_listing" && preset === "blogsRelated") {
    return parsedContent(parseLocalized(relatedArticleLabels));
  }
  if (rendererKey === "blog_listing" && preset === "blogsIndex") {
    return parsedContent(parseLocalized(articleGridLabels));
  }
  if (rendererKey === "how_it_works" && preset === "pricingExplainer") {
    const { ar, en } = parseLocalized(stepIcons);
    if ([...(ar.steps ?? []), ...(en.steps ?? [])].some((step) => step.iconKey)) {
      assertSynchronized(ar.steps, en.steps, "Step icons must match.", "steps");
    }
  }
  const deviceHero = rendererKey === "hero" && preset === "homeHeroV2";
  const actionBanner =
    rendererKey === "cta_banner" &&
    (preset === "featuresIndex" || preset === "blogsIndexCta" || preset === "pricingCta");
  if (
    deviceHero ||
    actionBanner ||
    (rendererKey === "cta_banner" && (preset ?? "default") === "default")
  ) {
    const parsed = parseLocalized(
      deviceHero
        ? publicDeviceHeroContentSchema
        : actionBanner
          ? publicActionBannerContentSchema
          : publicListBannerContentSchema
    );
    if (deviceHero)
      assertSynchronized(
        parsed.ar.evidenceLogos,
        parsed.en.evidenceLogos,
        "Customer logos must match.",
        "evidenceLogos"
      );
    const sharedFields = (content: typeof parsed.ar) =>
      (content.benefits ?? []).flatMap((row, index) =>
        typeof row === "string"
          ? []
          : [
              {
                index,
                id: row.id,
                iconKey: row.iconKey,
                iconColor: row.iconColor,
                iconMediaId: row.iconMediaId
              }
            ]
      );
    assertSynchronized(
      sharedFields(parsed.ar),
      sharedFields(parsed.en),
      "Benefit ordering, icons, media and colors must stay synchronized.",
      "benefits"
    );
    return parsedContent(parsed);
  }
  if (rendererKey === "cards_grid" && preset === "aboutPrinciples") {
    const { ar, en } = parseLocalized(aboutPrincipleEffects);
    if (
      [...(ar.cards_grid ?? []), ...(en.cards_grid ?? [])].some(
        (item) => item.showBorderGlow !== undefined
      )
    ) {
      assertSynchronized(ar.cards_grid, en.cards_grid, "Border effects must match.", "cards_grid");
    }
  }
  if (rendererKey === "cards_grid" && preset === "aboutReasons") {
    const { ar, en } = parseLocalized(aboutReasonIcons);
    if ([...(ar.cards_grid ?? []), ...(en.cards_grid ?? [])].some((item) => item.iconKey)) {
      assertSynchronized(ar.cards_grid, en.cards_grid, "Card icons must match.", "cards_grid");
    }
  }
  if (rendererKey === "cta_banner" && preset === "aboutCta") {
    const { ar, en } = parseLocalized(aboutBadgeIcons);
    if (
      [...(ar.badges ?? []), ...(en.badges ?? [])].some(
        (item) => "iconKey" in item || "iconMediaId" in item
      )
    ) {
      assertSynchronized(ar.badges, en.badges, "Badge icons must match.", "badges");
    }
  }
  if (rendererKey === "rich_text" && preset === "aboutStory") {
    const { ar, en } = parseLocalized(aboutStoryIcons);
    assertSynchronized(ar.bullets, en.bullets, "Point icons must match.", "bullets");
  }
  if (rendererKey === "logo_grid" && preset === "aboutBrands") {
    const { ar, en } = parseLocalized(aboutExamples);
    assertSynchronized(
      ar.workspaceExamples,
      en.workspaceExamples,
      "Example icons must match.",
      "workspaceExamples"
    );
  }
  if (rendererKey === "inner_hero" && (preset === "aboutHero" || preset === "contactHero")) {
    const parsed = parseLocalized(aboutHeroContent);
    assertSynchronized(parsed.ar.accents, parsed.en.accents, "Hero accents must match.", "accents");
  }
  if (rendererKey === "cards_grid" && preset === "aboutCapabilities") {
    parseLocalized(aboutCapabilityContent);
    validateAndCompareManagedRepeatedItems(contentAr, contentEn, {
      collectionKey: "cards_grid",
      prefix: "cta",
      sharedKeys: [
        "id",
        "tone",
        "featurePageId",
        "featureCategoryId",
        "link",
        "ctaPageId",
        "externalLinkKey"
      ]
    });
  }
  if (rendererKey === "logo_grid" && ["default", "aboutBrands"].includes(preset ?? "default")) {
    parseLocalized(logoMarqueeContent);
  }
  if (!preset || !structuredPresets.has(preset)) {
    if (rendererKey === "inner_hero") parseLocalized(heroOverridesSchema);
    return asContent(contentAr, contentEn);
  }

  if (rendererKey === "cards_grid" && ["showcaseSlider", "featuresWheelV2"].includes(preset)) {
    const label = preset === "featuresWheelV2" ? "Home Features Wheel V2" : "Home showcase";
    const parsed = parseLocalized(publicShowcaseSliderContentSchema);
    const sharedFields = (content: typeof parsed.ar) =>
      content.cards_grid.map(
        ({
          id,
          featureCategoryId,
          featurePageId,
          featurePresentationId,
          iconMediaId,
          imageMediaId,
          ctaPageId,
          link,
          externalLinkKey,
          openInNewTab
        }) => ({
          id,
          featureCategoryId: featureCategoryId ?? "",
          featurePageId: featurePageId ?? "",
          featurePresentationId: featurePresentationId ?? "",
          iconMediaId: iconMediaId ?? "",
          imageMediaId: imageMediaId ?? "",
          ctaPageId: ctaPageId ?? "",
          link: link ?? "",
          externalLinkKey: externalLinkKey ?? "",
          openInNewTab: openInNewTab ?? false
        })
      );
    assertSynchronized(
      sharedFields(parsed.ar),
      sharedFields(parsed.en),
      `${label} card IDs, ordering, media, destinations, and new-tab behavior must stay synchronized.`,
      "cards_grid"
    );

    if (preset === "featuresWheelV2") {
      const terminalFields = (content: typeof parsed.ar) => ({
        ctaPageId: content.terminalCard?.ctaPageId ?? "",
        externalLinkKey: content.terminalCard?.externalLinkKey ?? "",
        link: content.terminalCard?.link ?? "",
        openInNewTab: content.terminalCard?.openInNewTab ?? false
      });
      assertSynchronized(
        terminalFields(parsed.ar),
        terminalFields(parsed.en),
        "Home Features Wheel V2 terminal-card destination and new-tab behavior must stay synchronized.",
        "terminalCard"
      );
    }
    return parsedContent(parsed);
  }

  if (rendererKey === "cards_grid" && preset === "testimonialCarousel") {
    const parsed = parseLocalized(publicQuoteCarouselContentSchema);
    const sharedFields = (content: typeof parsed.ar) =>
      (content.testimonials ?? []).map(({ id, mediaId }) => ({ id, mediaId: mediaId ?? "" }));
    assertSynchronized(
      sharedFields(parsed.ar),
      sharedFields(parsed.en),
      "Quote IDs, ordering and speaker photos must stay synchronized.",
      "testimonials"
    );
    return parsedContent(parsed);
  }

  if (rendererKey === "cards_grid" && preset === "solutionTabs") {
    const parsed = parseLocalized(publicSolutionTabsContentSchema);
    const sharedFields = (content: typeof parsed.ar) =>
      content.solutions.map(
        ({ ctaPageId, externalLinkKey, id, link, openInNewTab, slides, tone }) => ({
          ctaPageId: ctaPageId ?? "",
          externalLinkKey: externalLinkKey ?? "",
          id,
          link: link ?? "",
          openInNewTab: openInNewTab ?? false,
          slides: slides.map(({ id: slideId, mediaId }) => ({
            id: slideId,
            mediaId: mediaId ?? ""
          })),
          tone
        })
      );
    assertSynchronized(
      sharedFields(parsed.ar),
      sharedFields(parsed.en),
      "Solution-tab IDs, ordering, tones, slides, media, destinations, and new-tab behavior must stay synchronized.",
      "solutions"
    );
    return parsedContent(parsed);
  }

  if (
    rendererKey === "feature_listing" &&
    ["capabilityColumns", "useCasesSlider"].includes(preset)
  ) {
    const parsed = parseLocalized(
      preset === "capabilityColumns"
        ? publicPlatformCapabilitiesContentSchema
        : publicBackdropCarouselContentSchema
    );
    const sharedFields = (content: typeof parsed.ar) =>
      content.featureHighlights.map(
        ({
          actionExternalLinkKey,
          actionLink,
          actionPageId,
          featureCategoryId,
          featurePageId,
          featurePresentationId,
          id,
          mediaId,
          tone
        }) => ({
          actionExternalLinkKey: actionExternalLinkKey ?? "",
          actionLink: actionLink ?? "",
          actionPageId: actionPageId ?? "",
          featureCategoryId: featureCategoryId ?? "",
          featurePageId: featurePageId ?? "",
          featurePresentationId: featurePresentationId ?? "",
          id,
          mediaId: mediaId ?? "",
          tone
        })
      );
    assertSynchronized(
      sharedFields(parsed.ar),
      sharedFields(parsed.en),
      "Feature card IDs, ordering, media, tones, and destinations must stay synchronized.",
      "featureHighlights"
    );
    return parsedContent(parsed);
  }

  if (rendererKey === "logo_grid" && preset === "integrationsOrbit") {
    const parsed = parseLocalized(publicIntegrationsContentSchema);
    const sharedFields = (content: typeof parsed.ar) =>
      content.integrations.map(({ iconKey, id, mediaId }) => ({
        iconKey,
        id,
        mediaId: mediaId ?? ""
      }));
    assertSynchronized(
      sharedFields(parsed.ar),
      sharedFields(parsed.en),
      "Home integration IDs, ordering, media, and fallback icons must stay synchronized.",
      "integrations"
    );
    return parsedContent(parsed);
  }

  if (rendererKey === "benefits" && ["mediaSplit", "editorialFeature"].includes(preset)) {
    if (preset === "mediaSplit") parseLocalized(publicChecklistContentSchema);
    validateAndCompareManagedRepeatedItems(contentAr, contentEn, {
      collectionKey: "benefits",
      prefix: "cta",
      sharedKeys: [
        "id",
        "ctaPageId",
        "link",
        "externalLinkKey",
        ...(preset === "mediaSplit" ? ["iconKey", "iconMediaId"] : [])
      ]
    });
    return asContent(contentAr, contentEn);
  }

  if (rendererKey === "cards_grid" && ["faqsNextSteps", "contactHelpPaths"].includes(preset)) {
    validateAndCompareManagedRepeatedItems(contentAr, contentEn, {
      collectionKey: "cards",
      prefix: "action",
      sharedKeys: ["id", "iconKey", "actionPageId", "actionLink", "actionExternalLinkKey"]
    });
    return asContent(contentAr, contentEn);
  }

  if (rendererKey === "inner_hero" && preset === "policyHero") {
    return parsedContent(parseLocalized(publicPolicyHeroContentSchema));
  }

  if (rendererKey === "policy_rich_text" && preset === "policyDocument") {
    const parsed = parseLocalized(publicPolicyDocumentContentSchema);
    return {
      contentAr: { ...parsed.ar, html: sanitizePolicyRichText(parsed.ar.html) },
      contentEn: { ...parsed.en, html: sanitizePolicyRichText(parsed.en.html) }
    };
  }

  if (rendererKey === "cards_grid" && preset === "policyRelated") {
    const parsed = parseLocalized(publicPolicyRelatedContentSchema);
    const sharedFields = (content: typeof parsed.ar) =>
      content.cards.map(({ id, iconKey, actionPageId, actionLink, actionExternalLinkKey }) => ({
        id,
        iconKey,
        actionPageId: actionPageId ?? "",
        actionLink: actionLink ?? "",
        actionExternalLinkKey: actionExternalLinkKey ?? ""
      }));
    assertSynchronized(
      sharedFields(parsed.ar),
      sharedFields(parsed.en),
      "Related-policy card IDs, ordering, icons, and destinations must stay synchronized.",
      "cards"
    );
    return parsedContent(parsed);
  }

  if (rendererKey === "cta_banner" && preset === "policyCta") {
    const parsed = parseLocalized(publicPolicyCtaContentSchema);
    const sharedFields = (content: typeof parsed.ar) => ({
      actionPageId: content.actionPageId ?? "",
      actionLink: content.actionLink ?? "",
      actionExternalLinkKey: content.actionExternalLinkKey ?? ""
    });
    assertSynchronized(
      sharedFields(parsed.ar),
      sharedFields(parsed.en),
      "Policy CTA destinations must stay synchronized.",
      "action"
    );
    return parsedContent(parsed);
  }

  return asContent(contentAr, contentEn);
}

function assertSynchronized(
  arabic: unknown,
  english: unknown,
  _message: string,
  collectionPath: string
): void {
  if (JSON.stringify(arabic) !== JSON.stringify(english)) {
    throw safeSectionValidationException("SECTION_CONTENT_VALIDATION_FAILED", [
      {
        code: "LOCALIZED_STRUCTURE_MISMATCH",
        path: `contentAr.${collectionPath}`
      }
    ]);
  }
}

function asContent(
  contentAr: Record<string, unknown>,
  contentEn: Record<string, unknown>
): NormalizedSectionContent {
  return {
    contentAr: contentAr as Prisma.InputJsonObject,
    contentEn: contentEn as Prisma.InputJsonObject
  };
}

function parsedContent<Value extends Record<string, unknown>>(parsed: {
  ar: Value;
  en: Value;
}): NormalizedSectionContent {
  return {
    contentAr: parsed.ar as Prisma.InputJsonObject,
    contentEn: parsed.en as Prisma.InputJsonObject
  };
}
