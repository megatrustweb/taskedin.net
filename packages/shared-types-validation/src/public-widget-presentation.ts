import { z } from "zod";

import { publicBackgroundPresetSchema, publicSectionMotionSchema } from "./public-theme.ts";
import {
  publicPresentationAlignments,
  publicPresentationDensities,
  publicPresentationHeadingScales,
  isPublicPresentationWidgetKey,
  publicPresentationLayouts,
  publicPresentationMediaPositions,
  publicPresentationWidgetKeys,
  type PublicPresentationWidgetKey
} from "./public-widget-presentation-values.ts";

export {
  isPublicPresentationWidgetKey,
  publicPresentationAlignments,
  publicPresentationDensities,
  publicPresentationHeadingScales,
  publicPresentationLayouts,
  publicPresentationMediaPositions,
  publicPresentationWidgetKeys,
  type PublicPresentationWidgetKey
} from "./public-widget-presentation-values.ts";
export const publicPresentationWidgetKeySchema = z.enum(publicPresentationWidgetKeys);

const layoutSchema = z.enum(publicPresentationLayouts);
const alignmentSchema = z.enum(publicPresentationAlignments);
const mediaPositionSchema = z.enum(publicPresentationMediaPositions);
const densitySchema = z.enum(publicPresentationDensities);
const headingScaleSchema = z.enum(publicPresentationHeadingScales);

const windowBehaviorEntrySchema = z
  .object({
    layout: layoutSchema.optional(),
    alignment: alignmentSchema.optional(),
    mediaPosition: mediaPositionSchema.optional(),
    density: densitySchema.optional()
  })
  .strict();

const windowBehaviorSchema = z
  .object({
    compact: windowBehaviorEntrySchema.optional(),
    medium: windowBehaviorEntrySchema.optional(),
    expanded: windowBehaviorEntrySchema.optional(),
    large: windowBehaviorEntrySchema.optional(),
    extraLarge: windowBehaviorEntrySchema.optional()
  })
  .strict()
  .prefault({});

const languageVisibilitySchema = z
  .object({
    ar: z.boolean().default(true),
    en: z.boolean().default(true)
  })
  .strict()
  .prefault({});

const presentationFields = {
  version: z.literal(1).default(1),
  layout: layoutSchema.default("default"),
  background: publicBackgroundPresetSchema.default("none"),
  alignment: alignmentSchema.default("start"),
  mediaPosition: mediaPositionSchema.default("none"),
  density: densitySchema.default("comfortable"),
  headingScale: headingScaleSchema.default("default"),
  windowBehavior: windowBehaviorSchema,
  motion: publicSectionMotionSchema.default("none"),
  intensity: z.number().min(0).max(100).default(0),
  languageVisibility: languageVisibilitySchema
} as const;

const heroPresentationSchema = z
  .object({
    widgetKey: z.literal("hero"),
    preset: z.enum(["default", "homeHeroV2"]),
    ...presentationFields
  })
  .strict();

const innerHeroPresentationSchema = z
  .object({
    widgetKey: z.literal("inner_hero"),
    preset: z.enum([
      "default",
      "aboutHero",
      "featuresIndexHero",
      "pricingHero",
      "blogsIndexHero",
      "onboardingHero",
      "faqsHero",
      "contactHero",
      "policyHero"
    ]),
    ...presentationFields
  })
  .strict();

const featureDetailHeroPresentationSchema = z
  .object({
    widgetKey: z.literal("feature_detail_hero"),
    preset: z.enum(["default", "featureDetailHero"]),
    ...presentationFields
  })
  .strict();

const problemSolvedPresentationSchema = z
  .object({
    widgetKey: z.literal("problem_solved"),
    preset: z.enum(["default", "featureDetailProblem"]),
    ...presentationFields
  })
  .strict();

const richTextPresentationSchema = z
  .object({
    widgetKey: z.literal("rich_text"),
    preset: z.enum(["default", "aboutStory"]),
    ...presentationFields
  })
  .strict();

const policyRichTextPresentationSchema = z
  .object({
    widgetKey: z.literal("policy_rich_text"),
    preset: z.enum(["default", "policyDocument"]),
    ...presentationFields
  })
  .strict();

const cardsGridPresentationSchema = z
  .object({
    widgetKey: z.literal("cards_grid"),
    preset: z.enum([
      "default",
      "showcaseSlider",
      "featuresWheelV2",
      "solutionTabs",
      "testimonialCarousel",
      "aboutReasons",
      "aboutPrinciples",
      "aboutCapabilities",
      "aboutResults",
      "onboardingLearningPath",
      "faqsNextSteps",
      "contactHelpPaths",
      "policyRelated"
    ]),
    ...presentationFields
  })
  .strict();

