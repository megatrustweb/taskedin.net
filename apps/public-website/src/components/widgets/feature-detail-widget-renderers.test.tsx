import {
  defaultPublicHeaderConfig,
  defaultPublicTheme,
  type FeatureDetailLayout,
  type PublicMedia
} from "@taskedin/shared-types-validation";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type {
  JsonObject,
  PublicBootstrap,
  PublicCollections,
  PublicFeature,
  PublicPage,
  PublicPageWidget,
  SupportedLanguage
} from "../../lib/types";
import { PublicPageRenderer } from "../public-page-renderer";

const item = (id: string, prefix = "Item") => ({
  description: `${prefix} description ${id}`,
  iconKey: "layers",
  id,
  title: `${prefix} ${id}`
});

const trustItems = ["free", "secure", "ready"].map((id) => ({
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

const widgetPairs = [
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

function detailWidget(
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

const parentPage: PublicPage = {
  id: "features-page",
  slugAr: "features",
  slugEn: "features",
  titleAr: "المميزات",
  titleEn: "Features",
  widgets: []
};

const relatedFeatures: PublicFeature[] = Array.from({ length: 4 }, (_, index) => {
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

const media: PublicMedia[] = ["hero-media", "media-1", "media-2"].map((id) => ({
  altTextAr: `وسائط ${id}`,
  altTextEn: `Media ${id}`,
  height: 900,
  id,
  mimeType: "image/png",
  url: `https://cdn.example.test/${id}.png`,
  variants: [],
  width: 1600
}));

const bootstrap: PublicBootstrap = {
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

const baseCollections: PublicCollections = {
  blogPosts: [],
  faqs: [],
  featureCategories: [],
  features: relatedFeatures,
  media: [],
  onboarding: { categories: [], items: [], media: [] },
  pricing: { comparisonRows: [], media: [], modules: [], plans: [] },
  requestTypes: []
};

function renderDetail(
  language: SupportedLanguage,
  options: {
    bootstrap?: PublicBootstrap;
    collections?: PublicCollections;
    layout?: FeatureDetailLayout;
    preview?: boolean;
  } = {}
) {
  const page: PublicPage = {
    id: "feature-page",
    parent: parentPage,
    purpose: "FEATURE_DETAIL",
    slugAr: "project-task-management",
    slugEn: "project-task-management",
    titleAr: "إدارة المشاريع والمهام",
    titleEn: "Task & Project Management",
    widgets: widgetPairs.map(([key, preset], index) =>
      detailWidget(key, preset, index, options.layout)
    )
  };
  return renderToStaticMarkup(
    <PublicPageRenderer
      bootstrap={options.bootstrap ?? bootstrap}
      collections={options.collections ?? baseCollections}
      language={language}
      page={page}
      preview={options.preview ? { kind: "composition" } : undefined}
    />
  );
}

describe("Feature Detail widget renderers", () => {
  it.each(["ar", "en"] as const)(
    "renders every isolated %s section in all three library layouts",
    (language) => {
      for (const layout of ["v1", "v2", "v3"] as const) {
        for (const [key, preset] of widgetPairs) {
          const page: PublicPage = {
            id: "block-preview",
            purpose: "FEATURE_DETAIL",
            slugAr: "",
            slugEn: "",
            titleAr: "قسم",
            titleEn: "Section",
            widgets: [detailWidget(key, preset, 0, layout)]
          };
          for (const kind of ["thumbnail", "composition"] as const) {
            const markup = renderToStaticMarkup(
              <PublicPageRenderer
                bootstrap={bootstrap}
                collections={baseCollections}
                language={language}
                page={page}
                preview={{ kind }}
              />
            );
            expect(markup).toContain(`feature-detail-section--${layout}`);
            expect(markup).toContain(`data-widget-preset="${preset}"`);
            expect(markup).toContain(language === "ar" ? "محتوى عربي" : "English content");
          }
        }
      }
    }
  );

  it.each(["ar", "en"] as const)(
    "preserves both Trust Banner actions and trust items in %s",
    (language) => {
      for (const layout of ["v1", "v2"] as const) {
        const markup = renderDetail(language, { layout });
        const banner =
          markup.split('data-widget-preset="featureDetailCta"')[1]?.split("</section>")[0] ?? "";
        expect(banner).toContain(`dir="${language === "ar" ? "rtl" : "ltr"}"`);
        expect(banner).toContain('href="https://example.test/free-trial"');
        expect(banner).toContain("/contact-us");
        expect(banner.match(/<a /g)).toHaveLength(2);
        for (const { label } of trustItems) expect(banner).toContain(label);
      }
    }
  );

  it("connects the V1 hero to the tour and localizes the V2 guide navigation", () => {
    expect(renderDetail("en", { layout: "v1" })).toContain('href="#detail-4-heading"');
    const guide = renderDetail("ar", { layout: "v2" });
    expect(guide).toContain('aria-label="في هذه الصفحة"');
    expect(guide).toContain('href="#detail-2-heading"');
    expect(guide).toContain('id="detail-2-heading"');
  });

  it("keeps all V3 tour media visible in the server-rendered fallback", () => {
    const tour = renderDetail("en", { layout: "v3" });
    expect(tour).toContain('data-enhanced="false"');
    expect(tour.match(/class="feature-detail-media-card"/g)).toHaveLength(3);
    expect(tour).not.toContain('role="tablist"');
    expect(tour).not.toContain('class="feature-detail-hero__media"');
  });

  it("renders the complete seven-section composition in initial HTML", () => {
    const markup = renderDetail("en");
    expect(markup.match(/class="section-shell feature-detail-section/g)).toHaveLength(7);
    expect(markup.match(/<h1/g)).toHaveLength(1);
    expect(markup.match(/class="feature-detail-problem-card"/g)).toHaveLength(5);
    expect(markup.match(/class="feature-detail-process-step"/g)).toHaveLength(5);
    expect(markup.match(/class="feature-detail-benefit-card"/g)).toHaveLength(6);
    expect(markup.match(/class="feature-detail-team-card"/g)).toHaveLength(6);
    expect(markup.match(/class="feature-detail-media-card"/g)).toHaveLength(3);
    expect(markup.match(/class="feature-detail-related-card"/g)).toHaveLength(4);
    for (const [, preset] of widgetPairs)
      expect(markup).toContain(`data-widget-preset="${preset}"`);
    expect(markup).toContain("English content");
    expect(markup).toContain("Task &amp; Project Management");
  });

  it("renders localized breadcrumbs, copy, and routes for Arabic", () => {
    const markup = renderDetail("ar");
    expect(markup).toContain('dir="rtl"');
    expect(markup).toContain("محتوى عربي");
    expect(markup).toContain("المميزات");
    expect(markup).toContain("إدارة المشاريع والمهام");
    expect(markup).toContain('href="/features/related-1"');
    expect(markup).not.toContain("English content");
  });

  it("keeps media cards static without destinations and omits unsafe CTA fallbacks", () => {
    const withoutDestinations = renderDetail("en", {
      bootstrap: { ...bootstrap, externalLinks: [], routeCatalogue: [] }
    });
    expect(withoutDestinations).not.toContain('href="#"');
    expect(withoutDestinations).not.toContain("Start free trial</a>");
    expect(withoutDestinations).not.toContain("Open feature</a>");
    expect(withoutDestinations.match(/class="feature-detail-media-card"/g)).toHaveLength(3);
    expect(withoutDestinations).not.toContain('data-media-id="media-3"');
  });

  it.each(["ar", "en"] as const)(
    "keeps all seven template sections editable in %s before related features are selected",
    (language) => {
      const markup = renderDetail(language, {
        collections: { ...baseCollections, features: [] },
        layout: "v3",
        preview: true
      });
      expect(markup.match(/feature-detail-section--v3/g)).toHaveLength(7);
      expect(markup).toContain(
        language === "ar" ? "اختر أربع خصائص" : "Choose four published features"
      );
      expect(markup).not.toContain('class="feature-detail-related-card"');
    }
  );

  it("filters missing related pages and suppresses the section when none remain", () => {
    const partial = renderDetail("en", {
      collections: { ...baseCollections, features: relatedFeatures.slice(0, 2) }
    });
    expect(partial.match(/class="feature-detail-related-card"/g)).toHaveLength(2);

    const empty = renderDetail("en", {
      collections: { ...baseCollections, features: [] }
    });
    expect(empty).not.toContain('data-widget-preset="featureDetailRelated"');
    expect(empty).not.toContain("Features that work together");
  });
});
