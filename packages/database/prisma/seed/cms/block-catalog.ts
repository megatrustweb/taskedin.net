import type { PagePurpose } from "@taskedin/shared-types-validation";

import {
  CUSTOM_CODE_BLOCK_KEY,
  CUSTOM_CODE_PRESET,
  CUSTOM_CODE_RENDERER_KEY
} from "../../../../shared-types-validation/src/custom-code.ts";
import { getBlockMetadata } from "../../../../shared-types-validation/src/block-metadata.ts";
import { blockIdentityKey } from "../../composition/legacy-composition-mapping.ts";

export type BlockCatalogEntry = {
  key: string;
  purpose: PagePurpose | null;
  rendererKey: string;
  preset: string;
  nameAr: string;
  nameEn: string;
  descriptionAr?: string;
  descriptionEn?: string;
  category: string;
  styleKey: string;
  catalogRevision: number;
  schemaVersion: number;
};

type ApprovedBlockRow = readonly [purpose: PagePurpose, rendererKey: string, preset: string];

// The registry owns renderer bindings and template section order, independent of display names.
const approvedBlockRows = [
  ["HOME", "hero", "homeHeroV2"],
  ["HOME", "cards_grid", "showcaseSlider"],
  ["HOME", "cards_grid", "featuresWheelV2"],
  ["HOME", "benefits", "mediaSplit"],
  ["HOME", "benefits", "editorialFeature"],
  ["HOME", "feature_listing", "capabilityColumns"],
  ["HOME", "feature_listing", "useCasesSlider"],
  ["HOME", "pricing_teaser", "default"],
  ["HOME", "cards_grid", "solutionTabs"],
  ["HOME", "app_store_links", "mobileShowcase"],
  ["HOME", "logo_grid", "integrationsOrbit"],
  ["HOME", "logo_grid", "default"],
  ["HOME", "cards_grid", "testimonialCarousel"],
  ["HOME", "blog_listing", "default"],
  ["HOME", "company_profile_download", "default"],
  ["HOME", "faq_accordion", "default"],
  ["HOME", "app_store_links", "storeDownload"],
  ["HOME", "cta_banner", "default"],
  ["ABOUT", "inner_hero", "aboutHero"],
  ["ABOUT", "cards_grid", "aboutReasons"],
  ["ABOUT", "how_it_works", "aboutOriginTimeline"],
  ["ABOUT", "rich_text", "aboutStory"],
  ["ABOUT", "cards_grid", "aboutPrinciples"],
  ["ABOUT", "media_gallery", "aboutProductSpotlight"],
  ["ABOUT", "cards_grid", "aboutCapabilities"],
  ["ABOUT", "cards_grid", "aboutResults"],
  ["ABOUT", "logo_grid", "aboutBrands"],
  ["ABOUT", "cta_banner", "aboutCta"],
  ["FEATURES_INDEX", "inner_hero", "featuresIndexHero"],
  ["FEATURES_INDEX", "feature_listing", "featuresIndexGrid"],
  ["FEATURES_INDEX", "cta_banner", "featuresIndex"],
  ["FEATURE_DETAIL", "feature_detail_hero", "featureDetailHero"],
  ["FEATURE_DETAIL", "feature_guide", "default"],
  ["FEATURE_DETAIL", "problem_solved", "featureDetailProblem"],
  ["FEATURE_DETAIL", "how_it_works", "featureDetailProcess"],
  ["FEATURE_DETAIL", "benefits", "featureDetailBenefits"],
  ["FEATURE_DETAIL", "media_gallery", "featureDetailMedia"],
  ["FEATURE_DETAIL", "feature_listing", "featureDetailRelated"],
  ["FEATURE_DETAIL", "cta_banner", "featureDetailCta"],
  ["BLOG_INDEX", "inner_hero", "blogsIndexHero"],
  ["BLOG_INDEX", "blog_listing", "blogsFeatured"],
  ["BLOG_INDEX", "blog_listing", "blogsIndex"],
  ["BLOG_INDEX", "cta_banner", "blogsIndexCta"],
  ["BLOG_POST", "inner_hero", "default"],
  ["BLOG_POST", "blog_post_content", "default"],
  ["PRICING", "inner_hero", "pricingHero"],
  ["PRICING", "pricing_plans", "pricingPlans"],
  ["PRICING", "comparison_table", "pricingComparison"],
  ["PRICING", "how_it_works", "pricingExplainer"],
  ["PRICING", "faq_accordion", "pricingFaq"],
  ["PRICING", "cta_banner", "pricingCta"],
  ["CONTACT", "inner_hero", "contactHero"],
  ["CONTACT", "contact_info", "contactDetails"],
  ["CONTACT", "service_request_form", "contactServiceRequest"],
  ["CONTACT", "cards_grid", "contactHelpPaths"],
  ["FAQ", "inner_hero", "faqsHero"],
  ["FAQ", "faq_accordion", "faqsDirectory"],
  ["FAQ", "cards_grid", "faqsNextSteps"],
  ["FAQ", "cta_banner", "faqsCta"],
  ["ONBOARDING", "inner_hero", "onboardingHero"],
  ["ONBOARDING", "cards_grid", "onboardingLearningPath"],
  ["ONBOARDING", "onboarding_videos", "onboardingLibrary"],
  ["ONBOARDING", "cta_banner", "onboardingCta"],
  ["POLICY", "inner_hero", "policyHero"],
  ["POLICY", "policy_rich_text", "policyDocument"],
  ["POLICY", "cards_grid", "policyRelated"],
  ["POLICY", "cta_banner", "policyCta"],
  ["NOT_FOUND", "status_message", "default"]
] as const satisfies readonly ApprovedBlockRow[];

function labels(key: string) {
  const metadata = getBlockMetadata(key);
  if (!metadata) throw new Error(`Missing bilingual Block metadata for ${key}`);
  const { nameAr, nameEn, descriptionAr, descriptionEn } = metadata;
  return { nameAr, nameEn, descriptionAr, descriptionEn };
}

const purposeBlockCatalog: readonly BlockCatalogEntry[] = approvedBlockRows.map(
  ([purpose, rendererKey, preset]) => {
    const key = blockIdentityKey({ purpose, rendererKey, preset });
    return {
      key,
      purpose,
      rendererKey,
      preset,
      ...labels(key),
      category: purpose.toLowerCase(),
      styleKey: preset,
      catalogRevision: preset === "featuresWheelV2" || preset === "blogsIndex" ? 2 : 1,
      schemaVersion: preset === "featuresWheelV2" ? 2 : 1
    };
  }
);

export const blockCatalog: readonly BlockCatalogEntry[] = [
  ...purposeBlockCatalog,
  {
    key: CUSTOM_CODE_BLOCK_KEY,
    purpose: null,
    rendererKey: CUSTOM_CODE_RENDERER_KEY,
    preset: CUSTOM_CODE_PRESET,
    ...labels(CUSTOM_CODE_BLOCK_KEY),
    category: "custom",
    styleKey: CUSTOM_CODE_PRESET,
    catalogRevision: 1,
    schemaVersion: 1
  }
];
