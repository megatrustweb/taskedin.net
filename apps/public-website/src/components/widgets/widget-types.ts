import type {
  PublicPresentationWidgetKey,
  PublicWidgetPresentation
} from "@taskedin/shared-types-validation";

import type { PublicWidgetKey } from "../../lib/widget-registry";
import type {
  JsonObject,
  PublicBootstrap,
  PublicCollections,
  PublicPage,
  SupportedLanguage
} from "../../lib/types";
import type { PublicMedia } from "@taskedin/shared-types-validation";
import type { SectionBackground } from "@taskedin/shared-types-validation/section-background";

type PresentationPresetReference = {
  [Key in PublicPresentationWidgetKey]: {
    preset: Extract<PublicWidgetPresentation, { widgetKey: Key }>["preset"];
    widgetKey: Key;
  };
}[PublicPresentationWidgetKey];

export const homeCapablePublicWidgetPresets = [
  { preset: "homeHeroV2", widgetKey: "hero" },
  { preset: "showcaseSlider", widgetKey: "cards_grid" },
  { preset: "featuresWheelV2", widgetKey: "cards_grid" },
  { preset: "mediaSplit", widgetKey: "benefits" },
  { preset: "editorialFeature", widgetKey: "benefits" },
  { preset: "capabilityColumns", widgetKey: "feature_listing" },
  { preset: "useCasesSlider", widgetKey: "feature_listing" },
  { preset: "default", widgetKey: "pricing_teaser" },
  { preset: "solutionTabs", widgetKey: "cards_grid" },
  { preset: "mobileShowcase", widgetKey: "app_store_links" },
  { preset: "integrationsOrbit", widgetKey: "logo_grid" },
  { preset: "default", widgetKey: "logo_grid" },
  { preset: "testimonialCarousel", widgetKey: "cards_grid" },
  { preset: "default", widgetKey: "blog_listing" },
  { preset: "default", widgetKey: "company_profile_download" },
  { preset: "default", widgetKey: "faq_accordion" },
  { preset: "storeDownload", widgetKey: "app_store_links" },
  { preset: "default", widgetKey: "cta_banner" }
] as const satisfies readonly PresentationPresetReference[];

export type HomeCapablePublicWidgetPresentation = PublicWidgetPresentation &
  (typeof homeCapablePublicWidgetPresets)[number];

export function isHomeCapablePublicWidgetPresentation(
  presentation: PublicWidgetPresentation
): presentation is HomeCapablePublicWidgetPresentation {
  return homeCapablePublicWidgetPresets.some(
    (candidate) =>
      candidate.widgetKey === presentation.widgetKey && candidate.preset === presentation.preset
  );
}

export const aboutCapablePublicWidgetPresets = [
  { preset: "aboutHero", widgetKey: "inner_hero" },
  { preset: "aboutReasons", widgetKey: "cards_grid" },
  { preset: "aboutOriginTimeline", widgetKey: "how_it_works" },
  { preset: "aboutStory", widgetKey: "rich_text" },
  { preset: "aboutPrinciples", widgetKey: "cards_grid" },
  { preset: "aboutProductSpotlight", widgetKey: "media_gallery" },
  { preset: "aboutCapabilities", widgetKey: "cards_grid" },
  { preset: "aboutResults", widgetKey: "cards_grid" },
  { preset: "aboutBrands", widgetKey: "logo_grid" },
  { preset: "aboutCta", widgetKey: "cta_banner" }
] as const satisfies readonly PresentationPresetReference[];

export type AboutCapablePublicWidgetPresentation = PublicWidgetPresentation &
  (typeof aboutCapablePublicWidgetPresets)[number];

export function isAboutCapablePublicWidgetPresentation(
  presentation: PublicWidgetPresentation
): presentation is AboutCapablePublicWidgetPresentation {
  return aboutCapablePublicWidgetPresets.some(
    (candidate) =>
      candidate.widgetKey === presentation.widgetKey && candidate.preset === presentation.preset
  );
}

export const featuresCapablePublicWidgetPresets = [
  { preset: "featuresIndexHero", widgetKey: "inner_hero" },
  { preset: "featuresIndexGrid", widgetKey: "feature_listing" },
  { preset: "featuresIndex", widgetKey: "cta_banner" }
] as const satisfies readonly PresentationPresetReference[];

export type FeaturesCapablePublicWidgetPresentation = PublicWidgetPresentation &
  (typeof featuresCapablePublicWidgetPresets)[number];

export function isFeaturesCapablePublicWidgetPresentation(
  presentation: PublicWidgetPresentation
): presentation is FeaturesCapablePublicWidgetPresentation {
  return featuresCapablePublicWidgetPresets.some(
    (candidate) =>
      candidate.widgetKey === presentation.widgetKey && candidate.preset === presentation.preset
  );
}