const howItWorksPresentationSchema = z
  .object({
    widgetKey: z.literal("how_it_works"),
    preset: z.enum(["default", "aboutOriginTimeline", "pricingExplainer", "featureDetailProcess"]),
    ...presentationFields
  })
  .strict();

const splitPresentationFields = {
  swapSides: z.boolean().optional(),
  showHeadingUnderline: z.boolean().optional()
};

const benefitsPresentationSchema = z
  .object({
    widgetKey: z.literal("benefits"),
    preset: z.enum(["default", "mediaSplit", "editorialFeature", "featureDetailBenefits"]),
    ...splitPresentationFields,
    ...presentationFields
  })
  .strict();

const mediaGalleryPresentationSchema = z
  .object({
    widgetKey: z.literal("media_gallery"),
    preset: z.enum(["default", "aboutProductSpotlight", "featureDetailMedia"]),
    ...presentationFields
  })
  .strict();

const featureListingPresentationSchema = z
  .object({
    widgetKey: z.literal("feature_listing"),
    preset: z.enum([
      "default",
      "capabilityColumns",
      "useCasesSlider",
      "featuresIndexGrid",
      "featureDetailRelated"
    ]),
    ...presentationFields
  })
  .strict();

const appStoreLinksPresentationSchema = z
  .object({
    widgetKey: z.literal("app_store_links"),
    preset: z.enum(["default", "mobileShowcase", "storeDownload"]),
    ...presentationFields
  })
  .strict();

function defaultOnlyPresentationSchema<Key extends PublicPresentationWidgetKey>(key: Key) {
  return z
    .object({
      widgetKey: z.literal(key),
      preset: z.literal("default"),
      ...presentationFields
    })
    .strict();
}

const pricingTeaserPresentationSchema = defaultOnlyPresentationSchema("pricing_teaser");
const pricingPlansPresentationSchema = z
  .object({
    widgetKey: z.literal("pricing_plans"),
    preset: z.enum(["default", "pricingPlans"]),
    ...presentationFields
  })
  .strict();
const comparisonTablePresentationSchema = z
  .object({
    widgetKey: z.literal("comparison_table"),
    preset: z.enum(["default", "pricingComparison"]),
    ...presentationFields
  })
  .strict();
const logoGridPresentationSchema = z
  .object({
    widgetKey: z.literal("logo_grid"),
    preset: z.enum(["default", "aboutBrands", "integrationsOrbit"]),
    ...splitPresentationFields,
    ...presentationFields
  })
  .strict();
const blogListingPresentationSchema = z
  .object({
    widgetKey: z.literal("blog_listing"),
    preset: z.enum(["default", "blogsFeatured", "blogsIndex"]),
    ...presentationFields
  })
  .strict();
const onboardingVideosPresentationSchema = z
  .object({
    widgetKey: z.literal("onboarding_videos"),
    preset: z.enum(["default", "onboardingLibrary"]),
    ...presentationFields
  })
  .strict();
const companyProfilePresentationSchema = defaultOnlyPresentationSchema("company_profile_download");
const contactInfoPresentationSchema = z
  .object({
    widgetKey: z.literal("contact_info"),
    preset: z.enum(["default", "contactDetails"]),
    ...presentationFields
  })
  .strict();
const serviceRequestFormPresentationSchema = z
  .object({
    widgetKey: z.literal("service_request_form"),
    preset: z.enum(["default", "contactServiceRequest"]),
    ...presentationFields
  })
  .strict();
const faqAccordionPresentationSchema = z
  .object({
    widgetKey: z.literal("faq_accordion"),
    preset: z.enum(["default", "pricingFaq", "faqsDirectory"]),
    ...presentationFields
  })
  .strict();
const ctaBannerPresentationSchema = z
  .object({
    widgetKey: z.literal("cta_banner"),
    preset: z.enum([
      "default",
      "aboutCta",
      "featuresIndex",
      "pricingCta",
      "blogsIndexCta",
      "onboardingCta",
      "faqsCta",
      "policyCta",
      "featureDetailCta"
    ]),
    ...presentationFields
  })
  .strict();

