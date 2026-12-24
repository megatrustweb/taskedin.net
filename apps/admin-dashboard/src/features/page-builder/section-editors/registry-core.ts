import { isSliderPreset } from "./slider-fields";
import {
  CUSTOM_CODE_RENDERER_KEY,
  isPublicPresentationWidgetKey
} from "@taskedin/shared-types-validation";
import type { SectionEditorSubject } from "../composition-editor/types";
import { aboutSectionConfigs, isAboutWidgetPreset } from "./families/about-fields";
import { baseSectionConfigs } from "./families/base-fields";
import { collectionSectionConfigs } from "./families/collection-fields";
import {
  isFeatureDetailEditorPair,
  withFeatureDetailSectionConfigs
} from "./families/feature-detail-fields";
import { homeSectionConfigs } from "./families/home-fields";
import { policyContactSectionConfigs } from "./families/policy-contact-fields";
import type { WidgetConfig, WidgetEditorTab } from "./types";
import { getConfiguredFieldValue, managedTextInputHintForField } from "./field-helpers";

export { getConfiguredFieldValue, managedTextInputHintForField };

export const phase3bWidgetEditorKeys = [
  "hero",
  "inner_hero",
  "rich_text",
  "cards_grid",
  "logo_grid",
  "feature_listing",
  "feature_detail_hero",
  "problem_solved",
  "how_it_works",
  "benefits",
  "media_gallery",
  "pricing_teaser",
  "pricing_plans",
  "comparison_table",
  "faq_accordion",
  "blog_listing",
  "blog_post_content",
  "feature_guide",
  "cta_banner",
  "contact_info",
  "service_request_form",
  "app_store_links",
  "company_profile_download",
  "our_platforms",
  "onboarding_videos",
  "policy_rich_text",
  "status_message"
] as const;

export function isPhase3bStructuredWidgetKey(widgetKey: string) {
  return phase3bWidgetEditorKeys.includes(widgetKey as (typeof phase3bWidgetEditorKeys)[number]);
}

export const widgetEditorConfigs: Record<string, WidgetConfig> = withFeatureDetailSectionConfigs({
  ...baseSectionConfigs,
  ...homeSectionConfigs,
  ...aboutSectionConfigs,
  ...collectionSectionConfigs,
  feature_guide: {
    title: "Feature Guide",
    fields: collectionSectionConfigs.blog_post_content.fields.filter(
      (field) => field.target !== "config" || ["showToc", "showCopyLink"].includes(field.key)
    )
  },
  ...policyContactSectionConfigs
});

export function getWidgetEditorConfig(widgetKey?: string | null) {
  return widgetKey ? widgetEditorConfigs[widgetKey] : undefined;
}

const heading = ["eyebrow", "title", "description"];
const actionHeading = [...heading, "primaryCta", "secondaryCta"];
const presetFields: Record<string, string[]> = {
  featuresIndexHero: [
    "title",
    "description",
    "eyebrow",
    "primaryCta",
    "secondaryCta",
    "exploreLabel",
    "showBreadcrumbs",
    "mediaId"
  ],
  blogsIndexHero: ["title", "description", "eyebrow", "primaryCta", "secondaryCta", "mediaId"],
  featuresIndex: ["title", "description", "primaryCta", "secondaryCta", "supportNote"],
  blogsIndexCta: ["title", "description", "primaryCta", "secondaryCta", "supportNote"],
  pricingHero: heading,
  pricingCta: [...actionHeading, "supportNote"],
  pricingFaq: [...heading, "categoryKey", "initialExpandedIndex"],
  contactHero: [...actionHeading, "mediaId", "mediaAlt"],
  contactHelpPaths: heading,
  faqsNextSteps: heading,
  faqsCta: actionHeading,
  onboardingHero: [...actionHeading, "mediaId"],
  onboardingLearningPath: ["title", "description"],
  onboardingCta: ["title", "description", "primaryCta", "secondaryCta"]
};

const sliderAccessibility = new Set([
  "carouselLabel",
  "previousLabel",
  "nextLabel",
  "slideLabel",
  "autoplayStartLabel",
  "autoplayStopLabel"
]);

