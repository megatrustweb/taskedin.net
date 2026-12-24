import { BadRequestException } from "@nestjs/common";
import { Prisma } from "@taskedin/database/client";
import {
  CUSTOM_CODE_RENDERER_KEY,
  featureDirectoryFields,
  featureDetailLayoutSchema,
  isBlockButtonStyles,
  isLocalizedImages,
  isSectionMediaText,
  isPublicPresentationWidgetKey,
  publicAppDownloadRoutingConfigSchema,
  publicBackdropCarouselConfigSchema,
  publicFeaturesWheelV2ConfigSchema,
  publicFeatureDetailSettingsSchemaByPreset,
  publicHomeBlogListingConfigSchema,
  publicHomeFaqAccordionConfigSchema,
  publicHomeHeroConfigSchema,
  publicIntegrationsConfigSchema,
  publicListBannerConfigSchema,
  publicPolicyDocumentSettingsSchema,
  publicPolicyHeroSettingsSchema,
  publicPricingTeaserConfigSchema,
  publicQuoteCarouselConfigSchema,
  pricingComparisonBlockSchema,
  publicSolutionTabsConfigSchema,
  publicShowcaseSliderConfigSchema,
  publicWidgetPresentationSchema,
  sectionBackgroundSchema
} from "@taskedin/shared-types-validation";
import type { ZodIssue } from "zod";

import {
  articleGridSettings,
  blogConfigSchema,
  defaultHeroConfigSchema,
  featuredArticleSettings,
  relatedArticleSettings
} from "./blog-section-validation.js";
import { safeSectionValidationException, zodSectionIssues } from "./section-validation-error.js";
import { validateManagedSectionCtas } from "./section-write-validation.helpers.js";
import { aboutCapabilitySettings } from "./about-section-validation.js";
import { logoMarqueeConfig } from "./logo-marquee-validation.js";

export type NormalizedSectionConfig =
  | Prisma.NullableJsonNullValueInput
  | Prisma.InputJsonValue
  | undefined;

export function normalizeSectionConfig(
  rendererKey: string,
  config?: Record<string, unknown> | null
): NormalizedSectionConfig {
  if (rendererKey === CUSTOM_CODE_RENDERER_KEY) {
    throw new BadRequestException("Custom code requires combined source validation.");
  }
  if (config === null) return Prisma.DbNull;
  if (config === undefined) return undefined;

  // Validate shared presentation settings separately so renderer schemas stay strict.
  const { sectionBackground, buttonStyles, localizedImages, mediaText, ...settings } = config;
  if (mediaText !== undefined && !isSectionMediaText(mediaText)) {
    throw invalidConfig([{ code: "INVALID_CHOICE", path: "config.mediaText" }]);
  }
  if (localizedImages !== undefined && !isLocalizedImages(localizedImages)) {
    throw invalidConfig([{ code: "INVALID_CHOICE", path: "config.localizedImages" }]);
  }
  if (buttonStyles !== undefined && !isBlockButtonStyles(buttonStyles)) {
    throw invalidConfig([{ code: "INVALID_CHOICE", path: "config.buttonStyles" }]);
  }
  const background = sectionBackgroundSchema.optional().safeParse(sectionBackground);
  if (!background.success) {
    throw invalidConfig(configZodIssues(background.error.issues, ["sectionBackground"]));
  }
  return {
    ...normalizeRendererConfig(rendererKey, settings),
    ...(mediaText?.length ? { mediaText } : {}),
    ...(localizedImages?.length ? { localizedImages } : {}),
    ...(background.data ? { sectionBackground: background.data } : {}),
    ...(buttonStyles ? { buttonStyles } : {})
  };
}