export const publicWidgetPresentationSchema = z.discriminatedUnion("widgetKey", [
  heroPresentationSchema,
  innerHeroPresentationSchema,
  featureDetailHeroPresentationSchema,
  problemSolvedPresentationSchema,
  richTextPresentationSchema,
  policyRichTextPresentationSchema,
  cardsGridPresentationSchema,
  howItWorksPresentationSchema,
  benefitsPresentationSchema,
  mediaGalleryPresentationSchema,
  featureListingPresentationSchema,
  appStoreLinksPresentationSchema,
  pricingTeaserPresentationSchema,
  pricingPlansPresentationSchema,
  comparisonTablePresentationSchema,
  logoGridPresentationSchema,
  blogListingPresentationSchema,
  onboardingVideosPresentationSchema,
  companyProfilePresentationSchema,
  contactInfoPresentationSchema,
  serviceRequestFormPresentationSchema,
  faqAccordionPresentationSchema,
  ctaBannerPresentationSchema
]);

export type PublicWidgetPresentation = z.infer<typeof publicWidgetPresentationSchema>;

function defaultPresentation(widgetKey: PublicPresentationWidgetKey): PublicWidgetPresentation {
  return publicWidgetPresentationSchema.parse({ widgetKey, preset: "default" });
}

export const defaultPublicWidgetPresentations: Record<
  PublicPresentationWidgetKey,
  PublicWidgetPresentation
> = {
  hero: defaultPresentation("hero"),
  inner_hero: defaultPresentation("inner_hero"),
  feature_detail_hero: defaultPresentation("feature_detail_hero"),
  problem_solved: defaultPresentation("problem_solved"),
  rich_text: defaultPresentation("rich_text"),
  policy_rich_text: defaultPresentation("policy_rich_text"),
  cards_grid: defaultPresentation("cards_grid"),
  how_it_works: defaultPresentation("how_it_works"),
  benefits: defaultPresentation("benefits"),
  media_gallery: defaultPresentation("media_gallery"),
  feature_listing: defaultPresentation("feature_listing"),
  app_store_links: defaultPresentation("app_store_links"),
  pricing_teaser: defaultPresentation("pricing_teaser"),
  pricing_plans: defaultPresentation("pricing_plans"),
  comparison_table: defaultPresentation("comparison_table"),
  logo_grid: defaultPresentation("logo_grid"),
  blog_listing: defaultPresentation("blog_listing"),
  onboarding_videos: defaultPresentation("onboarding_videos"),
  company_profile_download: defaultPresentation("company_profile_download"),
  contact_info: defaultPresentation("contact_info"),
  service_request_form: defaultPresentation("service_request_form"),
  faq_accordion: defaultPresentation("faq_accordion"),
  cta_banner: defaultPresentation("cta_banner")
};

export const publicWidgetConfigSchema = z.looseObject({
  presentation: publicWidgetPresentationSchema.optional()
});

export type PublicWidgetConfig = z.infer<typeof publicWidgetConfigSchema>;

export type PublicWidgetConfigResolution = {
  data: PublicWidgetConfig;
  issues: z.ZodIssue[];
};

function legacyConfigWithoutPresentation(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return {};
  }

  return Object.fromEntries(
    Object.entries(input as Record<string, unknown>).filter(([key]) => key !== "presentation")
  );
}

export function resolvePublicWidgetConfig(
  widgetKey: string,
  input: unknown
): PublicWidgetConfigResolution {
  const legacyConfig = legacyConfigWithoutPresentation(input);
  const candidate =
    input && typeof input === "object" && !Array.isArray(input)
      ? (input as Record<string, unknown>).presentation
      : undefined;
  const objectResult = z.looseObject({}).safeParse(input);

  if (!isPublicPresentationWidgetKey(widgetKey)) {
    if (candidate === undefined) {
      return objectResult.success
        ? { data: legacyConfig, issues: [] }
        : { data: {}, issues: objectResult.error.issues };
    }

    return {
      data: legacyConfig,
      issues: [
        {
          code: "custom",
          path: ["presentation"],
          message: `Widget key ${widgetKey} does not support public presentation configuration.`
        }
      ]
    };
  }

  const fallback = defaultPublicWidgetPresentations[widgetKey];

  if (candidate === undefined) {
    return objectResult.success
      ? { data: { ...legacyConfig, presentation: fallback }, issues: [] }
      : { data: { presentation: fallback }, issues: objectResult.error.issues };
  }

  const parsed = publicWidgetPresentationSchema.safeParse(candidate);
  if (parsed.success && parsed.data.widgetKey === widgetKey) {
    return { data: { ...legacyConfig, presentation: parsed.data }, issues: [] };
  }

  const issues: z.ZodIssue[] = parsed.success
    ? [
        {
          code: "custom",
          path: ["presentation", "widgetKey"],
          message: "Presentation widgetKey must match the existing widget definition key."
        }
      ]
    : parsed.error.issues.map((issue) => ({
        ...issue,
        path: ["presentation", ...issue.path]
      }));

  return { data: { ...legacyConfig, presentation: fallback }, issues };
}