export const featureDetailCapablePublicWidgetPresets = [
  { preset: "featureDetailHero", widgetKey: "feature_detail_hero" },
  { preset: "featureDetailProblem", widgetKey: "problem_solved" },
  { preset: "featureDetailProcess", widgetKey: "how_it_works" },
  { preset: "featureDetailBenefits", widgetKey: "benefits" },
  { preset: "featureDetailMedia", widgetKey: "media_gallery" },
  { preset: "featureDetailRelated", widgetKey: "feature_listing" },
  { preset: "featureDetailCta", widgetKey: "cta_banner" }
] as const satisfies readonly PresentationPresetReference[];

export type FeatureDetailCapablePublicWidgetPresentation = PublicWidgetPresentation &
  (typeof featureDetailCapablePublicWidgetPresets)[number];

export function isFeatureDetailCapablePublicWidgetPresentation(
  presentation: PublicWidgetPresentation
): presentation is FeatureDetailCapablePublicWidgetPresentation {
  return featureDetailCapablePublicWidgetPresets.some(
    (candidate) =>
      candidate.widgetKey === presentation.widgetKey && candidate.preset === presentation.preset
  );
}

export const pricingCapablePublicWidgetPresets = [
  { preset: "pricingHero", widgetKey: "inner_hero" },
  { preset: "pricingPlans", widgetKey: "pricing_plans" },
  { preset: "pricingComparison", widgetKey: "comparison_table" },
  { preset: "pricingExplainer", widgetKey: "how_it_works" },
  { preset: "pricingFaq", widgetKey: "faq_accordion" },
  { preset: "pricingCta", widgetKey: "cta_banner" }
] as const satisfies readonly PresentationPresetReference[];

export type PricingCapablePublicWidgetPresentation = PublicWidgetPresentation &
  (typeof pricingCapablePublicWidgetPresets)[number];

export function isPricingCapablePublicWidgetPresentation(
  presentation: PublicWidgetPresentation
): presentation is PricingCapablePublicWidgetPresentation {
  return pricingCapablePublicWidgetPresets.some(
    (candidate) =>
      candidate.widgetKey === presentation.widgetKey && candidate.preset === presentation.preset
  );
}

export const blogsCapablePublicWidgetPresets = [
  { preset: "blogsIndexHero", widgetKey: "inner_hero" },
  { preset: "blogsFeatured", widgetKey: "blog_listing" },
  { preset: "blogsIndex", widgetKey: "blog_listing" },
  { preset: "blogsIndexCta", widgetKey: "cta_banner" }
] as const satisfies readonly PresentationPresetReference[];

export type BlogsCapablePublicWidgetPresentation = PublicWidgetPresentation &
  (typeof blogsCapablePublicWidgetPresets)[number];

export function isBlogsCapablePublicWidgetPresentation(
  presentation: PublicWidgetPresentation
): presentation is BlogsCapablePublicWidgetPresentation {
  return blogsCapablePublicWidgetPresets.some(
    (candidate) =>
      candidate.widgetKey === presentation.widgetKey && candidate.preset === presentation.preset
  );
}

export const onboardingCapablePublicWidgetPresets = [
  { preset: "onboardingHero", widgetKey: "inner_hero" },
  { preset: "onboardingLearningPath", widgetKey: "cards_grid" },
  { preset: "onboardingLibrary", widgetKey: "onboarding_videos" },
  { preset: "onboardingCta", widgetKey: "cta_banner" }
] as const satisfies readonly PresentationPresetReference[];

export type OnboardingCapablePublicWidgetPresentation = PublicWidgetPresentation &
  (typeof onboardingCapablePublicWidgetPresets)[number];

export function isOnboardingCapablePublicWidgetPresentation(
  presentation: PublicWidgetPresentation
): presentation is OnboardingCapablePublicWidgetPresentation {
  return onboardingCapablePublicWidgetPresets.some(
    (candidate) =>
      candidate.widgetKey === presentation.widgetKey && candidate.preset === presentation.preset
  );
}

export const faqsCapablePublicWidgetPresets = [
  { preset: "faqsHero", widgetKey: "inner_hero" },
  { preset: "faqsDirectory", widgetKey: "faq_accordion" },
  { preset: "faqsNextSteps", widgetKey: "cards_grid" },
  { preset: "faqsCta", widgetKey: "cta_banner" }
] as const satisfies readonly PresentationPresetReference[];

export type FaqsCapablePublicWidgetPresentation = PublicWidgetPresentation &
  (typeof faqsCapablePublicWidgetPresets)[number];

export function isFaqsCapablePublicWidgetPresentation(
  presentation: PublicWidgetPresentation
): presentation is FaqsCapablePublicWidgetPresentation {
  return faqsCapablePublicWidgetPresets.some(
    (candidate) =>
      candidate.widgetKey === presentation.widgetKey && candidate.preset === presentation.preset
  );
}