function normalizeRendererConfig(
  rendererKey: string,
  config: Record<string, unknown>
): Prisma.InputJsonObject {
  if (rendererKey === "comparison_table") {
    const block = pricingComparisonBlockSchema.safeParse(config);
    if (!block.success) throw invalidConfig(zodSectionIssues("config", block.error.issues));
    config = { ...config, ...block.data };
  }
  if (rendererKey === "pricing_teaser" || rendererKey === "pricing_plans") {
    const plans = publicPricingTeaserConfigSchema.safeParse(config);
    if (!plans.success) throw invalidConfig(zodSectionIssues("config", plans.error.issues));
    config =
      rendererKey === "pricing_teaser"
        ? plans.data
        : {
            ...config,
            ...(plans.data.selectedPlanIds ? { selectedPlanIds: plans.data.selectedPlanIds } : {})
          };
  }
  if (rendererKey === "blog_post_content" || rendererKey === "feature_guide") {
    const fields =
      rendererKey === "feature_guide"
        ? blogConfigSchema.pick({ showToc: true, showCopyLink: true })
        : blogConfigSchema;
    const article = fields.safeParse(config);
    if (!article.success) throw invalidConfig(zodSectionIssues("config", article.error.issues));
    return article.data;
  }
  if (rendererKey === "inner_hero" && (presentationPreset(config) ?? "default") === "default") {
    const hero = defaultHeroConfigSchema.safeParse(config);
    if (!hero.success) throw invalidConfig(zodSectionIssues("config", hero.error.issues));
  }

  if (rendererKey === "cta_banner" && (presentationPreset(config) ?? "default") === "default") {
    const banner = publicListBannerConfigSchema.safeParse(config);
    if (!banner.success) throw invalidConfig(zodSectionIssues("config", banner.error.issues));
  }
  if (
    rendererKey === "logo_grid" &&
    ["default", "aboutBrands"].includes(presentationPreset(config) ?? "default")
  ) {
    const logos = logoMarqueeConfig.safeParse(config);
    if (!logos.success) throw invalidConfig(zodSectionIssues("config", logos.error.issues));
  }
  if (rendererKey === "cards_grid" && presentationPreset(config) === "aboutCapabilities") {
    const parsed = aboutCapabilitySettings.safeParse(config);
    if (!parsed.success) throw invalidConfig(zodSectionIssues("config", parsed.error.issues));
  }
  if (config.presentation === undefined) {
    if (config.featureDetailLayout !== undefined) {
      throw invalidConfig([{ code: "INVALID_CHOICE", path: "config.featureDetailLayout" }]);
    }
    validateManagedSectionCtas(rendererKey, "default", config);
    return config as Prisma.InputJsonObject;
  }

  if (!isPublicPresentationWidgetKey(rendererKey)) {
    throw invalidConfig([{ code: "INVALID_CHOICE", path: "config.presentation" }]);
  }

  const presentation = publicWidgetPresentationSchema.safeParse(config.presentation);
  if (!presentation.success) {
    throw invalidConfig(configZodIssues(presentation.error.issues, ["presentation"]));
  }
  if (presentation.data.widgetKey !== rendererKey) {
    throw invalidConfig([{ code: "INVALID_CHOICE", path: "config.presentation.widgetKey" }]);
  }

  const normalizedConfig = { ...config, presentation: presentation.data };
  validateManagedSectionCtas(rendererKey, presentation.data.preset, normalizedConfig);

  const isFeatureDetail = Object.hasOwn(
    publicFeatureDetailSettingsSchemaByPreset,
    presentation.data.preset
  );
  if (
    config.featureDetailLayout !== undefined &&
    (!isFeatureDetail || !featureDetailLayoutSchema.safeParse(config.featureDetailLayout).success)
  ) {
    throw invalidConfig([{ code: "INVALID_CHOICE", path: "config.featureDetailLayout" }]);
  }
  if (isFeatureDetail) {
    const preset = presentation.data
      .preset as keyof typeof publicFeatureDetailSettingsSchemaByPreset;
    const settingsSchema = publicFeatureDetailSettingsSchemaByPreset[preset] as {
      safeParse(
        value: unknown
      ): { success: true; data: Record<string, unknown> } | { success: false };
    };
    const settings = settingsSchema.safeParse(config.featureDetail ?? {});
    if (!settings.success) {
      throw new BadRequestException("Invalid Feature Detail settings.");
    }
    return {
      ...normalizedConfig,
      featureDetail: settings.data
    } as Prisma.InputJsonObject;
  }

  if (
    presentation.data.preset === "featuresIndexHero" &&
    config.showBreadcrumbs !== undefined &&
    typeof config.showBreadcrumbs !== "boolean"
  ) {
    throw invalidConfig([{ code: "INVALID_CHOICE", path: "config.showBreadcrumbs" }]);
  }
  if (presentation.data.preset === "featuresIndexGrid") {
    for (const field of featureDirectoryFields) {
      if (config[field] !== undefined && typeof config[field] !== "boolean") {
        throw invalidConfig([{ code: "INVALID_CHOICE", path: `config.${field}` }]);
      }
    }
  }

  if (presentation.data.preset === "featuresIndexGrid" && config.filterCategoryIds !== undefined) {
    const ids = config.filterCategoryIds;
    if (
      !Array.isArray(ids) ||
      ids.some((id) => typeof id !== "string" || !/^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/.test(id)) ||
      new Set(ids).size !== ids.length
    ) {
      throw invalidConfig([{ code: "INVALID_CHOICE", path: "config.filterCategoryIds" }]);
    }
  }

  if (rendererKey === "logo_grid" && presentation.data.preset === "integrationsOrbit") {
    const orbit = publicIntegrationsConfigSchema.safeParse(normalizedConfig);
    if (!orbit.success) throw invalidConfig(zodSectionIssues("config", orbit.error.issues));
    return orbit.data as Prisma.InputJsonObject;
  }

  if (rendererKey === "hero" && presentation.data.preset === "homeHeroV2") {
    const hero = publicHomeHeroConfigSchema.safeParse(normalizedConfig);
    if (!hero.success) throw invalidConfig(zodSectionIssues("config", hero.error.issues));
    return hero.data as Prisma.InputJsonObject;
  }

  if (rendererKey === "cards_grid" && presentation.data.preset === "showcaseSlider") {
    const showcase = publicShowcaseSliderConfigSchema.safeParse(normalizedConfig);
    if (!showcase.success) {
      throw invalidConfig(zodSectionIssues("config", showcase.error.issues));
    }
    return showcase.data as Prisma.InputJsonObject;
  }

  if (
    (rendererKey === "feature_listing" && presentation.data.preset === "useCasesSlider") ||
    (rendererKey === "cards_grid" && presentation.data.preset === "testimonialCarousel")
  ) {
    const schema =
      presentation.data.preset === "useCasesSlider"
        ? publicBackdropCarouselConfigSchema
        : publicQuoteCarouselConfigSchema;
    const carousel = schema.safeParse(normalizedConfig);
    if (!carousel.success) throw invalidConfig(zodSectionIssues("config", carousel.error.issues));
    return carousel.data as Prisma.InputJsonObject;
  }

  if (rendererKey === "cards_grid" && presentation.data.preset === "featuresWheelV2") {
    const wheel = publicFeaturesWheelV2ConfigSchema.safeParse(normalizedConfig);
    if (!wheel.success) {
      throw invalidConfig(zodSectionIssues("config", wheel.error.issues));
    }
    return wheel.data as Prisma.InputJsonObject;
  }

  if (rendererKey === "cards_grid" && presentation.data.preset === "solutionTabs") {
    const tabs = publicSolutionTabsConfigSchema.safeParse(normalizedConfig);
    if (!tabs.success) throw invalidConfig(zodSectionIssues("config", tabs.error.issues));
    return tabs.data as Prisma.InputJsonObject;
  }

  if (rendererKey === "app_store_links" && presentation.data.preset === "mobileShowcase") {
    const mobileShowcaseConfig = normalizedConfig as Record<string, unknown>;
    const routing = publicAppDownloadRoutingConfigSchema.safeParse({
      appStoreExternalLinkKey: mobileShowcaseConfig.appStoreExternalLinkKey,
      googlePlayExternalLinkKey: mobileShowcaseConfig.googlePlayExternalLinkKey
    });
    if (!routing.success) {
      throw invalidConfig(zodSectionIssues("config", routing.error.issues));
    }

    const normalizedMobileShowcase = { ...mobileShowcaseConfig };
    delete normalizedMobileShowcase.qrCodeUrl;
    return { ...normalizedMobileShowcase, ...routing.data } as Prisma.InputJsonObject;
  }

  if (rendererKey === "blog_listing" && presentation.data.preset === "default") {
    const blogListing = publicHomeBlogListingConfigSchema.safeParse(normalizedConfig);
    if (!blogListing.success) {
      throw invalidConfig(zodSectionIssues("config", blogListing.error.issues));
    }
    return blogListing.data as Prisma.InputJsonObject;
  }

  if (rendererKey === "blog_listing") {
    const { presentation, ...settings } = normalizedConfig;
    const schema =
      presentation.preset === "blogsFeatured"
        ? featuredArticleSettings
        : presentation.preset === "blogsRelated"
          ? relatedArticleSettings
          : articleGridSettings;
    const parsed = schema.safeParse(settings);
    if (!parsed.success) throw invalidConfig(zodSectionIssues("config", parsed.error.issues));
    return { ...parsed.data, presentation } as Prisma.InputJsonObject;
  }

  if (rendererKey === "faq_accordion" && presentation.data.preset === "default") {
    const faqAccordion = publicHomeFaqAccordionConfigSchema.safeParse(normalizedConfig);
    if (!faqAccordion.success) {
      throw invalidConfig(zodSectionIssues("config", faqAccordion.error.issues));
    }
    return faqAccordion.data as Prisma.InputJsonObject;
  }

  if (presentation.data.preset === "policyHero") {
    const policy = publicPolicyHeroSettingsSchema.safeParse(config.policy);
    if (!policy.success) {
      throw invalidConfig(configZodIssues(policy.error.issues, ["policy"]));
    }
    return {
      ...config,
      policy: policy.data,
      presentation: presentation.data
    } as Prisma.InputJsonObject;
  }

  if (presentation.data.preset === "policyDocument") {
    const policy = publicPolicyDocumentSettingsSchema.safeParse(config.policy);
    if (!policy.success) {
      throw invalidConfig(configZodIssues(policy.error.issues, ["policy"]));
    }
    return {
      ...config,
      policy: policy.data,
      presentation: presentation.data
    } as Prisma.InputJsonObject;
  }

  return normalizedConfig as Prisma.InputJsonObject;
}

export function presentationPreset(config: unknown): string | undefined {
  return config && typeof config === "object" && !Array.isArray(config) && "presentation" in config
    ? String((config as { presentation?: { preset?: unknown } }).presentation?.preset)
    : undefined;
}

function configZodIssues(issues: readonly ZodIssue[], pathPrefix: PropertyKey[]) {
  return zodSectionIssues(
    "config",
    issues.map((issue) => ({ ...issue, path: [...pathPrefix, ...issue.path] }))
  );
}

function invalidConfig(
  issues: Parameters<typeof safeSectionValidationException>[1]
): BadRequestException {
  return safeSectionValidationException("SECTION_CONFIG_VALIDATION_FAILED", issues);
}
