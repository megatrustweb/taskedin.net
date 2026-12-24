import {
  defaultPublicHeaderConfig,
  defaultPublicTheme,
  type FeatureDetailLayout,
  type PublicMedia
} from "@taskedin/shared-types-validation";
import type {
  JsonObject,
  PublicBootstrap,
  PublicCollections,
  PublicFeature,
  PublicPage,
  PublicPageWidget,
  SupportedLanguage
} from "../../lib/types";
const item = (id: string, prefix = "Item") => ({
  description: `${prefix} description ${id}`,
  iconKey: "layers",
  id,
  title: `${prefix} ${id}`
});

export const trustItems = ["free", "secure", "ready"].map((id) => ({
  iconKey: "shield",
  id,
  label: `Trust ${id}`
}));

const contentByPreset = {
  featureDetailHero: {
    description: "Plan clear work with one shared source of truth.",
    eyebrow: "Task management",
    primaryCtaLabel: "Start free trial",
    secondaryCtaLabel: "See pricing",
    title: "Bring <highlight>every task</highlight> into focus",
    trustItems
  },
  featureDetailProblem: {
    description: "Replace scattered requests with visible ownership.",
    eyebrow: "The challenge",
    problems: Array.from({ length: 5 }, (_, index) => item(`problem-${index + 1}`, "Problem")),
    title: "Work stops slipping through the gaps"
  },
  featureDetailProcess: {
    description: "Use one repeatable workflow.",
    eyebrow: "How it works",
    steps: Array.from({ length: 5 }, (_, index) => ({
      description: `Step description ${index + 1}`,
      id: `step-${index + 1}`,
      title: `Step ${index + 1}`
    })),
    title: "From request to completed work"
  },
  featureDetailBenefits: {
    benefits: Array.from({ length: 6 }, (_, index) => item(`benefit-${index + 1}`, "Benefit")),
    description: "Give the whole team a clearer operating rhythm.",
    eyebrow: "Why Taskedin",
    teamDescription: "Support every role without losing context.",
    teamTitle: "Built for <highlight>real teams</highlight>",
    teamUseCases: Array.from({ length: 6 }, (_, index) => item(`team-${index + 1}`, "Team")),
    title: "What changes when work is visible"
  },
  featureDetailMedia: {
    description: "Explore the product in action.",
    eyebrow: "Product tour",
    mediaItems: Array.from({ length: 3 }, (_, index) => ({
      description: `Media description ${index + 1}`,
      id: `media-${index + 1}`,
      mediaId: `media-${index + 1}`,
      title: `Media ${index + 1}`,
      ...(index === 0 ? { actionLabel: "Open feature", actionPageId: "related-page-1" } : {})
    })),
    title: "See how it works"
  },
  featureDetailRelated: {
    description: "Continue building your workflow.",
    eyebrow: "Explore more",
    learnMoreLabel: "Learn more",
    title: "Features that work together"
  },
  featureDetailCta: {
    description: "Start with a workflow your team can understand.",
    eyebrow: "Ready to begin",
    primaryCtaLabel: "Start free trial",
    secondaryCtaLabel: "Contact us",
    title: "Bring your work into <highlight>one place</highlight>",
    trustItems
  }
} as const;

export const widgetPairs = [
  ["feature_detail_hero", "featureDetailHero"],
  ["problem_solved", "featureDetailProblem"],
  ["how_it_works", "featureDetailProcess"],
  ["benefits", "featureDetailBenefits"],
  ["media_gallery", "featureDetailMedia"],
  ["feature_listing", "featureDetailRelated"],
  ["cta_banner", "featureDetailCta"]
] as const;

function localizedContent(value: JsonObject, language: SupportedLanguage): JsonObject {
  const marker = language === "ar" ? "محتوى عربي" : "English content";
  return { ...value, description: `${marker}: ${String(value.description)}` };
}

export function detailWidget(
  key: (typeof widgetPairs)[number][0],
  preset: (typeof widgetPairs)[number][1],
  ordering: number,
  layout?: FeatureDetailLayout
): PublicPageWidget {
  const featureDetail: JsonObject =
    preset === "featureDetailHero"
      ? { mediaId: "hero-media" }
      : preset === "featureDetailRelated"
        ? {
            relatedFeaturePageIds: [
              "related-page-1",
              "related-page-2",
              "related-page-3",
              "related-page-4"
            ]
          }
        : {};
  return {
    config: {
      featureDetail,
      presentation: { preset, widgetKey: key },
      ...(layout ? { featureDetailLayout: layout } : {}),
      ...(preset === "featureDetailHero" || preset === "featureDetailCta"
        ? {
            primaryCtaExternalLinkKey: "free_trial",
            secondaryCtaLink: "/contact-us"
          }
        : {})
    },
    contentAr: localizedContent(contentByPreset[preset] as JsonObject, "ar"),
    contentEn: localizedContent(contentByPreset[preset] as JsonObject, "en"),
    id: `detail-${ordering}`,
    ordering,
    widgetDefinition: { id: `definition-${key}`, key, nameAr: "قسم", nameEn: "Section" }
  };
}

export const parentPage: PublicPage = {
  id: "features-page",
  slugAr: "features",
  slugEn: "features",
  titleAr: "المميزات",
  titleEn: "Features",
  widgets: []
};

export const relatedFeatures: PublicFeature[] = Array.from({ length: 4 }, (_, index) => {
  const number = index + 1;
  const page: PublicPage = {
    id: `related-page-${number}`,
    parent: parentPage,
    slugAr: `related-${number}`,
    slugEn: `related-${number}`,
    titleAr: `ميزة مرتبطة ${number}`,
    titleEn: `Related feature ${number}`,
    widgets: []
  };
  return {
    category: {
      id: "execution",
      nameAr: "التنفيذ",
      nameEn: "Execution",
      slugAr: "execution",
      slugEn: "execution"
    },
    iconKey: "check-square",
    id: `feature-${number}`,
    page,
    pageId: page.id,
    showOnIndex: true,
    summaryAr: `ملخص عربي ${number}`,
    summaryEn: `English summary ${number}`
  };
});

export const media: PublicMedia[] = ["hero-media", "media-1", "media-2"].map((id) => ({
  altTextAr: `وسائط ${id}`,
  altTextEn: `Media ${id}`,
  height: 900,
  id,
  mimeType: "image/png",
  url: `https://cdn.example.test/${id}.png`,
  variants: [],
  width: 1600
}));

export const bootstrap: PublicBootstrap = {
  defaultLanguage: "ar",
  externalLinks: [
    {
      id: "free-trial",
      key: "free_trial",
      labelAr: "التجربة المجانية",
      labelEn: "Free trial",
      openInNewTab: true,
      url: "https://example.test/free-trial",
      visibleInAr: true,
      visibleInEn: true
    }
  ],
  footer: [],
  header: defaultPublicHeaderConfig,
  media,
  navigation: [],
  routeCatalogue: [
    {
      id: "related-page-1",
      parentId: "features-page",
      slugAr: "related-1",
      slugEn: "related-1"
    },
    {
      id: "features-page",
      parentId: null,
      slugAr: "features",
      slugEn: "features"
    }
  ],
  theme: defaultPublicTheme,
  validationIssues: []
};

export const baseCollections: PublicCollections = {
  blogPosts: [],
  faqs: [],
  featureCategories: [],
  features: relatedFeatures,
  media: [],
  onboarding: { categories: [], items: [], media: [] },
  pricing: { comparisonRows: [], media: [], modules: [], plans: [] },
  requestTypes: []
};