export function getWidgetEditorFields(widgetKey?: string | null, preset = "default") {
  return (
    getWidgetEditorConfig(widgetKey)
      ?.fields.filter(
        (field) =>
          (!Object.hasOwn(presetFields, preset) || presetFields[preset]!.includes(field.key)) &&
          (widgetKey !== "faq_accordion" ||
            preset !== "default" ||
            [...heading, "primaryCta"].includes(field.key)) &&
          (!field.presets || field.presets.includes(preset)) &&
          !field.excludePresets?.includes(preset)
      )
      .map((field) =>
        preset === "featuresIndexHero" && field.key === "showBreadcrumbs"
          ? { ...field, defaultValue: true, tab: "content" as const }
          : ["showcaseSlider", "useCasesSlider", "testimonialCarousel"].includes(preset) &&
              sliderAccessibility.has(field.key)
            ? { ...field, tab: "advanced" as const }
            : field
      ) ?? []
  );
}

export function hasStructuredWidgetEditor(widgetKey?: string | null) {
  return Boolean(getWidgetEditorConfig(widgetKey));
}

export function isBlogPostHero(widget: SectionEditorSubject) {
  if (widget.rendererKey !== "inner_hero" || widget.pagePurpose !== "BLOG_POST") return false;
  const presentation = widget.config.presentation;
  return (
    !presentation ||
    typeof presentation !== "object" ||
    Array.isArray(presentation) ||
    !presentation.preset ||
    presentation.preset === "default"
  );
}

const contentAndStyle = new Set([
  "hero.homeHeroV2",
  "benefits.mediaSplit",
  "benefits.editorialFeature",
  "logo_grid.default",
  "logo_grid.integrationsOrbit",
  "feature_listing.capabilityColumns",
  "cards_grid.featuresWheelV2",
  "company_profile_download.default",
  "cta_banner.default",
  "faq_accordion.default",
  "blog_listing.default",
  "inner_hero.policyHero",
  "policy_rich_text.policyDocument",
  "cards_grid.policyRelated",
  "cta_banner.policyCta",
  "how_it_works.pricingExplainer",
  "comparison_table.pricingComparison",
  "service_request_form.contactServiceRequest"
]);

export function getWidgetEditorTabs(widget: SectionEditorSubject): WidgetEditorTab[] {
  const widgetKey = widget.rendererKey;
  if (
    isBlogPostHero(widget) ||
    widgetKey === CUSTOM_CODE_RENDERER_KEY ||
    widgetKey === "blog_post_content" ||
    widgetKey === "feature_guide"
  )
    return ["content", "style", "advanced"];
  if (widgetKey === "status_message") return ["content", "style"];
  if (widgetKey === "our_platforms") return ["style", "advanced"];
  const config = getWidgetEditorConfig(widgetKey);
  if (!config) {
    return widgetKey && isPublicPresentationWidgetKey(widgetKey)
      ? ["content", "style", "advanced"]
      : ["content", "advanced"];
  }

  const tabs: WidgetEditorTab[] = [];
  const presentation = widget.config?.presentation;
  const preset =
    typeof presentation === "object" &&
    presentation !== null &&
    !Array.isArray(presentation) &&
    typeof presentation.preset === "string"
      ? presentation.preset
      : "default";
  if (isSliderPreset(preset)) return ["content", "style", "advanced"];
  if (
    isFeatureDetailEditorPair(widgetKey, preset) ||
    preset === "featuresIndexGrid" ||
    isAboutWidgetPreset(preset) ||
    contentAndStyle.has(`${widgetKey}.${preset}`) ||
    (preset !== "pricingFaq" && Object.hasOwn(presetFields, preset))
  )
    return ["content", "style"];
  const fields = getWidgetEditorFields(widgetKey, preset);
  const hasContent =
    fields.some(
      (field) => field.tab === "content" || (field.target !== "config" && field.tab !== "advanced")
    ) || Boolean(config.repeatedJson?.length);
  const repeatedKeys = new Set(config.repeatedJson ?? []);
  const hasAdvanced =
    fields.some(
      (field) => field.tab === "advanced" || (field.target === "config" && field.tab !== "content")
    ) ||
    Object.keys(widget.config ?? {}).some(
      (key) =>
        key !== "presentation" &&
        key !== "sectionBackground" &&
        key !== "buttonStyles" &&
        !repeatedKeys.has(key)
    );

  if (hasContent) tabs.push("content");
  if (widgetKey && isPublicPresentationWidgetKey(widgetKey)) tabs.push("style");
  if (hasAdvanced) tabs.push("advanced");
  return tabs.length > 0 ? tabs : ["advanced"];
}