export const contactCapablePublicWidgetPresets = [
  { preset: "contactHero", widgetKey: "inner_hero" },
  { preset: "contactDetails", widgetKey: "contact_info" },
  { preset: "contactServiceRequest", widgetKey: "service_request_form" },
  { preset: "contactHelpPaths", widgetKey: "cards_grid" }
] as const satisfies readonly PresentationPresetReference[];

export type ContactCapablePublicWidgetPresentation = PublicWidgetPresentation &
  (typeof contactCapablePublicWidgetPresets)[number];

export function isContactCapablePublicWidgetPresentation(
  presentation: PublicWidgetPresentation
): presentation is ContactCapablePublicWidgetPresentation {
  return contactCapablePublicWidgetPresets.some(
    (candidate) =>
      candidate.widgetKey === presentation.widgetKey && candidate.preset === presentation.preset
  );
}

export const policyCapablePublicWidgetPresets = [
  { preset: "policyHero", widgetKey: "inner_hero" },
  { preset: "policyDocument", widgetKey: "policy_rich_text" },
  { preset: "policyRelated", widgetKey: "cards_grid" },
  { preset: "policyCta", widgetKey: "cta_banner" }
] as const satisfies readonly PresentationPresetReference[];

export type PolicyCapablePublicWidgetPresentation = PublicWidgetPresentation &
  (typeof policyCapablePublicWidgetPresets)[number];

export function isPolicyCapablePublicWidgetPresentation(
  presentation: PublicWidgetPresentation
): presentation is PolicyCapablePublicWidgetPresentation {
  return policyCapablePublicWidgetPresets.some(
    (candidate) =>
      candidate.widgetKey === presentation.widgetKey && candidate.preset === presentation.preset
  );
}

export type PublicWidgetDispatchCapability =
  | "home-capable"
  | "pricing-capable"
  | "blogs-capable"
  | "onboarding-capable"
  | "faqs-capable"
  | "contact-capable"
  | "policy-capable"
  | "feature-detail-capable"
  | "legacy";

export const publicWidgetKeyCapabilities = {
  hero: "home-capable",
  inner_hero: "pricing-capable",
  rich_text: "legacy",
  cards_grid: "home-capable",
  logo_grid: "home-capable",
  feature_listing: "home-capable",
  feature_detail_hero: "feature-detail-capable",
  problem_solved: "feature-detail-capable",
  how_it_works: "pricing-capable",
  benefits: "home-capable",
  media_gallery: "feature-detail-capable",
  pricing_teaser: "home-capable",
  pricing_plans: "pricing-capable",
  comparison_table: "pricing-capable",
  faq_accordion: "home-capable",
  blog_listing: "blogs-capable",
  blog_post_content: "legacy",
  feature_guide: "legacy",
  cta_banner: "home-capable",
  contact_info: "contact-capable",
  service_request_form: "contact-capable",
  app_store_links: "home-capable",
  company_profile_download: "home-capable",
  our_platforms: "legacy",
  onboarding_videos: "onboarding-capable",
  policy_rich_text: "policy-capable",
  status_message: "legacy"
} as const satisfies Record<PublicWidgetKey, PublicWidgetDispatchCapability>;

export type ResolvedPublicWidgetPresentation =
  | { dispatch: "home"; value: HomeCapablePublicWidgetPresentation }
  | { dispatch: "about"; value: AboutCapablePublicWidgetPresentation }
  | { dispatch: "features"; value: FeaturesCapablePublicWidgetPresentation }
  | { dispatch: "feature-detail"; value: FeatureDetailCapablePublicWidgetPresentation }
  | { dispatch: "pricing"; value: PricingCapablePublicWidgetPresentation }
  | { dispatch: "blogs"; value: BlogsCapablePublicWidgetPresentation }
  | { dispatch: "onboarding"; value: OnboardingCapablePublicWidgetPresentation }
  | { dispatch: "faqs"; value: FaqsCapablePublicWidgetPresentation }
  | { dispatch: "contact"; value: ContactCapablePublicWidgetPresentation }
  | { dispatch: "policy"; value: PolicyCapablePublicWidgetPresentation }
  | { dispatch: "legacy"; value: PublicWidgetPresentation | null };

export interface PublicWidgetViewModel {
  sectionBackground?: SectionBackground;
  id: string;
  key: PublicWidgetKey;
  content: JsonObject;
  fallbackContent: JsonObject;
  config: JsonObject;
  presentation: ResolvedPublicWidgetPresentation;
}

export interface RendererProps {
  bootstrap: PublicBootstrap;
  collections: PublicCollections;
  editorPreview?: boolean;
  language: SupportedLanguage;
  page: PublicPage;
}

export type WidgetBlockProps = RendererProps & {
  privatePreview?: boolean;
  mediaById: ReadonlyMap<string, PublicMedia>;
  widget: PublicWidgetViewModel;
};
