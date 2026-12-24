import { readStylesheet } from "../../styles/read-stylesheet";
import { defaultPublicHeaderConfig, defaultPublicTheme } from "@taskedin/shared-types-validation";
import type { PublicMedia } from "@taskedin/shared-types-validation";
import { isValidElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it, onTestFinished, vi } from "vitest";

import type {
  JsonObject,
  PublicBootstrap,
  PublicCollections,
  PublicFeature,
  PublicPage,
  PublicPageWidget,
  PublicPricingPlan,
  SupportedLanguage
} from "../../lib/types";
import { PublicPageRenderer } from "../public-page-renderer";
import { TrackedLink } from "../tracked-link";
import {
  preloadAntigravityBackground,
  preloadStellarBackground,
  preloadStoreFallingRays
} from "../interaction/background-islands.client";
import {
  preloadFeatureOptionWheel,
  preloadHeroDecorations,
  preloadHomePricingCards,
  preloadSolutionTabs
} from "../interaction/home-interaction-islands.client";
import {
  preloadCapabilitySelector,
  preloadCardCarousel
} from "../interaction/collection-islands.client";

beforeAll(async () => {
  await Promise.all([
    preloadAntigravityBackground(),
    preloadStellarBackground(),
    preloadStoreFallingRays(),
    preloadFeatureOptionWheel(),
    preloadHeroDecorations(),
    preloadHomePricingCards(),
    preloadSolutionTabs(),
    preloadCapabilitySelector(),
    preloadCardCarousel()
  ]);
});

const dashboardMedia: PublicMedia = {
  altTextAr: "لوحة الفريق",
  altTextEn: "Team dashboard",
  height: 900,
  id: "dashboard-media",
  mimeType: "image/png",
  url: "https://cdn.example.test/dashboard.png",
  variants: [],
  width: 1600
};

const companyProfilePdf: PublicMedia = {
  altTextAr: "ملف الشركة",
  altTextEn: "Company profile",
  id: "company-profile-pdf",
  mimeType: "application/pdf",
  url: "https://cdn.example.test/company-profile-selected.pdf",
  variants: []
};

const faviconMedia: PublicMedia = {
  altTextAr: "",
  altTextEn: "",
  height: 96,
  id: "brand-favicon",
  mimeType: "image/png",
  url: "https://cdn.example.test/taskedin-favicon.png",
  variants: [],
  width: 100
};

function pricingPlan(overrides: Partial<PublicPricingPlan> = {}): PublicPricingPlan {
  return {
    ctaExternalLinkKey: null,
    ctaLabelAr: null,
    ctaLabelEn: null,
    currency: null,
    descriptionAr: null,
    descriptionEn: null,
    details: { version: 1, features: [], limits: [] },
    id: "plan-one",
    isMostPopular: false,
    key: "starter",
    monthlyPrice: null,
    pricingType: "FIXED",
    monthlyPriceBeforeDiscount: null,
    modules: [],
    nameAr: "",
    nameEn: "",
    ordering: 0,
    yearlyPrice: null,
    yearlyPriceBeforeDiscount: null,
    ...overrides
  };
}

const featureCategory = {
  id: "feature-category",
  nameAr: "إدارة المهام",
  nameEn: "Task Management",
  ordering: 0,
  slugAr: "task-management",
  slugEn: "task-management"
};

function publicFeature(page: PublicPage): PublicFeature {
  return {
    category: featureCategory,
    iconKey: "layers",
    id: page.id,
    page,
    pageId: page.id,
    summaryAr: "ملخص الميزة",
    summaryEn: "Feature summary",
    showOnIndex: true
  };
}

function heroMedia(
  id: string,
  fileName: string,
  width: number,
  height: number,
  mimeType: PublicMedia["mimeType"] = "image/png"
): PublicMedia {
  return {
    altTextAr: "وسائط بطل تجريبية",
    altTextEn: "Hero fixture media",
    height,
    id,
    mimeType,
    url: `https://cdn.example.test/${fileName}`,
    variants: [],
    width
  };
}

const heroRuntimeMedia = [
  heroMedia("hero-background", "curly-grid-bg.svg", 1440, 922, "image/svg+xml"),
  heroMedia("hero-browser", "hero-browser.png", 945, 391),
  heroMedia("hero-mobile", "hero-mobile.png", 440, 391),
  heroMedia("hero-orb-left", "blur-orb-left.svg", 880, 880, "image/svg+xml"),
  heroMedia("hero-orb-right", "blur-orb-right.svg", 740, 740, "image/svg+xml")
];

const bootstrap: PublicBootstrap = {
  defaultLanguage: "ar",
  externalLinks: [
    {
      id: "google-play",
      key: "google_play",
      labelAr: "Google Play",
      labelEn: "Google Play",
      openInNewTab: true,
      url: "https://example.test/google-play",
      visibleInAr: true,
      visibleInEn: true
    },
    {
      id: "app-store",
      key: "app_store",
      labelAr: "App Store",
      labelEn: "App Store",
      url: "https://example.test/app-store",
      visibleInAr: true,
      visibleInEn: false
    }
  ],
  footer: [],
  header: defaultPublicHeaderConfig,
  media: [],
  navigation: [],
  routeCatalogue: [],
  theme: defaultPublicTheme,
  validationIssues: []
};

const collections: PublicCollections = {
  blogPosts: [
    {
      coverMediaId: "dashboard-media",
      excerptAr: "مقتطف المقال",
      excerptEn: "CMS post excerpt",
      id: "post-one",
      slugAr: "المقال",
      slugEn: "post-one",
      titleAr: "المقال",
      titleEn: "CMS blog post"
    }
  ],
  faqs: [
    {
      answerAr: "إجابة من النظام",
      answerEn: "CMS answer",
      id: "faq-one",
      questionAr: "سؤال من النظام",
      questionEn: "CMS question"
    }
  ],
  featureCategories: [featureCategory],
  features: [
    publicFeature({
      id: "feature-one",
      slugAr: "الميزة-الأولى",
      slugEn: "feature-one",
      titleAr: "الميزة الأولى",
      titleEn: "CMS feature one"
    }),
    publicFeature({
      id: "feature-two",
      slugAr: "الميزة-الثانية",
      slugEn: "feature-two",
      titleAr: "الميزة الثانية",
      titleEn: "CMS feature two"
    })
  ],
  media: [dashboardMedia, ...heroRuntimeMedia],
  onboarding: { categories: [], items: [], media: [] },
  pricing: {
    comparisonRows: [],
    media: [],
    modules: [],
    plans: [
      pricingPlan({
        currency: "USD",
        descriptionAr: "وصف الباقة",
        descriptionEn: "CMS plan description",
        details: {
          version: 1,
          features: [
            { ar: "ميزة الباقة الأولى", en: "CMS plan feature one" },
            { ar: "ميزة الباقة الثانية", en: "CMS plan feature two" }
          ],
          limits: []
        },
        isMostPopular: true,
        monthlyPrice: 29,
        nameAr: "الاحترافية",
        nameEn: "CMS Professional"
      })
    ]
  },
  requestTypes: []
};

const content: JsonObject = {
  benefits: [
    { description: "CMS benefit one body", title: "CMS benefit one" },
    { description: "CMS benefit two body", title: "CMS benefit two" }
  ],
  buttonLabel: "CMS download",
  cards_grid: [
    { description: "CMS card one body", mediaId: "dashboard-media", title: "CMS card one" },
    { description: "CMS card two body", title: "CMS card two" }
  ],
  description: "CMS section description",
  eyebrow: "CMS eyebrow",
  logos: [{ label: "CMS logo one", mediaId: "dashboard-media" }, { label: "CMS logo two" }],
  primaryCtaLabel: "CMS primary action",
  secondaryCtaLabel: "CMS secondary action",
  testimonials: [
    { body: "CMS testimonial one body", name: "CMS client one", title: "CMS testimonial one" },
    { body: "CMS testimonial two body", name: "CMS client two", title: "CMS testimonial two" }
  ],
  title: "CMS section title"
};

function pageFixture(widget: PublicPageWidget): PublicPage {
  return {
    id: "home",
    slugAr: "الرئيسية",
    slugEn: "home",
    titleAr: "الرئيسية",
    titleEn: "Home",
    widgets: [widget]
  };
}

function widgetFixture(
  widgetKey: string,
  preset: string,
  overrides: Partial<PublicPageWidget> = {}
): PublicPageWidget {
  return {
    config: {
      appStoreExternalLinkKey: "app_store",
      googlePlayExternalLinkKey: "google_play",
      mediaId: "dashboard-media",
      pdfUrl: "https://example.test/company-profile.pdf",
      primaryCtaLink: "https://example.test/primary",
      secondaryCtaLink: "https://example.test/secondary",
      presentation: {
        alignment: "start",
        background: "none",
        density: "comfortable",
        layout: "default",
        mediaPosition: "none",
        preset,
        widgetKey
      }
    },
    contentAr: { description: "وصف القسم", title: "عنوان القسم" },
    contentEn: content,
    id: `${widgetKey}-${preset}`,
    ordering: 0,
    widgetDefinition: {
      id: `definition-${widgetKey}`,
      key: widgetKey,
      nameAr: "قسم",
      nameEn: "Section"
    },
    ...overrides
  };
}

function renderWidget(
  widgetKey: string,
  preset: string,
  overrides: Partial<PublicPageWidget> = {},
  language: SupportedLanguage = "en",
  bootstrapOverrides: Partial<PublicBootstrap> = {}
) {
  const widget = widgetFixture(widgetKey, preset, overrides);
  return renderToStaticMarkup(
    <PublicPageRenderer
      bootstrap={{ ...bootstrap, ...bootstrapOverrides }}
      collections={collections}
      language={language}
      page={pageFixture(widget)}
    />
  );
}

function renderWidgetWithCollections(
  widgetKey: string,
  preset: string,
  collectionOverrides: Partial<PublicCollections>,
  overrides: Partial<PublicPageWidget> = {},
  language: SupportedLanguage = "en",
  bootstrapOverrides: Partial<PublicBootstrap> = {}
) {
  const widget = widgetFixture(widgetKey, preset, overrides);
  return renderToStaticMarkup(
    <PublicPageRenderer
      bootstrap={{ ...bootstrap, ...bootstrapOverrides }}
      collections={{ ...collections, ...collectionOverrides }}
      language={language}
      page={pageFixture(widget)}
    />
  );
}

it.each(["featuresWheelV2", "showcaseSlider", "capabilityColumns", "useCasesSlider"] as const)(
  "resolves bilingual category cards with a valid published member image, localized route and local media override in %s",
  (preset) => {
    const grid = preset === "featuresWheelV2" || preset === "showcaseSlider";
    const parent: PublicPage = {
      id: "index",
      purpose: "FEATURES_INDEX",
      slugAr: "features",
      slugEn: "products",
      titleAr: "المميزات",
      titleEn: "Features"
    };
    const category = {
      ...featureCategory,
      slugAr: "tasks-ar",
      slugEn: "tasks-en",
      descriptionAr: "وصف التصنيف",
      descriptionEn: "Category copy"
    };
    const features = collections.features.map((entry, index) => ({
      ...entry,
      page: { ...entry.page, parent },
      imageMediaId: index ? dashboardMedia.id : "removed-image"
    }));
    for (const language of ["ar", "en"] as const) {
      const render = (image?: string, useArtwork = false, empty = false, showCardButton = true) => {
        const rows = [
          {
            id: "primary",
            featureCategoryId: category.id,
            ...(image ? { [grid ? "imageMediaId" : "mediaId"]: image } : {})
          },
          { id: "missing-category", featureCategoryId: "missing" }
        ];
        const content = { [grid ? "cards_grid" : "featureHighlights"]: rows };
        return renderWidgetWithCollections(
          grid ? "cards_grid" : "feature_listing",
          preset,
          {
            featureCategories: [
              useArtwork
                ? {
                    ...category,
                    imageMediaId: "hero-browser",
                    iconKey: "sparkles",
                    iconMediaId: empty ? dashboardMedia.id : null
                  }
                : category
            ],
            features: empty ? [] : features,
            ...(empty ? { featureIndexPage: parent } : {})
          },
          {
            contentAr: content,
            contentEn: content,
            ...(showCardButton
              ? {}
              : {
                  config: { presentation: { preset, widgetKey: "feature_listing" }, showCardButton }
                })
          },
          language
        );
      };
      const markup = render();
      expect(markup).toContain(language === "ar" ? category.nameAr : category.nameEn);
      expect(markup).toContain(language === "ar" ? category.descriptionAr : category.descriptionEn);
      expect(markup).toContain(
        language === "ar" ? "/features?category=tasks-ar" : "/en/products?category=tasks-en"
      );
      expect(markup).toContain(dashboardMedia.url);
      expect(markup).not.toContain("missing-category");
      expect(render("hero-browser")).toContain("hero-browser.png");
      const gallery = render(undefined, true);
      expect(gallery).toContain("hero-browser.png");
      expect(gallery).toContain("feature-category-icon");
      expect(gallery).toContain("lucide-sparkles");
      expect(render(dashboardMedia.id, true)).not.toContain("hero-browser.png");
      const empty = render(undefined, true, true);
      expect(empty).toContain(dashboardMedia.url);
      expect(empty).toContain("hero-browser.png");
      expect(empty).toContain(
        language === "ar" ? "/features?category=tasks-ar" : "/en/products?category=tasks-en"
      );
      expect(empty).toContain("feature-category-card-link");
      if (preset === "useCasesSlider") {
        const hidden = render(undefined, true, true, false);
        expect(hidden).toContain("feature-category-icon");
        expect(hidden).not.toContain("feature-category-card-link");
        expect(hidden).not.toContain("?category=");
      }
    }
  }
);

it.each(["featuresWheelV2", "showcaseSlider"] as const)(
  "resolves linked feature data in %s and skips unavailable feature references",
  (preset) => {
    const feature = {
      ...collections.features[0]!,
      nameAr: "اسم بطاقة المميزة",
      nameEn: "Central feature card name",
      summaryAr: "وصف بطاقة المميزة",
      summaryEn: "Central feature card summary",
      imageMediaId: dashboardMedia.id
    };
    const cards_grid = [
      { id: "linked-feature", featurePageId: feature.pageId },
      { id: "missing-feature", featurePageId: "unavailable-feature" }
    ];
    for (const language of ["ar", "en"] as const) {
      const markup = renderWidgetWithCollections(
        "cards_grid",
        preset,
        { features: [feature] },
        {
          contentAr: { title: "المميزات", cards_grid },
          contentEn: { title: "Features", cards_grid }
        },
        language
      );
      expect(markup).toContain(language === "ar" ? feature.nameAr : feature.nameEn);
      expect(markup).toContain(language === "ar" ? feature.summaryAr : feature.summaryEn);
      expect(markup).toContain(dashboardMedia.url);
      expect(markup).not.toContain("missing-feature");
    }
  }
);

it.each(["featuresWheelV2", "showcaseSlider", "capabilityColumns"] as const)(
  "keeps the original bilingual markup for a saved %s feature presentation",
  (preset) => {
    const capabilities = preset === "capabilityColumns";
    const widgetKey = capabilities ? "feature_listing" : "cards_grid";
    const collectionKey = capabilities ? "featureHighlights" : "cards_grid";
    const id = "existing-feature-card";
    const presentationId = "22222222-2222-4222-8222-222222222222";
    const original = (title: string, description: string, label: string): JsonObject =>
      capabilities
        ? {
            id,
            title,
            heading: title,
            description,
            tone: "purple",
            mediaId: dashboardMedia.id,
            actionLabel: label,
            actionLink: "/features"
          }
        : {
            id,
            title,
            description,
            imageMediaId: dashboardMedia.id,
            iconMediaId: dashboardMedia.id,
            ctaLabel: label,
            link: "/features",
            openInNewTab: true
          };
    const contentAr = original("بطاقة حالية", "الوصف الأصلي", "اعرف المزيد");
    const contentEn = original("Existing card", "Original description", "See features");
    const feature = {
      ...collections.features[0]!,
      cardPresentations: [{ id: presentationId, preset, contentAr, contentEn }]
    };
    const reference = {
      id,
      featurePageId: feature.pageId,
      featurePresentationId: presentationId,
      ...(capabilities ? { tone: "purple" } : {})
    };
    for (const language of ["ar", "en"] as const) {
      const render = (ar: JsonObject, en: JsonObject) =>
        renderWidgetWithCollections(
          widgetKey,
          preset,
          { features: [feature] },
          { contentAr: { [collectionKey]: [ar] }, contentEn: { [collectionKey]: [en] } },
          language
        );
      const before = render(contentAr, contentEn);
      expect(before).toContain(language === "ar" ? "الوصف الأصلي" : "Original description");
      expect(render(reference, reference)).toBe(before);
    }
  }
);

type TrackedLinkContract = {
  eventName: string;
  eventParams?: Record<string, string | number | boolean | undefined>;
  href: string;
};

function trackedLinksFrom(node: ReactNode): TrackedLinkContract[] {
  if (Array.isArray(node)) return node.flatMap(trackedLinksFrom);
  if (!isValidElement(node)) return [];

  const props = node.props as { children?: ReactNode };
  if (node.type === TrackedLink) {
    const trackedProps = node.props as TrackedLinkContract;
    return [trackedProps];
  }
  if (typeof node.type === "function") {
    const component = node.type as (componentProps: typeof props) => ReactNode;
    return trackedLinksFrom(component(props));
  }
  return trackedLinksFrom(props.children);
}

function trackedLinksFor(
  widgetKey: string,
  preset: string,
  overrides: Partial<PublicPageWidget> = {},
  language: SupportedLanguage = "en",
  bootstrapOverrides: Partial<PublicBootstrap> = {}
) {
  const widget = widgetFixture(widgetKey, preset, overrides);
  return trackedLinksFrom(
    PublicPageRenderer({
      bootstrap: { ...bootstrap, ...bootstrapOverrides },
      collections,
      language,
      page: pageFixture(widget)
    })
  );
}

function mediaQueryBlock(css: string, query: string) {
  const start = css.indexOf(query);
  if (start < 0) return "";
  const openingBrace = css.indexOf("{", start);
  let depth = 0;

  for (let index = openingBrace; index < css.length; index += 1) {
    if (css[index] === "{") depth += 1;
    if (css[index] === "}") depth -= 1;
    if (depth === 0) return css.slice(start, index + 1);
  }

  return "";
}

const focusedMappings = [
  ["hero", "homeHeroV2", "home-hero"],
  ["cards_grid", "showcaseSlider", "home-showcase-rail"],
  ["cards_grid", "featuresWheelV2", "home-features-wheel-v2"],
  ["benefits", "mediaSplit", "home-media-split"],
  ["benefits", "editorialFeature", "home-editorial-feature"],
  ["feature_listing", "capabilityColumns", "home-capability-columns"],
  ["feature_listing", "useCasesSlider", "home-use-cases-rail"],
  ["pricing_teaser", "default", "home-pricing"],
  ["cards_grid", "solutionTabs", "home-solution-tabs"],
  ["app_store_links", "mobileShowcase", "home-mobile-showcase"],
  ["logo_grid", "integrationsOrbit", "home-integrations"],
  ["logo_grid", "default", "home-logo-rail"],
  ["cards_grid", "testimonialCarousel", "home-testimonials"],
  ["blog_listing", "default", "home-blog"],
  ["company_profile_download", "default", "home-company-profile"],
  ["faq_accordion", "default", "home-faq"],
  ["app_store_links", "storeDownload", "home-store-download"],
  ["cta_banner", "default", "home-cta"]
] as const;

describe("Home focused widget renderers", () => {
  it.each([
    ["Page", { ctaPageId: "page-features" }, "/en/features"],
    ["safe path", { link: "/contact-us" }, "/en/contact-us"],
    ["same-page anchor", { link: "#plans" }, "#plans"],
    ["External Link", { externalLinkKey: "google_play" }, "https://example.test/google-play"]
  ])("resolves a managed %s destination on repeated cards", (_kind, destination, href) => {
    const markup = renderWidget(
      "cards_grid",
      "solutionTabs",
      {
        contentAr: {},
        contentEn: {
          solutions: [
            {
              ctaLabel: "Open card",
              id: "managed-card",
              title: "Managed card",
              ...destination
            }
          ],
          title: "Managed cards"
        }
      },
      "en",
      {
        routeCatalogue: [
          { id: "page-features", parentId: null, slugAr: "features", slugEn: "features" }
        ]
      }
    );

    expect(markup).toContain(`href="${href}"`);
    expect(markup).not.toContain('href="#"');
  });

  it.each(["en", "ar"] as const)(
    "prefers available benefit images over the icon fallback in %s",
    (language) => {
      const render = (iconMediaId: string) => {
        const content = {
          title: "Benefits",
          benefits: [{ id: "item", title: "Calendar", iconKey: "calendar", iconMediaId }]
        };
        const html = renderWidget(
          "benefits",
          "mediaSplit",
          { contentAr: content, contentEn: content },
          language
        );
        return html.split('class="home-benefit-list__check"')[1]?.split("</li>")[0];
      };
      expect(render("dashboard-media")).toContain("dashboard.png");
      expect(render("missing-media")).toContain("lucide-calendar");
      expect(render("missing-media")).not.toContain("checklist-mark");
    }
  );

  it("resolves managed benefit and showcase-card destinations", () => {
    const routeCatalogue = [
      { id: "page-features", parentId: null, slugAr: "features", slugEn: "features" }
    ];
    const benefit = renderWidget(
      "benefits",
      "mediaSplit",
      {
        contentAr: {},
        contentEn: {
          benefits: [
            {
              ctaLabel: "Benefit details",
              ctaPageId: "page-features",
              id: "benefit",
              title: "Benefit"
            }
          ],
          title: "Benefits"
        }
      },
      "en",
      { routeCatalogue }
    );
    const showcase = renderWidget(
      "cards_grid",
      "showcaseSlider",
      {
        contentAr: {},
        contentEn: {
          cards_grid: [
            {
              ctaLabel: "Feature details",
              ctaPageId: "page-features",
              id: "feature",
              title: "Feature"
            }
          ],
          title: "Features"
        }
      },
      "en",
      { routeCatalogue }
    );

    expect(benefit).toContain('href="/en/features"');
    expect(benefit).toMatch(/<h3><a [^>]*href="\/en\/features"[^>]*><span>Benefit<\/span>/);
    expect(benefit).not.toContain("Benefit details");
    expect(showcase).toContain('href="/en/features"');
    expect(showcase.match(/href="\/en\/features"/g)).toHaveLength(1);
    expect(showcase).not.toContain("<noscript>");
  });

  it("omits incomplete and unavailable repeated actions without placeholder hrefs", () => {
    const markup = renderWidget(
      "cards_grid",
      "solutionTabs",
      {
        contentAr: {},
        contentEn: {
          solutions: [
            { ctaPageId: "missing", id: "missing-label", title: "No label" },
            { ctaLabel: "No destination", id: "missing-destination", title: "No destination" },
            {
              ctaLabel: "Hidden external",
              externalLinkKey: "app_store",
              id: "hidden-external",
              title: "Hidden"
            },
            {
              ctaLabel: "Unsafe legacy",
              id: "unsafe",
              link: "javascript:alert(1)",
              title: "Unsafe"
            }
          ],
          title: "Fail closed"
        }
      },
      "en"
    );

    expect(markup).not.toContain("Hidden external</a>");
    expect(markup).not.toContain("Unsafe legacy</a>");
    expect(markup).not.toContain('href="#"');
    expect(markup).not.toContain("javascript:");
  });
  it.each(focusedMappings)(
    "renders %s/%s through its focused semantic family",
    (widgetKey, preset, familyClass) => {
      const markup = renderWidget(widgetKey, preset);

      expect(markup).toContain(`data-widget-key="${widgetKey}"`);
      expect(markup).toContain(`data-widget-preset="${preset}"`);
      expect(markup).toContain(familyClass);
      expect(markup).toContain("CMS section title");
      expect(markup).not.toContain("undefined");
    }
  );

  it("renders a bilingual CMS-managed orbital integration map with brand and item media", () => {
    const brandMedia = heroMedia("brand-logo", "taskedin-logo.png", 360, 120);
    const calendarMedia = heroMedia("calendar-logo", "calendar-logo.png", 96, 96);
    const sharedIntegrations = [
      { iconKey: "calendar", id: "calendars", mediaId: "calendar-logo" },
      { iconKey: "cloud", id: "storage", mediaId: "" },
      { iconKey: "messaging", id: "messaging", mediaId: "" },
      { iconKey: "database", id: "crm", mediaId: "" },
      { iconKey: "analytics", id: "analytics", mediaId: "" },
      { iconKey: "automation", id: "automation", mediaId: "" }
    ];
    const markup = renderWidget(
      "logo_grid",
      "integrationsOrbit",
      {
        contentAr: {
          hubLabel: "مركز Taskedin",
          integrations: sharedIntegrations.map((item, index) => ({
            ...item,
            title: `تكامل ${index + 1}`
          })),
          mapLabel: "خريطة تكاملات Taskedin",
          primaryCtaLabel: "ابدأ التجربة المجانية",
          title: "تكاملات مترابطة"
        },
        contentEn: {
          hubLabel: "Taskedin hub",
          integrations: sharedIntegrations.map((item, index) => ({
            ...item,
            title: `Integration ${index + 1}`
          })),
          mapLabel: "Taskedin integration map",
          primaryCtaLabel: "Start Free Trial",
          statusLabel: "Illustrative categories",
          title: "Connected integrations"
        },
        config: {
          primaryCtaExternalLinkKey: "free_trial",
          presentation: {
            background: "gradientGlow",
            preset: "integrationsOrbit",
            widgetKey: "logo_grid"
          }
        }
      },
      "en",
      {
        branding: {
          brandNameAr: "تاسكدإن",
          brandNameEn: "Taskedin",
          faviconMediaId: faviconMedia.id,
          primaryLogoMediaId: "brand-logo"
        },
        externalLinks: [
          {
            id: "free-trial",
            key: "free_trial",
            labelEn: "Start Free Trial",
            url: "https://example.test/free-trial"
          }
        ],
        media: [brandMedia, calendarMedia, faviconMedia]
      }
    );

    expect(markup).toContain('data-interaction="magnetic-pointer"');
    expect(markup).not.toContain('data-stellar-background="gravity"');
    expect(markup).toContain('data-integration-count="6"');
    expect(markup.match(/class="home-integrations__node"/g)).toHaveLength(6);
    expect(markup).toContain(`data-media-id="${faviconMedia.id}"`);
    expect(markup).not.toContain('data-media-id="brand-logo"');
    expect(markup).toContain('data-media-id="calendar-logo"');
    expect(markup).toContain('>Tasked<span class="cms-managed-text__highlight">in</span>');
    expect(markup).not.toContain("home-integrations__hub-name-part--in");
    expect(markup).toContain("Taskedin integration map");
    expect(markup).not.toContain("Illustrative categories");
    expect(markup).not.toContain("home-integrations__status");
    expect(markup).toContain('href="https://example.test/free-trial"');
    expect(markup).toContain("Start Free Trial");
    expect(markup).not.toContain("undefined");
  });

  it("keeps hero/default on the legacy renderer", () => {
    const markup = renderWidget("hero", "default");

    expect(markup).toContain('<section class="section hero ">');
    expect(markup).not.toContain('data-widget-key="hero"');
  });

  it("assigns feature list-item semantics to only the active layout container", () => {
    const carousel = renderWidget("feature_listing", "useCasesSlider");
    const capabilities = renderWidget("feature_listing", "capabilityColumns");

    expect(carousel).not.toMatch(/<article class="home-feature-card"[^>]*role="listitem"/);
    expect(capabilities).toMatch(/<article class="home-feature-card"[^>]*role="listitem"/);
  });

  it("gives the capability CTA a localized sliding-arrow treatment", () => {
    const capabilities = renderWidget("feature_listing", "capabilityColumns", {
      contentEn: { ...content, primaryCtaLabel: "Get Started →" }
    });

    expect(capabilities).toContain(
      'class="home-widget__actions home-widget__actions--slide-arrow"'
    );
    expect(capabilities).toContain('class="cms-link__label"');
    expect(capabilities).toContain('class="cms-link__arrow-orbit"');
    expect(capabilities.match(/cms-link__arrow"/g)).toHaveLength(2);
    expect(capabilities).toContain('<span class="cms-link__label">Get Started</span>');
    expect(capabilities).not.toContain("Get Started →</span>");
  });

  it("renders CMS-managed feature highlight media and allowlisted card tones", () => {
    const contentEn: JsonObject = {
      ...content,
      featureHighlights: [
        {
          actionLabel: "Learn more",
          actionLink: "/features",
          boardTitle: "Managed preview",
          description: "Capability description",
          heading: "Capability heading",
          id: "managed-capability",
          mediaId: "dashboard-media",
          title: "Capability label",
          tone: "purple"
        },
        {
          description: "Fallback tone description",
          heading: "Fallback tone heading",
          id: "fallback-capability",
          title: "Fallback tone label",
          tone: "untrusted-theme"
        },
        {
          id: "custom-color",
          title: "Custom color",
          tone: "#ABC123"
        }
      ]
    };
    const capabilities = renderWidget("feature_listing", "capabilityColumns", { contentEn });
    const useCases = renderWidget("feature_listing", "useCasesSlider", { contentEn });
    expect(capabilities).toContain("--feature-card-accent:#ABC123");
    expect(useCases).not.toContain("--feature-card-accent:#ABC123");

    for (const markup of [capabilities, useCases]) {
      expect(markup).toContain('data-tone="purple"');
      expect(markup).toContain('data-tone="teal"');
      expect(markup).toContain('src="https://cdn.example.test/dashboard.png"');
      expect(markup).toContain('class="home-feature-card__media"');
    }
    expect(capabilities).not.toContain("Managed preview</div>");
    expect(capabilities).toContain(
      'class="home-feature-card__action home-feature-card__copy-reveal"'
    );
    expect(capabilities).toContain(
      'class="cms-formatted-text home-feature-card__description home-feature-card__copy-reveal"'
    );
    expect(capabilities).toContain("Learn more");
    expect(capabilities).toContain('href="/en/features"');
    expect(useCases).not.toContain("Managed preview</div>");
    expect(useCases).toMatch(
      /class="home-feature-card__label"><span aria-hidden="true" class="home-feature-card__number">01<\/span><span>Capability label<\/span><\/p><div class="home-feature-card__copy"><h3>Capability heading<\/h3>/
    );
  });

  it("keeps the backdrop caption and navigation when optional controls are off", () => {
    const markup = renderWidget("feature_listing", "useCasesSlider", {
      config: {
        presentation: { preset: "useCasesSlider", widgetKey: "feature_listing" },
        showCardDescription: false,
        showCardButton: false,
        showCardNumber: false,
        showCounter: false
      },
      contentEn: {
        nextLabel: "Another example",
        featureHighlights: [
          {
            title: "Business area",
            heading: "Use case",
            description: "Detailed example",
            actionLabel: "Read example",
            actionLink: "/features"
          },
          { title: "Another area" }
        ]
      }
    });
    expect(markup).toContain("Business area");
    expect(markup).toContain("Use case");
    expect(markup).toContain("Another example");
    expect(markup).not.toContain("Detailed example");
    expect(markup).not.toContain("Read example");
    expect(markup).not.toContain("home-feature-card__number");
    expect(markup).not.toContain("home-carousel__counter");
  });

  it("renders every authored feature highlight instead of truncating the CMS collection", () => {
    const authored = Array.from({ length: 7 }, (_, index) => ({
      description: `Authored description ${index + 1}`,
      heading: `Authored heading ${index + 1}`,
      id: `authored-${index + 1}`,
      title: `Authored card ${index + 1}`
    }));
    const markup = renderWidget("feature_listing", "useCasesSlider", {
      contentEn: { ...content, featureHighlights: authored }
    });

    for (const item of authored) expect(markup).toContain(item.title);
    expect(markup.match(/class="home-feature-card"/g)).toHaveLength(7);
  });

  it("composes the complete CMS Hero copy inside one semantic heading", () => {
    const english = renderWidget("hero", "homeHeroV2", {
      contentAr: {
        description: "وصف البطل",
        eyebrow: "جديد",
        title: "نظّم عمل فريقك [بلوحات واضحة. / ومتابعة يومية.]"
      },
      contentEn: {
        description: "CMS hero description",
        eyebrow: "CMS hero eyebrow",
        title: "Organize your team's work with [clear dashboards. / daily tracking.]"
      }
    });
    const arabic = renderWidget(
      "hero",
      "homeHeroV2",
      {
        contentAr: {
          description: "وصف البطل",
          eyebrow: "جديد",
          title: "نظّم عمل فريقك [بلوحات واضحة. / ومتابعة يومية.]"
        },
        contentEn: {
          description: "English fallback description",
          eyebrow: "English fallback eyebrow",
          title: "English fallback title"
        }
      },
      "ar"
    );

    expect(english.match(/<h1/g)).toHaveLength(1);
    expect(english).toContain('data-hero-motion-state="disabled"');
    expect(english).toContain('aria-label="Pause Hero animation"');
    expect(english).toContain('data-hero-motion-action="pause"');
    expect(english).toContain('class="cms-managed-text"');
    expect(english).toContain("Organize your team&#x27;s work with ");
    expect(english).toContain("clear dashboards.");
    expect(english).not.toContain("daily tracking.");
    expect(english).not.toContain("[clear dashboards.");
    expect(english.indexOf("clear dashboards.")).toBeLessThan(
      english.indexOf("CMS hero description")
    );
    expect(arabic.match(/<h1/g)).toHaveLength(1);
    expect(arabic).toContain('aria-label="إيقاف حركة الواجهة مؤقتًا"');
    expect(arabic).toContain("نظّم عمل فريقك");
    expect(arabic).toContain("بلوحات واضحة.");
    expect(arabic).not.toContain("ومتابعة يومية.");
    expect(arabic).not.toContain("[بلوحات واضحة.");
  });

  it.each(["ar", "en"] as const)(
    "renders managed testimonial formatting in %s without raw HTML",
    (language) => {
      const text = language === "ar" ? "تعاون" : "Teamwork";
      const copy = {
        testimonials: [{ name: "Test", body: `**${text}**\n- item\n<script>invalid</script>` }]
      };
      const markup = renderWidget(
        "cards_grid",
        "testimonialCarousel",
        {
          contentAr: copy,
          contentEn: copy
        },
        language
      );
      expect(markup).toContain(`<strong>${text}</strong>`);
      expect(markup).toContain("<li>item</li>");
      expect(markup).not.toContain("<script>invalid</script>");
    }
  );

  it("renders fractional Arabic ratings and optional speaker details in the Quote Carousel", () => {
    const contentAr: JsonObject = {
      testimonials: [
        {
          name: "أمل الخطيب",
          role: "مديرة الفريق",
          quote: "نص التجربة",
          rating: "٤٫٥",
          mediaId: dashboardMedia.id
        },
        { name: "سلمى فريد", quote: "تجربة أخرى", mediaId: "missing-media", rating: "8" }
      ]
    };
    const visible = renderWidget("cards_grid", "testimonialCarousel", { contentAr }, "ar");
    expect(visible).toContain('data-autoplay="true"');
    expect(visible).toContain('data-autoplay-compact="true"');
    expect(visible).toContain('data-show-autoplay-control="false"');
    expect(visible).not.toContain('class="home-carousel__autoplay"');
    expect(visible).toContain('data-carousel-variant="snap"');
    expect(visible).toContain('aria-label="٤٫٥ من 5 نجوم"');
    expect(visible).toContain("inline-size:90%");
    expect(visible).not.toContain("8 من 5 نجوم");
    expect(visible).toContain("مديرة الفريق");
    expect(visible).toContain('src="https://cdn.example.test/dashboard.png"');
    expect(visible).toContain("سف");
    const compact = renderWidget(
      "cards_grid",
      "testimonialCarousel",
      {
        contentAr,
        config: {
          presentation: { preset: "testimonialCarousel", widgetKey: "cards_grid" },
          showAvatar: false,
          showRating: false,
          showRole: false
        }
      },
      "ar"
    );
    expect(compact).toContain("نص التجربة");
    expect(compact).toContain("أمل الخطيب");
    expect(compact).not.toContain("مديرة الفريق");
    expect(compact).not.toContain("home-testimonial-card__rating");
    expect(compact).not.toContain("home-testimonial-card__avatar");
    expect(compact).not.toContain("dashboard.png");
    const hidden = renderWidget(
      "cards_grid",
      "testimonialCarousel",
      {
        contentAr: {
          testimonials: [{ title: "عنوان", quote: "اقتباس", name: "اسم", role: "مدير" }]
        },
        config: {
          presentation: { preset: "testimonialCarousel", widgetKey: "cards_grid" },
          autoplay: false,
          showQuoteTitle: false,
          showQuoteDescription: false,
          showName: false
        }
      },
      "ar"
    );
    expect(hidden).toContain('data-autoplay="false"');
    expect(hidden).not.toContain("<blockquote");
    expect(hidden).not.toContain("اسم");
    expect(hidden).toContain("مدير");
  });

  it("renders every supplied static card, testimonial, feature, FAQ answer, and pricing feature", () => {
    const cases = [
      renderWidget("cards_grid", "showcaseSlider"),
      renderWidget("cards_grid", "testimonialCarousel"),
      renderWidget("feature_listing", "capabilityColumns"),
      renderWidget("faq_accordion", "default"),
      renderWidget("pricing_teaser", "default")
    ].join("\n");

    for (const expected of [
      "CMS card one",
      "CMS card two",
      "CMS testimonial one",
      "CMS testimonial two",
      "CMS feature one",
      "CMS feature two",
      "CMS question",
      "CMS answer",
      "CMS plan feature one",
      "CMS plan feature two"
    ]) {
      expect(cases).toContain(expected);
    }
    expect(cases).not.toContain("display:none");
    expect(cases).not.toContain('aria-hidden="true" class="home-widget__panel');
  });

  it("renders Features Wheel V2 as the sole Home feature explorer", () => {
    const sharedCards = Array.from({ length: 8 }, (_, index) => ({
      ctaLabel: "Read more",
      description: `Capability ${index + 1} description.`,
      id: `capability-${index + 1}`,
      imageMediaId: "dashboard-media",
      link: "/features",
      title: `Capability ${index + 1}`
    }));
    const v2Markup = renderWidget("cards_grid", "featuresWheelV2", {
      config: {
        initialCardIndex: 1,
        showTerminalCard: true,
        presentation: { preset: "featuresWheelV2", widgetKey: "cards_grid" }
      },
      contentEn: {
        carouselLabel: "Choose a V2 capability",
        eyebrow: "OUR FEATURES V2",
        immersivePresentationLabel: "Features V2 explorer",
        title: "Explore Taskedin in a bounded V2 section",
        cards_grid: sharedCards,
        terminalCard: {
          ctaLabel: "See all features",
          link: "/features",
          title: "Explore the complete Taskedin feature set",
          wheelLabel: "See all features"
        }
      }
    });
    const hiddenTerminalMarkup = renderWidget("cards_grid", "featuresWheelV2", {
      config: {
        showCardIndex: false,
        showTerminalCard: false,
        presentation: { preset: "featuresWheelV2", widgetKey: "cards_grid" }
      },
      contentEn: {
        title: "Feature explorer",
        cards_grid: sharedCards,
        terminalCard: {
          ctaLabel: "See all features",
          link: "/features",
          title: "Hidden terminal card",
          wheelLabel: "See all features"
        }
      }
    });
    const arabicV2Markup = renderWidget(
      "cards_grid",
      "featuresWheelV2",
      {
        config: {
          initialCardIndex: 0,
          presentation: { preset: "featuresWheelV2", widgetKey: "cards_grid" }
        },
        contentAr: {
          carouselLabel: "اختر ميزة",
          eyebrow: "مميزاتنا",
          title: "استكشف مميزات تاسكدإن",
          cards_grid: [
            { description: "إدارة العمل بوضوح.", id: "tasks-ar", title: "إدارة المهام" },
            { description: "متابعة التقدم مباشرة.", id: "reports-ar", title: "التقارير" }
          ]
        }
      },
      "ar"
    );
    const previewV2Markup = renderToStaticMarkup(
      <PublicPageRenderer
        bootstrap={bootstrap}
        collections={collections}
        language="en"
        page={pageFixture(
          widgetFixture("cards_grid", "featuresWheelV2", {
            config: {
              presentation: { preset: "featuresWheelV2", widgetKey: "cards_grid" }
            },
            contentEn: { title: "Preview V2", cards_grid: sharedCards }
          })
        )}
        preview={{ kind: "composition", selectedWidgetId: "cards_grid-featuresWheelV2" }}
      />
    );
    const retiredV3Markup = renderWidget("cards_grid", "featuresWheelV3", {
      contentEn: { title: "Retired V3", cards_grid: sharedCards },
      config: { presentation: { preset: "featuresWheelV3", widgetKey: "cards_grid" } }
    });

    expect(v2Markup).toContain('class="home-widget home-features-wheel-v2"');
    expect(v2Markup).toContain('class="features-wheel-card__index"');
    expect(hiddenTerminalMarkup).not.toContain('class="features-wheel-card__index"');
    expect(v2Markup).toContain('class="home-features-wheel-v2__contained"');
    expect(v2Markup).toContain('data-feature-wheel-variant="immersive"');
    expect(v2Markup).toContain('data-feature-wheel-version="v2"');
    expect(v2Markup).toContain('data-feature-wheel-sound="off"');
    expect(v2Markup).toContain('data-feature-wheel-wheel-input="single-step"');
    expect(v2Markup).toContain('data-feature-wheel-scroll-scope="section"');
    expect(v2Markup).toContain('data-feature-wheel-edge-hold="first-and-last"');
    expect(v2Markup).toContain("--features-wheel-scroll-steps:10");
    expect(v2Markup).toContain('data-background="none"');
    expect(v2Markup).not.toContain('class="background-decoration"');
    expect(v2Markup).toContain("--features-wheel-header-offset:0px");
    expect(v2Markup).toContain("--features-wheel-selector-duration:0ms");
    expect(v2Markup).toContain("--features-wheel-v2-copy-delay:0ms");
    expect(v2Markup).toContain("--features-wheel-v2-media-delay:0ms");
    expect(v2Markup).toContain('class="features-wheel-card__magnetic-action"');
    expect(v2Markup).toContain('data-feature-terminal-card="true"');
    expect(v2Markup).toContain('data-feature-wheel-item="terminal"');
    expect(v2Markup).toContain('data-feature-wheel-compact-stack="true"');
    expect(v2Markup.match(/data-feature-wheel-stack-index=/g)).toHaveLength(9);
    for (let index = 1; index < 8; index += 1) {
      expect(v2Markup.indexOf(`Capability ${index}`)).toBeLessThan(
        v2Markup.indexOf(`Capability ${index + 1}`)
      );
    }
    expect(v2Markup.indexOf("Capability 8")).toBeLessThan(
      v2Markup.indexOf("Explore the complete Taskedin feature set")
    );
    expect(v2Markup).toContain("Explore the complete Taskedin feature set");
    expect(v2Markup.match(/data-feature-wheel-item="feature"/g)).toHaveLength(8);
    expect(v2Markup).toContain("Explore Taskedin in a bounded V2 section");
    expect(v2Markup).toContain("OUR FEATURES V2");
    expect(v2Markup).toContain("Capability 8 description.");
    expect(v2Markup).toContain('href="/en/features"');
    expect(v2Markup).toContain("<noscript>");
    expect(hiddenTerminalMarkup).not.toContain("Hidden terminal card");
    expect(hiddenTerminalMarkup).not.toContain('data-feature-wheel-item="terminal"');
    expect(hiddenTerminalMarkup.match(/data-feature-wheel-item="feature"/g)).toHaveLength(8);
    expect(arabicV2Markup).toContain(
      'class="features-wheel-layout features-wheel-layout--immersive"'
    );
    expect(arabicV2Markup).toContain('dir="rtl"');
    expect(arabicV2Markup).toContain("--wheel-x:28px");
    expect(previewV2Markup).toContain('data-feature-wheel-editor-preview="true"');
    expect(previewV2Markup).toContain('data-feature-wheel-edge-hold="none"');
    expect(previewV2Markup).toContain('data-feature-wheel-sound="off"');
    expect(retiredV3Markup).not.toContain("home-features-wheel-v2");
    expect(retiredV3Markup).not.toContain("data-feature-wheel-version");
  });

  it("keeps showcase autoplay continuous without a visible pause control", () => {
    const showcase = renderWidget("cards_grid", "showcaseSlider", {
      config: {
        autoplay: true,
        autoplayIntervalMs: 4200,
        carouselLabel: "Legacy config label",
        loop: true,
        presentation: { preset: "showcaseSlider", widgetKey: "cards_grid" }
      },
      contentEn: {
        autoplayStartLabel: "Resume showcase",
        autoplayStopLabel: "Pause showcase",
        carouselLabel: "Taskedin capability showcase",
        cards_grid: [{ id: "one", title: "Capability one" }],
        nextLabel: "Next capability",
        previousLabel: "Previous capability",
        slideLabel: "Capability",
        title: "Capabilities"
      }
    });

    expect(showcase).toContain('aria-label="Taskedin capability showcase"');
    expect(showcase).toContain('data-autoplay-interval="4200"');
    expect(showcase).toContain('data-show-autoplay-control="false"');
    expect(showcase).toContain('data-stop-autoplay-on-interaction="false"');
    expect(showcase).toContain('data-pointer-glow="true"');
    expect(showcase).not.toContain('class="home-carousel__autoplay"');
  });

  it("gives Use Cases a draggable, autoplaying, seamless loop without a pause control", () => {
    const useCases = renderWidget("feature_listing", "useCasesSlider", {
      config: {
        primaryCtaLink: "/features",
        presentation: { preset: "useCasesSlider", widgetKey: "feature_listing" }
      },
      contentEn: {
        ...content,
        primaryCtaLabel: "See all →",
        featureHighlights: [
          { id: "one", title: "Use case one" },
          { id: "two", title: "Use case two" }
        ]
      }
    });

    expect(useCases).toContain('data-autoplay="true"');
    expect(useCases).toContain('data-autoplay-compact="true"');
    expect(useCases).toContain('data-autoplay-interval="3000"');
    expect(useCases).toContain('data-draggable="true"');
    expect(useCases).toContain('data-loop="true"');
    expect(useCases).toContain('data-carousel-variant="motion"');
    expect(useCases).toContain('data-carousel-alignment="center"');
    expect(useCases).toContain('data-show-autoplay-control="false"');
    expect(useCases).toContain('data-stop-autoplay-on-interaction="false"');
    expect(useCases).toContain('data-pointer-glow="true"');
    expect(useCases).toContain('class="home-carousel__counter"');
    expect(useCases).toContain("02 / 02");
    expect(useCases).toContain("See all →");
    expect(useCases).not.toContain('class="home-carousel__page-label"');
    expect(useCases).not.toContain('class="home-carousel__autoplay"');
  });

  it("omits an empty showcase rail while retaining its CMS heading and action", () => {
    const showcase = renderWidget("cards_grid", "showcaseSlider", {
      config: {
        primaryCtaLink: "/features",
        presentation: { preset: "showcaseSlider", widgetKey: "cards_grid" }
      },
      contentEn: {
        cards_grid: [],
        primaryCtaLabel: "Explore features",
        title: "Taskedin capabilities"
      }
    });

    expect(showcase).toContain("Taskedin capabilities");
    expect(showcase).toContain("Explore features");
    expect(showcase).not.toContain('data-carousel="');
    expect(showcase).not.toContain('class="home-card-rail"');
  });

  it("renders labelled keyboard-focusable logo rows moving in opposite directions", () => {
    const markup = renderWidget("logo_grid", "default");

    expect(markup.match(/class="home-logo-marquee"/g)).toHaveLength(2);
    expect(markup).toContain('data-marquee-direction="forward" role="region" tabindex="0"');
    expect(markup).toContain('data-marquee-direction="reverse" role="region" tabindex="0"');
    expect(markup.match(/aria-hidden="true" class="home-logo-marquee__group"/g)).toHaveLength(4);
  });

  it("renders fictional logo marks and accessible metric values from CMS content", () => {
    const markup = renderWidget("logo_grid", "default", {
      contentAr: {},
      contentEn: {
        logos: [
          { iconKey: "aperture", id: "veyra", label: "Veyra Labs", tone: "purple" },
          { iconKey: "waves", id: "noura", label: "NouraFlow", tone: "teal" }
        ],
        metrics: [
          { id: "tasks", label: "Sample tasks organized", suffix: "+", value: 12_000 },
          { id: "updates", label: "Sample activity updates", suffix: "+", value: 8_500 },
          { id: "reports", label: "Sample reports generated", suffix: "+", value: 3_200 }
        ],
        metricsLabel: "Taskedin product at a glance",
        title: "Trusted teams"
      }
    });

    expect(markup).toContain('data-logo-tone="purple"');
    expect(markup).toContain("home-logo-card__mark");
    expect(markup).toContain('aria-label="Taskedin product at a glance"');
    expect(markup).toContain('<span class="sr-only">12,000+</span>');
    expect(markup).not.toContain('aria-label="12,000+"');
    expect(markup).toContain("Sample tasks organized");
    expect(markup).toContain("Sample activity updates");
    expect(markup).toContain("Sample reports generated");
  });

  it("uses requested arrays as a whole, falls back when empty, and does not mutate CMS JSON", () => {
    const requestedContent: JsonObject = {
      benefits: [],
      title: "Requested title"
    };
    const fallbackContent: JsonObject = {
      benefits: [{ title: "Fallback benefit" }],
      title: "Fallback title"
    };
    const originalRequested = structuredClone(requestedContent);
    const originalFallback = structuredClone(fallbackContent);
    const markup = renderWidget("benefits", "mediaSplit", {
      contentAr: fallbackContent,
      contentEn: requestedContent
    });

    expect(markup).toContain("Requested title");
    expect(markup).toContain("Fallback benefit");
    expect(markup).not.toContain("Fallback title");
    expect(requestedContent).toEqual(originalRequested);
    expect(fallbackContent).toEqual(originalFallback);
  });

  it.each([
    ["mediaSplit", "analytics-visual"],
    ["editorialFeature", "leadership-visual"]
  ])("prioritizes CMS media over the legacy %s generated visual", (preset, legacyClass) => {
    const markup = renderWidget("benefits", preset, {
      config: {
        mediaId: "dashboard-media",
        presentation: { preset, widgetKey: "benefits" }
      },
      contentEn: {
        benefits: [{ description: "Clear operational benefit" }],
        title: "Decision section",
        visual: { alt: "Legacy generated preview", title: "Legacy preview" }
      }
    });

    expect(markup).toContain('src="https://cdn.example.test/dashboard.png"');
    expect(markup).not.toContain("/_next/image");
    expect(markup).toContain('class="home-decision-media"');
    expect(markup).not.toContain(legacyClass);
  });

  it.each(["ar", "en"] as const)("serves a responsive local split image in %s", (language) => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "/api/v1");
    onTestFinished(() => {
      vi.unstubAllEnvs();
    });
    const url = "/uploads/public-design/" + "a".repeat(64) + ".png";
    const markup = renderWidgetWithCollections(
      "benefits",
      "editorialFeature",
      { media: [{ ...dashboardMedia, url }] },
      {},
      language
    );
    expect(markup).toContain('type="image/webp"');
    expect(markup).toContain("/_next/image?url=" + encodeURIComponent(url));
    expect(markup).toContain('src="' + url + '"');
    expect(markup).toContain('loading="lazy"');
    expect(markup).toContain(language === "ar" ? "لوحة الفريق" : "Team dashboard");
  });

  it("shows each checklist icon while suppressing even previously saved benefits on Numbered Split", () => {
    const contentEn: JsonObject = {
      benefits: [
        { description: "See live progress", id: "live-progress", title: "Live dashboards" },
        {
          description: "Track decisions",
          id: "meeting-decisions",
          title: "Meeting clarity",
          iconKey: "rocket"
        }
      ],
      description: "One shared operational view.",
      title: "Visible results"
    };
    const visibility = renderWidget("benefits", "mediaSplit", {
      config: {
        presentation: {
          background: "soft",
          preset: "mediaSplit",
          widgetKey: "benefits"
        }
      },
      contentEn
    });
    const editorial = renderWidget("benefits", "editorialFeature", { contentEn });

    expect(visibility).not.toContain('data-layer="grid"');
    expect(visibility).toContain('data-stellar-background="gravity"');
    expect(visibility).not.toContain('data-interaction="magnetic-pointer"');
    expect(visibility).toContain('<ul class="home-benefit-list home-benefit-list--checklist">');
    expect(visibility.match(/class="home-benefit-list__check"/g)).toHaveLength(2);
    expect(visibility).toContain("One shared operational view.");
    expect(visibility).not.toContain('class="home-benefit-list__index"');
    expect(visibility).toContain("lucide-badge-check");
    expect(visibility.match(/checklist-mark/g)).toHaveLength(1);
    expect(visibility).toContain("lucide-rocket");
    expect(visibility).toContain('data-heading-underline="false"');
    expect(editorial).toContain("One shared operational view.");
    expect(editorial).toContain('data-heading-underline="true"');
    expect(editorial).not.toContain("home-benefit-list");
    expect(editorial).not.toContain("Meeting clarity");
    expect(editorial).toContain('data-antigravity-state="static"');
    expect(editorial).toContain('data-antigravity-pointer="idle"');
    expect(editorial).not.toContain('data-stellar-background="gravity"');
    expect(editorial).not.toContain('data-interaction="magnetic-pointer"');
  });

  it.each(["ar", "en"] as const)(
    "renders custom Logo Orbit and split settings in %s",
    (language) => {
      const hubText =
        language === "ar"
          ? "اسم <highlight>الشركة</highlight>"
          : "Team <highlight>suite</highlight>";
      const label = {
        hubText,
        title: "Brand",
        integrations: [{ id: "one", title: "Partner", iconKey: "award" }]
      };
      for (const [widgetKey, preset] of [
        ["benefits", "mediaSplit"],
        ["benefits", "editorialFeature"],
        ["logo_grid", "integrationsOrbit"]
      ] as const) {
        const underline = preset !== "editorialFeature";
        const markup = renderWidget(
          widgetKey,
          preset,
          {
            config: {
              presentation: { widgetKey, preset, swapSides: true, showHeadingUnderline: underline },
              ...(preset === "integrationsOrbit" && { hubMediaId: dashboardMedia.id })
            },
            contentAr: language === "ar" ? label : {},
            contentEn: language === "en" ? label : {}
          },
          language,
          { branding: { faviconMediaId: faviconMedia.id }, media: [dashboardMedia, faviconMedia] }
        );
        expect(markup).toContain('data-swap-sides="true"');
        expect(markup).toContain(`data-heading-underline="${underline}"`);
        if (preset !== "integrationsOrbit") continue;
        expect(markup).toContain(`data-media-id="${dashboardMedia.id}"`);
        expect(markup).not.toContain(`data-media-id="${faviconMedia.id}"`);
        expect(markup).toContain("lucide-award");
        expect(markup).toContain(language === "ar" ? 'title="اسم الشركة"' : 'title="Team suite"');
        expect(markup).toContain(language === "ar" ? ">الشركة</span>" : ">suite</span>");
      }
    }
  );

  it("keeps the Checklist fill independent of native, custom and removed artwork", () => {
    const paint = (sectionBackground: JsonObject) =>
      renderWidget("benefits", "mediaSplit", {
        config: { presentation: { widgetKey: "benefits", preset: "mediaSplit" }, sectionBackground }
      });
    const fill = { type: "solid", color: "#123456" };
    const native = paint({ fill });
    expect(native).toContain("#123456");
    expect(native).not.toContain('data-layer="grid"');
    expect(native).toContain('data-stellar-background="gravity"');
    const disabled = paint({ fill, decorations: [] });
    expect(disabled).toContain("#123456");
    expect(disabled).not.toContain('data-stellar-background="gravity"');
    const custom = paint({
      fill,
      decorations: [{ kind: "gravity", scale: 100, opacity: 30, color: "#ff00aa", animated: false }]
    });
    expect(custom).toContain("#123456");
    expect(custom).toContain('data-layer="gravity"');
    expect(custom).toContain("#ff00aa");
    expect(custom).not.toContain('data-stellar-background="gravity"');
  });

  it("renders the Leaders editorial scan path without an empty benefit container", () => {
    const markup = renderWidget("benefits", "editorialFeature", {
      config: {
        mediaId: "dashboard-media",
        presentation: { preset: "editorialFeature", widgetKey: "benefits" },
        primaryCtaLink: "/pricing",
        secondaryCtaLink: "/features"
      },
      contentEn: {
        benefits: [],
        description: "Connect strategy, work, and reporting in one operational view.",
        eyebrow: "FOR LEADERS",
        primaryCtaLabel: "Get Started Free",
        secondaryCtaLabel: "Explore Features",
        title: "Turn strategy into visible execution"
      }
    });

    expect(markup).toContain("FOR LEADERS");
    expect(markup).toContain("Connect strategy, work, and reporting");
    expect(markup).toContain('data-antigravity-state="static"');
    expect(markup).not.toContain('data-stellar-background="gravity"');
    expect(markup).toContain('href="/en/pricing"');
    expect(markup).toContain('href="/en/features"');
    expect(markup).not.toContain("home-benefit-list--numbered");
  });

  it("combines media once, keeps Hero device images decorative, and reserves a neutral empty stage", () => {
    const hero = renderWidget("hero", "homeHeroV2");
    const missingHero = renderWidget("hero", "homeHeroV2", {
      config: {
        mediaId: "missing-media",
        presentation: { preset: "homeHeroV2", widgetKey: "hero" }
      }
    });
    const optionalCards = renderWidget("cards_grid", "showcaseSlider", {
      contentEn: {
        cards_grid: [{ mediaId: "missing-media", title: "Optional missing card media" }],
        title: "Cards"
      }
    });

    expect(hero).toContain('data-media-id="dashboard-media"');
    expect(hero).toContain('class="home-hero__device-stage"');
    expect(hero).toContain('alt="" aria-hidden="true"');
    expect(missingHero).toContain('data-media-state="missing"');
    expect(missingHero).toContain('class="home-hero__device home-hero__device--fallback"');
    expect(optionalCards).not.toContain('data-media-state="missing"');
    expect(optionalCards).not.toContain('class="home-card__media"');
  });

  it("renders exact independent CMS Hero media and degrades safely without Mobile", () => {
    const heroConfig = {
      backgroundMediaId: "hero-background",
      desktopMediaId: "hero-browser",
      leftOrbMediaId: "hero-orb-left",
      mobileMediaId: "hero-mobile",
      presentation: { preset: "homeHeroV2", widgetKey: "hero" },
      rightOrbMediaId: "hero-orb-right"
    };
    const exact = renderWidget("hero", "homeHeroV2", {
      config: heroConfig,
      contentEn: {
        description: "CMS hero description",
        phrases: ["clear dashboards."],
        title: "CMS hero title",
        visual: { alt: "Taskedin responsive dashboard preview." }
      }
    });
    const missingMobile = renderWidget("hero", "homeHeroV2", {
      config: { ...heroConfig, mobileMediaId: "missing-mobile" },
      contentEn: {
        title: "CMS hero title",
        visual: { alt: "Taskedin responsive dashboard preview." }
      }
    });
    const mobileOnly = renderWidget("hero", "homeHeroV2", {
      config: { ...heroConfig, desktopMediaId: "missing-desktop" },
      contentEn: {
        title: "CMS hero title",
        visual: { alt: "Taskedin mobile dashboard preview." }
      }
    });

    expect(exact).toContain("hero-browser.png");
    expect(exact).toContain("hero-mobile.png");
    expect(exact).not.toContain("blur-orb-");
    expect(exact).toMatch(/data-layer="leftOrb"[\s\S]*data-layer="rightOrb"/);
    expect(exact).toContain('class="home-hero__device-stage"');
    expect(exact).toContain('class="home-hero__device-fade"');
    expect(exact).not.toContain("product-browser__workspace");
    expect(exact).not.toContain("product-mobile-card");
    expect(missingMobile).toContain("hero-browser.png");
    expect(missingMobile).not.toContain('data-media-state="missing"');
    expect(mobileOnly).toContain("hero-mobile.png");
    expect(mobileOnly).toContain(
      'class="home-hero__device home-hero__device--mobile home-hero__device--primary"'
    );
    expect(mobileOnly).not.toContain('data-media-state="missing"');
  });

  it("prioritizes the Hero devices without requesting retired background or orb images", () => {
    const hero = renderWidget("hero", "homeHeroV2", {
      config: {
        backgroundMediaId: "hero-background",
        desktopMediaId: "hero-browser",
        leftOrbMediaId: "hero-orb-left",
        mobileMediaId: "hero-mobile",
        presentation: { preset: "homeHeroV2", widgetKey: "hero" },
        rightOrbMediaId: "hero-orb-right"
      },
      contentEn: { title: "CMS hero title" }
    });
    const pictureFor = (mediaId: string) =>
      hero.match(
        new RegExp(`<picture[^>]*data-media-id="${mediaId}"[^>]*>[\\s\\S]*?</picture>`)
      )?.[0] ?? "";

    for (const mediaId of ["hero-browser", "hero-mobile"]) {
      expect(pictureFor(mediaId), mediaId).toContain('fetchPriority="high"');
      expect(pictureFor(mediaId), mediaId).toContain('loading="eager"');
    }
    expect(hero).not.toContain("hero-orb-");
    expect(hero).not.toContain("curly-grid-bg.svg");
    expect(hero).toContain("home-hero__grid-still");
    expect(hero.match(/loading="eager"/g)).toHaveLength(2);
    expect(hero).not.toContain('loading="lazy"');
  });

  it("ignores retired responsive backgrounds even in the leading Device Hero", () => {
    const hero = widgetFixture("hero", "homeHeroV2", {
      config: {
        backgroundMediaId: "hero-responsive",
        presentation: { preset: "homeHeroV2", widgetKey: "hero" }
      }
    });
    const background = heroMedia("hero-responsive", "original.png", 1440, 922);
    background.variants = [
      { height: 461, mimeType: "image/webp", url: "/uploads/grid.webp", width: 720 },
      { height: 461, mimeType: "image/avif", url: "/uploads/grid.avif", width: 720 }
    ];
    const render = (first: PublicPageWidget, media: PublicMedia[]) =>
      renderToStaticMarkup(
        <PublicPageRenderer
          bootstrap={{ ...bootstrap, media }}
          collections={collections}
          language="ar"
          page={{ ...pageFixture(hero), widgets: [first, hero] }}
        />
      );
    const first = widgetFixture("benefits", "mediaSplit");
    const hidden = { ...first, status: "ARCHIVED" as const };
    expect(render(hidden, [background])).not.toMatch(/grid\.avif|grid\.webp|original\.png/);
    expect(render(first, [background])).not.toMatch(/<link [^>]*grid\.avif/);
    expect(render(hidden, [])).not.toContain('rel="preload"');
  });

  it("omits unsafe and locale-hidden destinations without placeholder hrefs", () => {
    const hero = renderWidget("hero", "homeHeroV2", {
      config: {
        primaryCtaLink: "javascript:alert(1)",
        secondaryCtaLink: "https://example.test/safe",
        presentation: { preset: "homeHeroV2", widgetKey: "hero" }
      }
    });
    const stores = renderWidget("app_store_links", "mobileShowcase");

    expect(hero).not.toContain("javascript:");
    expect(hero).not.toContain('href="#"');
    expect(hero).toContain('href="https://example.test/safe"');
    expect(stores).toContain('href="https://example.test/google-play"');
    expect(stores).toContain('target="_blank"');
    expect(stores).not.toContain('href="https://example.test/app-store"');
  });

  it("omits link-only widgets when every configured destination is unsafe", () => {
    const unsafeBootstrap: Partial<PublicBootstrap> = {
      externalLinks: [
        {
          id: "unsafe-store",
          key: "google_play",
          labelEn: "Unsafe store",
          url: "javascript:alert(1)"
        }
      ]
    };
    const stores = renderWidget(
      "app_store_links",
      "mobileShowcase",
      {
        config: {
          googlePlayExternalLinkKey: "google_play",
          presentation: { preset: "mobileShowcase", widgetKey: "app_store_links" }
        },
        contentAr: {},
        contentEn: {}
      },
      "en",
      unsafeBootstrap
    );
    const profile = renderWidget("company_profile_download", "default", {
      config: {
        pdfUrl: "javascript:alert(1)",
        presentation: { preset: "default", widgetKey: "company_profile_download" }
      },
      contentAr: {},
      contentEn: { buttonLabel: "Unsafe download" }
    });
    const hero = renderWidget("hero", "homeHeroV2", {
      config: {
        primaryCtaLink: "javascript:alert(1)",
        presentation: { preset: "homeHeroV2", widgetKey: "hero" }
      },
      contentAr: {},
      contentEn: { primaryCtaLabel: "Unsafe hero action" }
    });
    const cta = renderWidget("cta_banner", "default", {
      config: {
        primaryCtaLink: "javascript:alert(1)",
        presentation: { preset: "default", widgetKey: "cta_banner" }
      },
      contentAr: {},
      contentEn: { primaryCtaLabel: "Unsafe CTA action" }
    });

    expect(stores).toBe("");
    expect(profile).toBe("");
    expect(hero).toBe("");
    expect(cta).toBe("");
  });

  it("uses the block-selected company profile document and the configured favicon", () => {
    const markup = renderWidget(
      "company_profile_download",
      "default",
      {
        config: {
          brandMediaId: "dashboard-media",
          pdfMediaId: companyProfilePdf.id,
          presentation: { preset: "default", widgetKey: "company_profile_download" }
        },
        contentAr: {},
        contentEn: {
          buttonLabel: "Download PDF ↓",
          description: "Learn more about Taskedin.",
          title: "Download Company Profile"
        }
      },
      "en",
      {
        branding: { faviconMediaId: faviconMedia.id },
        media: [companyProfilePdf, faviconMedia]
      }
    );

    expect(markup).toContain('class="home-company-profile__brand-mark"');
    expect(markup).toContain('class="home-widget__actions home-company-profile__actions"');
    expect(markup).toContain('class="cms-link cms-link--primary"');
    expect(markup).toContain(`data-media-id="${faviconMedia.id}"`);
    expect(markup).toContain(`href="${companyProfilePdf.url}"`);
    expect(markup).toContain("Download PDF ↓");
    expect(markup).not.toContain(dashboardMedia.url);
  });

  it("renders Arabic requested copy and uses the other locale only for missing fields", () => {
    const markup = renderWidget(
      "benefits",
      "editorialFeature",
      {
        contentAr: { description: "", title: "العنوان المطلوب" },
        contentEn: { description: "English fallback description", title: "English fallback title" }
      },
      "ar"
    );

    expect(markup).toContain("العنوان المطلوب");
    expect(markup).toContain("English fallback description");
    expect(markup).not.toContain("English fallback title");
  });

  it("omits optional empty widgets without leaving a section gap", () => {
    const markup = renderWidget("logo_grid", "default", {
      contentAr: {},
      contentEn: {}
    });

    expect(markup).toBe("");
  });

  it("keeps explicit base heading and body colors readable on dark focused surfaces", () => {
    const css = readStylesheet(new URL("../../styles/home-widgets.css", import.meta.url));

    expect(css).toMatch(/\.home-capability-columns h2,[\s\S]*?color: var\(--color-surface\)/);
    expect(css).toMatch(/\.home-mobile-showcase h2,[\s\S]*?color: var\(--color-surface\)/);
    expect(css).toMatch(/\.home-cta h2,[\s\S]*?color: var\(--color-surface\)/);
    expect(css).toContain(
      '.home-pricing__card[data-highlighted="true"] [data-quote-summary] :is(p, li)'
    );
    expect(css).not.toMatch(/\.home-pricing__card\[data-highlighted="true"\] (?:li|p)\b/);
  });

  it("keeps capability description children on the readable dark-surface color", () => {
    const css = readStylesheet(new URL("../../styles/home-figma.css", import.meta.url));

    expect(css).toMatch(
      /\.home-capability-columns \.cms-section-heading__description > \*\s*\{[\s\S]*?color: inherit/
    );
  });

  it("renders the five-card capability hierarchy and full-bleed capability/CTA section surfaces", () => {
    const features = Array.from({ length: 5 }, (_, index) =>
      publicFeature({
        id: `capability-${index + 1}`,
        slugAr: `قدرة-${index + 1}`,
        slugEn: `capability-${index + 1}`,
        titleAr: `القدرة ${index + 1}`,
        titleEn: `Capability ${index + 1}`
      })
    );
    const capability = renderWidgetWithCollections("feature_listing", "capabilityColumns", {
      features
    });
    const cta = renderWidget("cta_banner", "default");
    const css = readStylesheet(new URL("../../styles/home-widgets.css", import.meta.url));
    const figmaCss = readStylesheet(new URL("../../styles/home-figma.css", import.meta.url));

    expect(capability).toContain(
      'class="section-shell home-section home-section--feature_listing--capabilityColumns"'
    );
    expect(capability.match(/data-capability-state="expanded"/g)).toHaveLength(1);
    expect(capability.match(/data-capability-state="condensed"/g)).toHaveLength(4);
    expect(capability).toContain('class="home-feature-card__expanded-panel"');
    expect(capability.match(/<h3 class="home-feature-card__title"/g)).toHaveLength(5);
    expect(capability).not.toContain("home-feature-card__condensed-title");
    expect(capability).toContain('class="home-feature-card__copy"');
    expect(capability.match(/class="home-feature-card__label"/g)).toHaveLength(5);
    for (const title of [
      "Capability 1",
      "Capability 2",
      "Capability 3",
      "Capability 4",
      "Capability 5"
    ]) {
      expect(capability).toContain(title);
    }
    expect(cta).toContain('class="section-shell home-section home-section--cta_banner--default"');
    expect(css).toMatch(
      /\.home-section--feature_listing--capabilityColumns\s*\{[\s\S]*?background: var\(--color-inverse-surface\)/
    );
    expect(css).toMatch(
      /\.home-section--cta_banner--default\s*\{[\s\S]*?background: var\(--gradient-brand\)/
    );
    expect(figmaCss).toMatch(
      /\.home-section--cta_banner--default\s*\{[\s\S]*?background: var\(--home-cta-background, var\(--gradient-brand\)\)/
    );
    expect(css).toMatch(
      /@media \(min-width: 1200px\)[\s\S]*?\.home-testimonials \.home-card-rail\s*\{[\s\S]*?grid-template-columns: repeat\(3, minmax\(0, 1fr\)\)/
    );
  });

  it.each([
    ["en", "English feature"],
    ["ar", "ميزة عربية"]
  ] as const)("renders independently managed %s pricing features", (language, expected) => {
    const details = {
      version: 1 as const,
      features: [{ ar: "ميزة عربية", en: "English feature" }],
      limits: []
    };
    const plans = [pricingPlan({ ...collections.pricing.plans[0], details })];
    const markup = renderWidgetWithCollections(
      "pricing_teaser",
      "default",
      { pricing: { ...collections.pricing, plans } },
      {},
      language
    );

    expect(markup).toContain(`<span>${expected}</span>`);
    expect(details).toEqual({
      version: 1,
      features: [{ ar: "ميزة عربية", en: "English feature" }],
      limits: []
    });
  });

  it("uses valid section labels and preserves description-only and item-only CMS copy", () => {
    const labelled = renderWidget("benefits", "mediaSplit", {
      contentAr: {},
      contentEn: { description: "Labelled description", title: "Labelled title" }
    });
    const descriptionOnly = renderWidget("benefits", "mediaSplit", {
      config: { presentation: { preset: "mediaSplit", widgetKey: "benefits" } },
      contentAr: {},
      contentEn: { description: "Description without title" }
    });
    const eyebrowOnly = renderWidget("benefits", "mediaSplit", {
      config: { presentation: { preset: "mediaSplit", widgetKey: "benefits" } },
      contentAr: {},
      contentEn: { eyebrow: "Eyebrow without title" }
    });
    const itemOnly = renderWidget("cards_grid", "showcaseSlider", {
      contentAr: {},
      contentEn: { cards_grid: [{ title: "Only card title" }] }
    });

    expect(labelled).toContain('aria-labelledby="benefits-mediaSplit-heading"');
    expect(labelled).toContain('<h2 id="benefits-mediaSplit-heading">Labelled title</h2>');
    expect(labelled).toContain("Labelled description");
    expect(descriptionOnly).not.toContain("aria-labelledby");
    expect(descriptionOnly).toContain(
      '<div class="cms-formatted-text cms-section-heading__description"><p>Description without title</p></div>'
    );
    expect(eyebrowOnly).not.toContain("aria-labelledby");
    expect(eyebrowOnly).toContain(
      '<p class="cms-section-heading__eyebrow">Eyebrow without title</p>'
    );
    expect(itemOnly).not.toContain("aria-labelledby");
    expect(itemOnly).toContain("Only card title");
  });

  it("emits normalized effective presentation values for every MD3 window class", () => {
    const markup = renderWidget("benefits", "mediaSplit", {
      config: {
        presentation: {
          alignment: "start",
          density: "comfortable",
          layout: "default",
          mediaPosition: "none",
          preset: "mediaSplit",
          widgetKey: "benefits",
          windowBehavior: {
            compact: {
              alignment: "center",
              density: "compact",
              layout: "stack",
              mediaPosition: "top"
            },
            medium: {
              alignment: "end",
              density: "spacious",
              layout: "split",
              mediaPosition: "end"
            },
            expanded: {
              alignment: "center",
              density: "compact",
              layout: "grid",
              mediaPosition: "start"
            },
            large: {
              alignment: "end",
              density: "spacious",
              layout: "columns",
              mediaPosition: "bottom"
            },
            extraLarge: {
              alignment: "center",
              density: "comfortable",
              layout: "carousel",
              mediaPosition: "end"
            }
          }
        }
      }
    });

    for (const [windowClass, layout, alignment, mediaPosition, density] of [
      ["compact", "stack", "center", "top", "compact"],
      ["medium", "split", "end", "end", "spacious"],
      ["expanded", "grid", "center", "start", "compact"],
      ["large", "columns", "end", "bottom", "spacious"],
      ["extra-large", "carousel", "center", "end", "comfortable"]
    ]) {
      expect(markup).toContain(`data-layout-${windowClass}="${layout}"`);
      expect(markup).toContain(`data-alignment-${windowClass}="${alignment}"`);
      expect(markup).toContain(`data-media-position-${windowClass}="${mediaPosition}"`);
      expect(markup).toContain(`data-density-${windowClass}="${density}"`);
    }
  });

  it("defines effective layout, alignment, media-position, and density behavior at every boundary", () => {
    const css = readStylesheet(new URL("../../styles/home-widgets.css", import.meta.url));

    expect(css).toContain('[data-layout-compact="stack"]');
    expect(css).toContain('[data-alignment-compact="center"]');
    expect(css).toContain('[data-media-position-compact="top"]');
    expect(css).toContain('[data-density-compact="compact"]');
    for (const [query, windowClass] of [
      ["@media (600px <= width < 840px)", "medium"],
      ["@media (840px <= width < 1200px)", "expanded"],
      ["@media (1200px <= width < 1600px)", "large"],
      ["@media (width >= 1600px)", "extra-large"]
    ] as const) {
      const block = css.slice(css.indexOf(query));
      expect(block).toContain(`[data-layout-${windowClass}=`);
      expect(block).toContain(`[data-alignment-${windowClass}=`);
      expect(block).toContain(`[data-media-position-${windowClass}=`);
      expect(block).toContain(`[data-density-${windowClass}=`);
    }
  });

  it("applies every exact window layout to CTA/company composition and explicit heading alignment", () => {
    const css = readStylesheet(new URL("../../styles/home-widgets.css", import.meta.url));

    for (const [query, windowClass] of [
      ["@media (width < 600px)", "compact"],
      ["@media (600px <= width < 840px)", "medium"],
      ["@media (840px <= width < 1200px)", "expanded"],
      ["@media (1200px <= width < 1600px)", "large"],
      ["@media (width >= 1600px)", "extra-large"]
    ] as const) {
      const block = mediaQueryBlock(css, query);
      const normalized = block.replace(/\s+/g, " ");

      for (const layout of ["stack", "tabs", "split", "grid", "columns", "carousel"]) {
        expect(block).toContain(`[data-layout-${windowClass}="${layout}"]`);
      }
      expect(normalized).toContain(
        `.home-section[data-layout-${windowClass}]:not([data-layout-${windowClass}="default"]) :is(`
      );
      expect(block).toContain(".home-cta__content");
      expect(block).toContain(".home-company-profile__content");
      expect(block).toContain("grid-template-columns: var(--home-effective-columns);");

      for (const alignment of ["start", "center", "end"]) {
        expect(normalized).toContain(
          `.home-section[data-alignment-${windowClass}="${alignment}"] :is(.home-widget, .cms-section-heading) { text-align: ${alignment}; }`
        );
      }
    }
  });

  it.each([
    ["benefits", "mediaSplit", "home-split-layout__media"],
    ["benefits", "editorialFeature", "home-split-layout__media"],
    ["app_store_links", "mobileShowcase", "home-app-layout__media"],
    ["app_store_links", "storeDownload", "home-app-layout__media"]
  ] as const)("keeps required missing media for %s/%s", (widgetKey, preset, wrapperClass) => {
    const absent = renderWidget(widgetKey, preset, {
      config: { presentation: { preset, widgetKey } }
    });
    const invalid = renderWidget(widgetKey, preset, {
      config: { mediaId: "unknown-media", presentation: { preset, widgetKey } }
    });

    for (const markup of [absent, invalid]) {
      expect(markup).toContain(`class="${wrapperClass}"`);
      expect(markup).toContain('data-media-state="missing"');
    }
  });

  it("keeps the mobile showcase phone in a progressive magnetic wrapper", () => {
    const markup = renderWidget("app_store_links", "mobileShowcase");

    expect(markup).toContain('class="home-mobile-showcase__magnetic-media"');
    expect(markup).toContain('data-interaction="magnetic-phone"');
  });

  it("renders the tracked mobile showcase destination as a favicon-branded SVG QR link", () => {
    const qrCodeUrl = "https://downloads.example.test/taskedin";
    const markup = renderWidget(
      "app_store_links",
      "mobileShowcase",
      {
        config: {
          mediaId: "dashboard-media",
          presentation: { preset: "mobileShowcase", widgetKey: "app_store_links" },
          qrCodeUrl
        },
        contentAr: {},
        contentEn: {
          qrDescription: "iOS & Android",
          qrLabel: "Scan to Download",
          title: "Take Taskedin with you"
        }
      },
      "en",
      { siteSettings: { siteUrl: "https://taskedin.example/" } }
    );

    expect(markup).toContain('class="download-qr"');
    expect(markup).toContain(
      'href="https://taskedin.example/app-download/app_store_links-mobileShowcase"'
    );
    expect(markup).not.toContain(qrCodeUrl);
    expect(markup).not.toContain('href="https://google.com"');
    expect(markup).toContain("<svg");
    expect(markup).toContain('href="/brand/taskedin-favicon.png"');
    expect(markup).not.toContain('class="download-qr__mark"');
    expect(markup).toContain('height="128"');
    expect(markup).toContain('width="128"');
  });

  it("uses the tracked route for a legacy mobile showcase without a QR setting", () => {
    const markup = renderWidget("app_store_links", "mobileShowcase", {
      config: {
        presentation: { preset: "mobileShowcase", widgetKey: "app_store_links" }
      },
      contentAr: {},
      contentEn: { qrLabel: "Scan to Download", title: "Take Taskedin with you" }
    });

    expect(markup).toContain('class="download-qr"');
    expect(markup).toContain(
      'href="http://localhost:3000/app-download/app_store_links-mobileShowcase"'
    );
  });

  it.each(["javascript:alert(1)", ""])(
    "ignores a legacy unsafe or empty mobile showcase QR destination %j",
    (qrCodeUrl) => {
      const markup = renderWidget("app_store_links", "mobileShowcase", {
        config: {
          presentation: { preset: "mobileShowcase", widgetKey: "app_store_links" },
          qrCodeUrl
        },
        contentAr: {},
        contentEn: { qrLabel: "Scan to Download", title: "Take Taskedin with you" }
      });

      expect(markup).toContain('class="download-qr"');
      expect(markup).toContain(
        'href="http://localhost:3000/app-download/app_store_links-mobileShowcase"'
      );
      expect(markup).not.toContain(`href="${qrCodeUrl}"`);
    }
  );

  it("selects only explicitly configured, safely labelled store links in configured order", () => {
    const externalLinks: PublicBootstrap["externalLinks"] = [
      {
        id: "app-store",
        key: "app_store",
        labelEn: "App Store label",
        ordering: 0,
        url: "https://example.test/app-store"
      },
      {
        id: "google-play",
        key: "google_play",
        labelAr: "تسمية بديلة",
        labelEn: "",
        openInNewTab: true,
        ordering: 1,
        url: "https://example.test/google-play"
      },
      { id: "missing-label", key: "missing_label", url: "https://example.test/missing-label" },
      {
        id: "hidden",
        key: "hidden",
        labelEn: "Hidden link",
        url: "https://example.test/hidden",
        visibleInEn: false
      },
      {
        id: "unsafe",
        key: "unsafe",
        labelEn: "Unsafe link",
        url: "javascript:alert(1)"
      }
    ];
    const configured = renderWidget(
      "app_store_links",
      "mobileShowcase",
      {
        config: {
          appStoreExternalLinkKey: "app_store",
          externalLinkKey: "missing_label",
          googlePlayExternalLinkKey: "google_play",
          presentation: { preset: "mobileShowcase", widgetKey: "app_store_links" }
        }
      },
      "en",
      { externalLinks }
    );
    const unconfigured = renderWidget(
      "app_store_links",
      "mobileShowcase",
      { config: { presentation: { preset: "mobileShowcase", widgetKey: "app_store_links" } } },
      "en",
      { externalLinks }
    );

    expect(configured.indexOf("App Store label")).toBeLessThan(configured.indexOf("تسمية بديلة"));
    expect(configured).toContain('class="home-store-badges home-store-badges--official"');
    expect(configured).toContain(
      'class="home-store-badge-artwork home-store-badge-artwork--app-store"'
    );
    expect(configured).toContain(
      'class="home-store-badge-artwork home-store-badge-artwork--google-play"'
    );
    expect(configured).toContain('src="/brand/store-badges/download-on-the-app-store.svg"');
    expect(configured).toContain('src="/brand/store-badges/get-it-on-google-play.png"');
    expect(configured).toContain('href="https://example.test/app-store"');
    expect(configured).toContain('href="https://example.test/google-play"');
    expect(configured.indexOf("download-on-the-app-store.svg")).toBeLessThan(
      configured.indexOf("get-it-on-google-play.png")
    );
    expect(configured).not.toContain("missing_label");
    expect(configured).not.toContain("https://example.test/missing-label");
    expect(configured).not.toContain("Hidden link");
    expect(configured).not.toContain("Unsafe link");
    expect(unconfigured).not.toContain("https://example.test/app-store");
    expect(unconfigured).not.toContain("https://example.test/google-play");
  });

  it("keeps official store badges out of the multi-device download preset", () => {
    const markup = renderWidget("app_store_links", "storeDownload", {
      config: {
        appStoreBadgeMediaId: "dashboard-media",
        appStoreExternalLinkKey: "app_store",
        mediaId: "dashboard-media",
        presentation: { preset: "storeDownload", widgetKey: "app_store_links" }
      }
    });

    expect(markup).toContain('data-media-id="dashboard-media"');
    expect(markup).not.toContain("/brand/store-badges/");
  });

  it("renders the store-download artwork and enhanced CTA support content", () => {
    const store = renderWidget("app_store_links", "storeDownload", {
      config: {
        appStoreBadgeMediaId: "dashboard-media",
        appStoreExternalLinkKey: "app_store",
        googlePlayBadgeMediaId: "dashboard-media",
        googlePlayExternalLinkKey: "google_play",
        mediaId: "dashboard-media",
        presentation: { preset: "storeDownload", widgetKey: "app_store_links" }
      }
    });
    const cta = renderWidget("cta_banner", "default", {
      contentEn: {
        ...content,
        benefits: ["Guided onboarding"],
        supportNote: "Product guidance when you need it."
      }
    });

    expect(store).toContain('class="home-store-download__backdrop"');
    expect(store).toContain('class="home-store-falling-rays"');
    expect(store).not.toContain('class="home-hero__sine-grid"');
    expect(store).toContain('data-media-id="dashboard-media"');
    expect(store).not.toContain("device-panel");
    expect(cta).toContain('class="home-cta__copy"');
    expect(cta).toContain('class="home-cta__support-note"');
    expect(cta).toContain("Product guidance when you need it.");
    expect(cta).toContain("checklist-mark");
    expect(cta).toContain("Guided onboarding");
  });

  it.each(["ar", "en"] as const)("renders only configured Device Hero extras in %s", (language) => {
    const profile = "https://www.trustpilot.com/review/example.test";
    const render = (settings: JsonObject, url = profile, extra: JsonObject = {}) => {
      const copy: JsonObject = {
        title: "Hero",
        ...extra,
        benefits: [
          { label: "Plan", iconKey: "calendar", iconColor: "#71509c" },
          { label: "Track", iconKey: "users", iconMediaId: "dashboard-media" },
          { label: "Manage", iconKey: "clock", iconMediaId: "missing-media" },
          "Fourth benefit"
        ]
      };
      return renderWidget(
        "hero",
        "homeHeroV2",
        {
          config: { presentation: { widgetKey: "hero", preset: "homeHeroV2" }, ...settings },
          contentAr: copy,
          contentEn: copy
        },
        language,
        {
          externalLinks: [{ id: "profile", key: "profile", url, openInNewTab: true }]
        }
      );
    };
    const direct = render({ showTrustpilot: true, trustpilotUrl: profile });
    expect(direct).toContain(`href="${profile}"`);
    expect(direct).toContain(
      language === "ar" ? "اقرأ التقييمات على Trustpilot" : "Read reviews on Trustpilot"
    );
    expect(direct.indexOf("home-cta__benefits")).toBeLessThan(direct.indexOf(profile));
    const first = render({ showTrustpilot: true, trustpilotUrl: profile, trustpilotFirst: true });
    expect(first.indexOf(profile)).toBeLessThan(first.indexOf("home-cta__benefits"));
    const details = {
      heroNote: "Trial terms",
      evidenceText: "Customer examples",
      evidenceLogos: [{ id: "logo", mediaId: "dashboard-media" }]
    };
    expect(render({}, profile, details)).not.toContain("Customer examples");
    const proof = render(
      { showBenefits: false, showEvidence: true, evidenceStars: 4 },
      profile,
      details
    );
    expect(proof).toContain("Trial terms");
    expect(proof).toContain("Customer examples");
    expect(proof).toContain("★★★★");
    expect(proof).toContain("dashboard.png");
    expect(proof).not.toContain("data-fill-circle");
    const photo = render({ showEvidence: true }, profile, {
      ...details,
      evidenceLogos: [{ id: "photo", mediaId: "dashboard-media", fillCircle: true }]
    });
    expect(photo).toContain('data-fill-circle="true"');
    expect(proof).not.toContain("Trustpilot");
    expect(direct).toContain("lucide-calendar");
    expect(direct).toContain("color:#71509c");
    expect(direct).toContain("dashboard.png");
    expect(direct).not.toContain("lucide-users");
    expect(direct).toContain("lucide-clock");
    expect(direct).not.toContain("Fourth benefit");
    expect(render({ showBenefits: false, trustpilotUrl: profile })).not.toContain(
      "home-hero__extras"
    );
    expect(render({ showTrustpilot: true })).toContain('href="https://www.trustpilot.com/"');
    const example = render(
      {
        showTrustpilot: true,
        trustpilotDemo: true,
        showEvidence: true,
        evidenceDemo: true,
        evidenceStars: 5
      },
      profile,
      { evidenceText: "Customer examples" }
    );
    expect(example).toContain('href="https://www.trustpilot.com/"');
    expect(example).not.toContain(language === "ar" ? "مثال توضيحي" : "Demo");
    expect(example).not.toContain("home-hero__example-logo");
    const rated = render({ showTrustpilot: true, trustpilotStars: 3.5 });
    expect(rated.match(/data-fill="full"/g)).toHaveLength(3);
    expect(rated.match(/data-fill="half"/g)).toHaveLength(1);
    expect(rated.match(/data-fill="empty"/g)).toHaveLength(1);
    expect(example).toContain("home-hero__review-brand");
    expect(example).toContain("home-hero__review-stars");
    expect(example).toContain('data-dense="true"');
    const reordered = render(
      {
        showTrustpilot: true,
        showEvidence: true,
        trustpilotFirst: true,
        heroGroupOrder: ["evidence", "benefits", "trustpilot"]
      },
      profile,
      details
    );
    expect(reordered.indexOf("Customer examples")).toBeLessThan(
      reordered.indexOf("home-cta__benefits")
    );
    expect(reordered.indexOf("home-cta__benefits")).toBeLessThan(
      reordered.indexOf("home-hero__review-brand")
    );
    const replaced = render({ showTrustpilot: true, trustpilotDemo: true, trustpilotUrl: profile });
    expect(replaced).toContain(`href="${profile}"`);
    expect(replaced).not.toContain('href="https://www.trustpilot.com/"');
    expect(
      render({ showTrustpilot: true, trustpilotDemo: true, trustpilotUrl: "https://example.org/" })
    ).not.toContain("Trustpilot");
    const managed = {
      showTrustpilot: true,
      trustpilotExternalLinkKey: "profile",
      showBenefits: false
    };
    expect(render(managed)).toContain(`href="${profile}"`);
    expect(render(managed, "https://example.test/review/example.test")).not.toContain(
      "home-hero__extras"
    );
  });

  it("respects each List Banner visibility setting without losing the remaining links or copy", () => {
    const render = (settings: JsonObject) =>
      renderWidget("cta_banner", "default", {
        config: {
          presentation: { preset: "default", widgetKey: "cta_banner" },
          primaryCtaLink: "https://example.test/primary",
          secondaryCtaLink: "https://example.test/secondary",
          ...settings
        },
        contentEn: {
          ...content,
          benefits: [" ", "Team planning", { label: "Meetings" }],
          supportNote: "Talk to the team"
        }
      });

    const secondary = render({ showPrimaryButton: false, showListIcons: false, showNote: false });
    expect(secondary).not.toContain("CMS primary action");
    expect(secondary).not.toContain("Talk to the team");
    expect(secondary).not.toContain("home-cta__icon");
    expect(secondary).toContain("Team planning");
    expect(secondary).toContain("Meetings");
    expect(secondary).toContain('href="https://example.test/secondary"');

    const primary = render({ listIcon: "arrow", showSecondaryButton: false });
    expect(primary.match(/home-cta__icon/g)).toHaveLength(2);
    expect(primary).toContain("lucide-arrow-right");
    expect(primary).toContain("Talk to the team");
    expect(primary.indexOf("Talk to the team")).toBeLessThan(
      primary.indexOf("home-widget__actions")
    );
    expect(primary.indexOf("Team planning")).toBeGreaterThan(
      primary.indexOf("home-widget__actions")
    );
    expect(primary).toContain('href="https://example.test/primary"');
    expect(primary).not.toContain("CMS secondary action");
    expect(render({ listIcon: "star" })).toContain("lucide-star");
    expect(
      render({ showNote: false, showPrimaryButton: false, showSecondaryButton: false })
    ).not.toContain("home-cta__action-column");
  });

  it("keeps standalone list content and omits an empty List Banner after hiding the last action", () => {
    const config = {
      presentation: { preset: "default", widgetKey: "cta_banner" },
      primaryCtaLink: "https://example.test/primary",
      showPrimaryButton: false
    };
    const contentEn = { primaryCtaLabel: "Hidden" };
    expect(renderWidget("cta_banner", "default", { config, contentAr: {}, contentEn })).toBe("");
    const listOnly = renderWidget("cta_banner", "default", {
      config,
      contentAr: {},
      contentEn: { ...contentEn, benefits: ["Useful item"] }
    });
    expect(listOnly).toContain("Useful item");
    expect(listOnly).not.toContain("home-cta__action-column");
  });

  it("resolves primary and secondary widget CTA external keys with direct URL precedence", () => {
    const externalLinks: PublicBootstrap["externalLinks"] = [
      {
        id: "primary-external",
        key: "primary_external",
        labelEn: "Destination label is not CTA label",
        url: "https://example.test/primary-external"
      },
      {
        id: "secondary-external",
        key: "secondary_external",
        labelEn: "Secondary destination",
        openInNewTab: true,
        url: "https://example.test/secondary-external"
      }
    ];
    const directWins = renderWidget(
      "cta_banner",
      "default",
      {
        config: {
          primaryCtaExternalLinkKey: "primary_external",
          primaryCtaLink: "https://example.test/direct-primary",
          secondaryCtaExternalLinkKey: "secondary_external",
          presentation: { preset: "default", widgetKey: "cta_banner" }
        }
      },
      "en",
      { externalLinks }
    );
    const alias = renderWidget(
      "cta_banner",
      "default",
      {
        config: {
          externalLinkKey: "primary_external",
          presentation: { preset: "default", widgetKey: "cta_banner" }
        },
        contentEn: { primaryCtaLabel: "CMS alias CTA" }
      },
      "en",
      { externalLinks }
    );

    expect(directWins).toContain('href="https://example.test/direct-primary"');
    expect(directWins).not.toContain('href="https://example.test/primary-external"');
    expect(directWins).toContain('href="https://example.test/secondary-external"');
    expect(directWins).toContain("CMS primary action");
    expect(directWins).not.toContain("Destination label is not CTA label");
    expect(alias).toContain('href="https://example.test/primary-external"');
    expect(alias).toContain("CMS alias CTA");
  });

  it("resolves a managed Page-ID CTA to its localized nested route", () => {
    const markup = renderWidget(
      "cta_banner",
      "default",
      {
        config: {
          primaryCtaPageId: "reports",
          presentation: { preset: "default", widgetKey: "cta_banner" }
        },
        contentAr: {},
        contentEn: { primaryCtaLabel: "Open reports" }
      },
      "en",
      {
        routeCatalogue: [
          { id: "features", parentId: null, slugAr: "features", slugEn: "features" },
          { id: "reports", parentId: "features", slugAr: "التقارير", slugEn: "reports" }
        ]
      }
    );

    expect(markup).toContain('href="/en/features/reports"');
    expect(markup).toContain("Open reports");
  });

  it("omits widget CTA external keys that are missing, hidden, or unsafe", () => {
    const externalLinks: PublicBootstrap["externalLinks"] = [
      {
        id: "hidden",
        key: "hidden",
        labelEn: "Hidden",
        url: "https://example.test/hidden",
        visibleInEn: false
      },
      { id: "unsafe", key: "unsafe", labelEn: "Unsafe", url: "javascript:alert(1)" }
    ];
    for (const key of ["missing", "hidden", "unsafe"]) {
      const markup = renderWidget(
        "cta_banner",
        "default",
        {
          config: {
            primaryCtaExternalLinkKey: key,
            presentation: { preset: "default", widgetKey: "cta_banner" }
          },
          contentAr: {},
          contentEn: { primaryCtaLabel: "Unresolvable CTA" }
        },
        "en",
        { externalLinks }
      );
      expect(markup).toBe("");
    }
  });

  it("preserves app-store key analytics payloads and company-profile tracking", () => {
    const appLinks = trackedLinksFor("app_store_links", "mobileShowcase");
    const companyLinks = trackedLinksFor("company_profile_download", "default");

    expect(appLinks).toContainEqual(
      expect.objectContaining({
        eventName: "google_play_click",
        eventParams: { key: "google_play" },
        href: "https://example.test/google-play"
      })
    );
    expect(companyLinks).toContainEqual(
      expect.objectContaining({
        eventName: "company_profile_download_click",
        href: "https://example.test/company-profile.pdf"
      })
    );
  });

  it("filters malformed item shells while preserving useful description-only records", () => {
    const cards = renderWidget("cards_grid", "showcaseSlider", {
      contentAr: {},
      contentEn: {
        cards_grid: [
          {},
          "",
          { ctaLabel: "Missing destination" },
          { ctaLabel: "Unsafe destination", url: "javascript:alert(1)" },
          { mediaId: "missing-media" },
          { description: "Description-only card" },
          { title: "Valid card" },
          { mediaId: "dashboard-media" }
        ]
      }
    });
    const benefits = renderWidget("benefits", "mediaSplit", {
      contentAr: {},
      contentEn: {
        benefits: [
          {},
          null,
          { ctaLabel: "Missing destination" },
          { ctaLabel: "Unsafe destination", url: "javascript:alert(1)" },
          { description: "Useful benefit" }
        ]
      }
    });
    const logos = renderWidget("logo_grid", "default", {
      contentAr: {},
      contentEn: {
        logos: [
          {},
          "",
          { mediaId: "missing-media" },
          { label: "Valid logo" },
          { mediaId: "dashboard-media" }
        ]
      }
    });

    expect(cards.match(/class="home-card"/g)).toHaveLength(3);
    expect(cards).toContain("Description-only card");
    expect(cards).toContain('data-media-id="dashboard-media"');
    expect(benefits.match(/<li>/g)).toHaveLength(1);
    expect(benefits).toContain("Useful benefit");
    expect(logos.match(/role="listitem"/g)).toHaveLength(2);
    expect(logos).toContain("Valid logo");
    expect(logos).toContain('data-media-id="dashboard-media"');
  });

  it("filters blank and invalid-media blog records while preserving excerpt/media-only cards", () => {
    const markup = renderWidgetWithCollections("blog_listing", "default", {
      blogPosts: [
        {
          coverMediaId: null,
          excerptAr: "",
          excerptEn: "",
          id: "blank-post",
          slugAr: "",
          slugEn: "",
          titleAr: "",
          titleEn: ""
        },
        {
          coverMediaId: "missing-media",
          excerptAr: "",
          excerptEn: "",
          id: "invalid-media-post",
          slugAr: "",
          slugEn: "",
          titleAr: "",
          titleEn: ""
        },
        {
          excerptAr: "",
          excerptEn: "Useful excerpt only",
          id: "excerpt-only-post",
          slugAr: "",
          slugEn: "",
          titleAr: "",
          titleEn: ""
        },
        {
          coverMediaId: "dashboard-media",
          excerptAr: "",
          excerptEn: "",
          id: "media-only-post",
          slugAr: "",
          slugEn: "",
          titleAr: "",
          titleEn: ""
        }
      ]
    });

    expect(markup.match(/class="home-blog__card"/g)).toHaveLength(2);
    expect(markup.match(/class="home-blog__body"/g)).toHaveLength(1);
    expect(markup).toContain("Useful excerpt only");
    expect(markup).toContain('data-media-id="dashboard-media"');
    expect(markup).not.toContain("missing-media");
    expect(markup).not.toContain("<h3");
  });

  it("renders only three Admin-selected Blog cards in selection order with canonical metadata", () => {
    const post = (id: string, title: string) => ({
      category: {
        id: "category-operations",
        nameAr: "العمليات",
        nameEn: "Operations",
        slugAr: "operations",
        slugEn: "operations"
      },
      ctaLabelAr: "اقرأ المقال",
      ctaLabelEn: "Read article",
      excerptAr: `مقتطف ${title}`,
      excerptEn: `${title} excerpt`,
      id,
      page: {
        id: `page-${id}`,
        slugAr: id,
        slugEn: id,
        titleAr: title,
        titleEn: title
      },
      publishedAt: "2026-09-10T00:00:00.000Z",
      readingTimeMinutesAr: 7,
      readingTimeMinutesEn: 5,
      slugAr: id,
      slugEn: id,
      tags: [
        {
          tag: {
            id: "tag-clarity",
            nameAr: "الوضوح",
            nameEn: "Clarity",
            slugAr: "clarity",
            slugEn: "clarity"
          }
        }
      ],
      titleAr: title,
      titleEn: title
    });
    const markup = renderWidgetWithCollections(
      "blog_listing",
      "default",
      {
        blogPosts: [
          post("post-one", "Post One"),
          post("post-two", "Post Two"),
          post("post-three", "Post Three"),
          post("post-four", "Post Four")
        ]
      },
      {
        config: {
          presentation: {
            alignment: "start",
            background: "none",
            density: "comfortable",
            layout: "default",
            mediaPosition: "none",
            preset: "default",
            widgetKey: "blog_listing"
          },
          selectedBlogPostIds: ["post-four", "post-two", "post-three", "post-one"]
        },
        contentEn: {
          ...content,
          readMoreLabel: "Read insight",
          readingTimeLabel: "{minutes} min read"
        }
      }
    );

    expect(markup.match(/class="home-blog__card"/g)).toHaveLength(3);
    expect(markup.indexOf("Post Four")).toBeLessThan(markup.indexOf("Post Two"));
    expect(markup.indexOf("Post Two")).toBeLessThan(markup.indexOf("Post Three"));
    expect(markup).not.toContain("Post One");
    expect(markup).toContain("Operations");
    expect(markup).toContain("5 min read");
    expect(markup).toContain("Clarity");
    expect(markup).toContain("Read article");
    expect(markup.match(/home-blog__media--placeholder/g)).toHaveLength(3);
  });

  it("filters blank FAQ records and renders answer-only records without empty headings", () => {
    const markup = renderWidgetWithCollections("faq_accordion", "default", {
      faqs: [
        {
          answerAr: "",
          answerEn: "",
          id: "blank-faq",
          questionAr: "",
          questionEn: ""
        },
        {
          answerAr: "",
          answerEn: "Useful answer only",
          id: "answer-only-faq",
          questionAr: "",
          questionEn: ""
        },
        {
          answerAr: "",
          answerEn: "",
          id: "question-only-faq",
          questionAr: "",
          questionEn: "Useful question only"
        }
      ]
    });

    expect(markup.match(/class="home-faq__item"/g)).toHaveLength(2);
    expect(markup).toContain("<p>Useful answer only</p>");
    expect(markup).toContain("<h3>Useful question only</h3>");
    expect(markup).not.toContain("<button");
    expect(markup).not.toContain('role="region"');
    expect(markup).not.toContain("<h3></h3>");
    expect(markup).not.toContain("<p></p>");
  });

  it("renders the configured Home FAQ order in two six-item columns", () => {
    const faqItems = Array.from({ length: 13 }, (_, index) => ({
      answerAr: "",
      answerEn: `Answer ${index + 1}`,
      id: `faq-${index + 1}`,
      questionAr: "",
      questionEn: `Question ${index + 1}`
    }));
    const markup = renderWidgetWithCollections(
      "faq_accordion",
      "default",
      { faqs: faqItems },
      {
        config: {
          faqColumnOneIds: ["faq-3", "faq-1", "faq-5", "faq-7", "faq-9", "faq-11"],
          faqColumnTwoIds: ["faq-2", "faq-4", "faq-6", "faq-8", "faq-10", "faq-12"]
        }
      }
    );

    expect(markup).toContain('class="home-faq__intro"');
    expect(markup).toContain("home-faq__list--two-columns");
    expect(markup.match(/class="home-faq__column"/g)).toHaveLength(2);
    expect(markup.match(/class="home-faq__item"/g)).toHaveLength(12);
    expect(markup.indexOf("Question 3")).toBeLessThan(markup.indexOf("Question 1"));
    expect(markup.indexOf("Question 11")).toBeLessThan(markup.indexOf("Question 2"));
    expect(markup).not.toContain("Question 13");
  });

  it.each(["ar", "en"] as const)(
    "omits billing and campaign hints on %s quote teasers",
    (language) => {
      const plans = [
        pricingPlan({
          id: "team",
          key: "team",
          nameEn: "Team",
          nameAr: "فريق",
          pricingType: "REQUEST_QUOTE",
          monthlyPrice: 42,
          yearlyPrice: 100,
          currency: "USD",
          modules: [
            {
              id: "member",
              nameAr: "مهام",
              nameEn: "Tasks",
              iconMediaId: null,
              ordering: 0,
              tooltipAr: null,
              tooltipEn: null
            }
          ]
        })
      ];
      const content = {
        title: "Team",
        monthlyLabel: "Monthly",
        yearlyLabel: "Yearly",
        offerLabel: "Discount",
        pricingNote: "Limited"
      };
      const markup = renderWidgetWithCollections(
        "pricing_teaser",
        "default",
        { pricing: { ...collections.pricing, plans } },
        {
          config: {
            presentation: { preset: "default", widgetKey: "pricing_teaser" },
            pricingDisplayMode: "seasonalOffer"
          },
          contentAr: content,
          contentEn: content
        },
        language
      );
      expect(markup).toContain(language === "ar" ? "اطلب عرض سعر" : "Request a quote");
      expect(markup).toContain('class="home-pricing__modules" role="group"');
      expect(markup).toContain(language === "ar" ? "الوحدات المشمولة" : "Included modules");
      expect(markup).toContain('role="tooltip"');
      expect(markup).toContain("lucide-list-checks");
      expect(markup).toContain(language === "ar" ? 'aria-label="مهام"' : 'aria-label="Tasks"');
      expect(markup).toContain('class="home-pricing__layers" aria-hidden="true"');
      expect(markup).toContain(language === "ar" ? "مهام" : "Tasks");
      expect(markup).not.toMatch(
        /home-pricing__billing|data-pricing-amount|pricing__note|Discount|Limited|home-pricing__offer/
      );
    }
  );

  it("normalizes pricing plans once and retains description, features, and zero prices", () => {
    const plans: PublicCollections["pricing"]["plans"] = [
      pricingPlan({ id: "blank-plan", isMostPopular: true }),
      pricingPlan({
        descriptionAr: "",
        descriptionEn: "Useful description only",
        id: "description-only-plan",
        key: "description-only"
      }),
      pricingPlan({
        id: "zero-price-plan",
        monthlyPrice: 0,
        key: "zero-price"
      }),
      pricingPlan({
        details: {
          version: 1,
          features: [{ ar: "ميزة مفيدة", en: "Useful feature only" }],
          limits: []
        },
        id: "feature-only-plan",
        key: "feature-only"
      })
    ];
    const original = structuredClone(plans);
    const markup = renderWidgetWithCollections("pricing_teaser", "default", {
      pricing: { ...collections.pricing, plans }
    });

    expect(markup.match(/class="home-pricing__card"/g)).toHaveLength(3);
    expect(markup).toContain("<p>Useful description only</p>");
    expect(markup).not.toContain("home-pricing__modules");
    expect(markup).toContain('data-pricing-amount="0"');
    expect(markup).toContain('<span class="pricing-price-counter__value sr-only">0</span>');
    expect(markup).toContain('class="pricing-price-counter__digit"');
    expect(markup).not.toContain("pricing-price-counter__track");
    expect(markup).toContain("<span>Useful feature only</span>");
    expect(markup).toContain("lucide-badge-check");
    expect(markup).not.toContain("<h3></h3>");
    expect(markup).not.toContain("USD");
    expect(plans).toEqual(original);
  });

  it("uses only canonical Pricing collection data in the configured Home order", () => {
    const plans: PublicCollections["pricing"]["plans"] = [
      pricingPlan({
        ctaExternalLinkKey: "subscription",
        ctaLabelEn: "Choose Starter",
        currency: "USD",
        id: "starter-id",
        key: "starter",
        monthlyPrice: 0,
        nameEn: "Canonical Starter",
        ordering: 0,
        yearlyPrice: 100,
        yearlyPriceBeforeDiscount: 120
      }),
      pricingPlan({
        ctaExternalLinkKey: "subscription",
        ctaLabelEn: "Choose Growth",
        currency: "USD",
        details: {
          version: 1,
          features: [{ ar: "ميزة نمو", en: "Growth feature" }],
          limits: []
        },
        id: "growth-id",
        isMostPopular: true,
        key: "growth",
        monthlyPrice: 49,
        monthlyPriceBeforeDiscount: 59,
        nameEn: "Canonical Growth",
        ordering: 1,
        yearlyPrice: 490,
        yearlyPriceBeforeDiscount: 590
      }),
      pricingPlan({ id: "hidden-id", key: "hidden", nameEn: "Unselected Plan", ordering: 2 })
    ];
    const markup = renderWidgetWithCollections(
      "pricing_teaser",
      "default",
      { pricing: { ...collections.pricing, plans } },
      {
        config: {
          presentation: { preset: "default", widgetKey: "pricing_teaser" },
          defaultBillingPeriod: "yearly",
          selectedPlanIds: ["growth", "starter-id"]
        },
        contentEn: {
          billing: { monthlyLabel: "Monthly", yearlyLabel: "Yearly" },
          beforePriceLabel: "Previous price",
          currentPriceLabel: "Current price",
          featuresLabel: "Included features",
          missingPriceLabel: "Contact us",
          plans: [{ name: "Invented Local Plan", price: "$999" }],
          popularLabel: "Recommended plan",
          title: "Canonical pricing"
        }
      },
      "en",
      {
        externalLinks: [
          ...bootstrap.externalLinks,
          {
            id: "subscription",
            key: "subscription",
            labelAr: "الاشتراك",
            labelEn: "Subscribe",
            openInNewTab: true,
            url: "https://example.test/subscribe",
            visibleInAr: true,
            visibleInEn: true
          }
        ]
      }
    );

    expect(markup.match(/class="home-pricing__card"/g)).toHaveLength(2);
    expect(markup.indexOf("Canonical Growth")).toBeLessThan(markup.indexOf("Canonical Starter"));
    expect(markup).toContain('data-pricing-amount="41"');
    expect(markup).toContain("Billed annually at $490");
    expect(markup).toContain('aria-label="Previous price">$49</del>');
    expect(markup).toContain("Billed annually at $100");
    expect(markup).not.toContain(".00");
    expect(markup).toContain("Recommended plan");
    expect(markup).toContain("Current price");
    expect(markup).toContain('aria-label="Previous price"');
    expect(markup).toContain('<h3 class="home-pricing__plan-name">Canonical Growth</h3>');
    expect(markup).toContain("<h4>Included features</h4>");
    expect(markup).toContain('href="https://example.test/subscribe"');
    expect(markup).toContain('data-analytics-event="pricing_plan_cta_click"');
    expect(markup).toContain('data-default-billing-period="yearly"');
    expect(markup).toContain('class="home-pricing__billing" data-period="yearly"');
    expect(markup).not.toContain("Invented Local Plan");
    expect(markup).not.toContain("Unselected Plan");
  });

  it("keeps the configured Home period without offering a one-sided billing switch", () => {
    const markup = renderWidgetWithCollections(
      "pricing_teaser",
      "default",
      {
        pricing: {
          ...collections.pricing,
          plans: [pricingPlan({ monthlyPrice: 39, yearlyPrice: 360 })]
        }
      },
      {
        config: {
          presentation: { preset: "default", widgetKey: "pricing_teaser" },
          defaultBillingPeriod: "yearly"
        },
        contentEn: { billing: { monthlyLabel: "Monthly" } }
      }
    );
    expect(markup).toContain('data-billing-period="yearly"');
    expect(markup).not.toContain('class="home-pricing__billing"');
    expect(markup).not.toContain('data-active="false"');
  });

  it("keeps monthly Home price content free of annual notes while sizing the alternate period invisibly", () => {
    const markup = renderWidgetWithCollections(
      "pricing_teaser",
      "default",
      {
        pricing: {
          ...collections.pricing,
          plans: [
            pricingPlan({
              currency: "USD",
              id: "monthly-plan",
              key: "monthly-plan",
              monthlyPrice: 49,
              monthlyPriceBeforeDiscount: null,
              nameEn: "Monthly plan",
              yearlyPrice: 490,
              yearlyPriceBeforeDiscount: 590
            })
          ]
        }
      },
      {
        config: {
          presentation: { preset: "default", widgetKey: "pricing_teaser" },
          defaultBillingPeriod: "monthly"
        },
        contentEn: {
          annualBillingLabel: "Billed annually at",
          billing: { monthlyLabel: "Monthly", yearlyLabel: "Yearly" },
          saveLabel: "Save",
          title: "Monthly pricing"
        }
      }
    );

    expect(markup).toContain('data-billing-period="monthly"');
    const activePrice = markup.match(
      /<div class="home-pricing__price"[^>]*data-active="true"[\s\S]*?<\/div>/u
    )?.[0];
    expect(activePrice).toBeDefined();
    expect(activePrice).not.toContain("home-pricing__billing-note");
    expect(activePrice).not.toContain("data-has-billing-note");
    expect(activePrice).not.toContain("Billed annually at");
    expect(markup).toMatch(
      /<div class="home-pricing__price"[^>]*aria-hidden="true"[^>]*data-active="false"/u
    );
    expect(markup.match(/data-pricing-amount=/gu)).toHaveLength(1);
  });

  it("renders the scheduled-offer presentation with managed campaign and savings copy", () => {
    const markup = renderWidgetWithCollections(
      "pricing_teaser",
      "default",
      {
        pricing: {
          ...collections.pricing,
          plans: [
            pricingPlan({
              currency: "USD",
              id: "offer-plan",
              key: "offer-plan",
              monthlyPrice: 80,
              monthlyPriceBeforeDiscount: 100,
              nameEn: "Offer plan"
            })
          ]
        }
      },
      {
        config: {
          presentation: { preset: "default", widgetKey: "pricing_teaser" },
          defaultBillingPeriod: "monthly",
          pricingDisplayMode: "seasonalOffer"
        },
        contentEn: {
          billing: { monthlyLabel: "Monthly", yearlyLabel: "Yearly" },
          offerLabel: "Taskedin seasonal offer",
          saveLabel: "Save",
          title: "Seasonal pricing"
        }
      }
    );

    expect(markup).toContain('data-display-mode="seasonalOffer"');
    expect(markup).toContain("Taskedin seasonal offer");
    expect(markup).toContain("Save 20%");
    expect(markup).toContain('data-period="monthly"');
  });

  it.each([
    [
      "blog_listing",
      {
        blogPosts: [
          {
            coverMediaId: "missing-media",
            excerptAr: "",
            excerptEn: "",
            id: "blank-post",
            slugAr: "",
            slugEn: "",
            titleAr: "",
            titleEn: ""
          }
        ]
      }
    ],
    [
      "faq_accordion",
      {
        faqs: [
          {
            answerAr: "",
            answerEn: "",
            id: "blank-faq",
            questionAr: "",
            questionEn: ""
          }
        ]
      }
    ],
    [
      "pricing_teaser",
      {
        pricing: {
          ...collections.pricing,
          plans: [
            {
              ...pricingPlan(),
              id: "blank-plan"
            }
          ]
        }
      }
    ]
  ] satisfies Array<[string, Partial<PublicCollections>]>)(
    "omits an otherwise-empty %s widget with malformed collection records",
    (widgetKey, overrides) => {
      const markup = renderWidgetWithCollections(widgetKey, "default", overrides, {
        config: { presentation: { preset: "default", widgetKey } },
        contentAr: {},
        contentEn: {}
      });

      expect(markup).toBe("");
    }
  );

  it("keeps non-routeable feature and blog records readable without inventing links", () => {
    const badPage: PublicPage = {
      id: "bad-route",
      slugAr: "",
      slugEn: "",
      titleAr: "سجل غير قابل للتوجيه",
      titleEn: "Non-routeable record"
    };
    const goodFeature: PublicPage = {
      ...badPage,
      id: "good-route",
      slugAr: "سجل-صالح",
      slugEn: "good-route",
      titleAr: "سجل صالح",
      titleEn: "Routeable record"
    };
    const features = renderWidgetWithCollections("feature_listing", "capabilityColumns", {
      features: [publicFeature(badPage), publicFeature(goodFeature)]
    });
    const blogPosts = [
      {
        excerptEn: "Bad route excerpt",
        id: "bad-post",
        page: badPage,
        slugAr: "",
        slugEn: "",
        titleAr: "مقال غير قابل للتوجيه",
        titleEn: "Non-routeable post"
      }
    ];
    const blog = renderWidgetWithCollections("blog_listing", "default", { blogPosts });

    expect(features).toContain("Non-routeable record");
    expect(features).toContain('href="/en/good-route"');
    expect(features).not.toContain('href="/en"');
    expect(blog).toContain("Non-routeable post");
    expect(blog).not.toContain('href="/en"');
  });

  it("synchronizes multiple managed title groups and ignores retired Hero phrase arrays", () => {
    const requested = renderWidget("hero", "homeHeroV2", {
      contentAr: { heroPhrases: ["عبارة احتياطية"] },
      contentEn: {
        heroPhrases: ["Retired phrase"],
        title:
          "Build [clearer / smarter / focused / aligned] [plans / tasks / teams / goals] with real-time visibility, accountability, and control."
      }
    });
    const staticTitle = renderWidget("hero", "homeHeroV2", {
      contentEn: { heroPhrases: ["Retired phrase"], title: "Static Hero title" }
    });

    expect(requested.match(/class="cms-managed-text__rotation"/g)).toHaveLength(2);
    expect(requested).toContain("clearer");
    expect(requested).toContain("plans");
    expect(requested).not.toContain("smarter");
    expect(requested).not.toContain("tasks");
    expect(requested).not.toContain("Retired phrase");
    expect(requested).not.toContain("عبارة احتياطية");
    expect(requested).not.toContain("[clearer");
    expect(staticTitle).toContain("Static Hero title");
    expect(staticTitle).not.toContain("cms-managed-text");
    expect(staticTitle).not.toContain("Retired phrase");
  });

  it("renders highlighted static and rotating Hero titles with authored newlines", () => {
    const highlighted = renderWidget("hero", "homeHeroV2", {
      contentEn: {
        title: "Build <highlight>clearer plans</highlight>\nwith real accountability"
      }
    });
    const rotating = renderWidget("hero", "homeHeroV2", {
      contentEn: {
        title: "Build <highlight>[clearer / smarter]</highlight>\n[plans / tasks]"
      }
    });

    expect(highlighted).toContain('<h1 class="home-hero__headline"');
    expect(highlighted).toContain('class="cms-managed-text__highlight">clearer plans</span>\n');
    expect(rotating).toContain('class="cms-managed-text__rotation cms-managed-text__highlight"');
    expect(rotating).toContain("\n");
    expect(rotating).not.toContain("highlight&gt;");
  });

  it("applies managed rotation syntax to reusable legacy title and description fields", () => {
    const markup = renderWidget("cta_banner", "default", {
      contentEn: {
        description: "Continue with [confidence / clarity].",
        title: "Build [faster / together]"
      }
    });

    expect(markup.match(/class="cms-managed-text"/g)).toHaveLength(2);
    expect(markup).toContain("Build ");
    expect(markup).toContain("faster");
    expect(markup).toContain("Continue with ");
    expect(markup).toContain("confidence");
    expect(markup).not.toContain("together");
    expect(markup).not.toContain("clarity");
    expect(markup).not.toContain("[faster");
  });

  it("gives every title-less useful solution a localized tab name and valid panel semantics", () => {
    const markup = renderWidget("cards_grid", "solutionTabs", {
      contentEn: {
        solutions: [
          { description: "Description-only solution" },
          { mediaId: "dashboard-media" },
          { ctaLabel: "Open solution", url: "https://example.test/solution" }
        ],
        title: "Solutions"
      }
    });

    for (const label of ["Solution 1", "Solution 2", "Solution 3"]) {
      expect(markup).toContain(`>${label}</button>`);
    }
    expect(markup.match(/role="tab"/g)).toHaveLength(3);
    expect(markup.match(/role="tabpanel"/g)).toHaveLength(3);
    expect(markup).toContain("Description-only solution");
    expect(markup).toContain("Team dashboard");
    expect(markup).toContain("Open solution");
    expect(markup.match(/role="listitem"/g)).toHaveLength(3);
    expect(markup).toContain('data-slider-enhanced="false"');
    expect(markup).not.toContain('hidden=""');
  });

  it("renders per-tab tones and every authored slider image in the SSR baseline", () => {
    const markup = renderWidget("cards_grid", "solutionTabs", {
      config: {
        autoplay: true,
        autoplayIntervalMs: 5_000,
        presentation: {
          intensity: 65,
          motion: "interactive",
          preset: "solutionTabs",
          widgetKey: "cards_grid"
        }
      },
      contentEn: {
        carouselLabel: "Taskedin solution gallery",
        nextLabel: "Next image",
        previousLabel: "Previous image",
        slideLabel: "Image",
        solutions: [
          {
            id: "marketing",
            slides: [
              { id: "marketing-one", label: "Analytics", mediaId: "dashboard-media" },
              { id: "marketing-two", label: "Campaign board", mediaId: "dashboard-media" }
            ],
            tabLabel: "Marketing",
            title: "Coordinate every campaign",
            tone: "purple"
          }
        ],
        title: "Solutions"
      }
    });

    expect(markup).toContain('data-solution-tone="purple"');
    expect(markup).toContain('data-background="none"');
    expect(markup).not.toContain('class="background-decoration"');
    expect(markup).toContain('aria-label="Taskedin solution gallery: Marketing"');
    const [interactive, staticList] = markup.split("<noscript>");
    expect(interactive?.match(/data-media-id="dashboard-media"/g)).toHaveLength(2);
    expect(staticList?.match(/data-media-id="dashboard-media"/g)).toHaveLength(1);
    expect(staticList).toContain("Coordinate every campaign");
    expect(staticList).not.toContain('aria-label="Next image"');
    expect(markup).toContain("Analytics");
    expect(markup).toContain("Campaign board");
    expect(markup).toContain('aria-label="Previous image"');
    expect(markup).toContain('aria-label="Next image"');
  });

  it("keeps complete and partial FAQ records useful without fake controls or landmarks", () => {
    const markup = renderWidgetWithCollections("faq_accordion", "default", {
      faqs: [
        {
          answerAr: "",
          answerEn: "Complete answer",
          id: "complete",
          questionAr: "",
          questionEn: "Complete question"
        },
        {
          answerAr: "",
          answerEn: "",
          id: "question-only",
          questionAr: "",
          questionEn: "Static question"
        },
        {
          answerAr: "",
          answerEn: "Ordinary answer",
          id: "answer-only",
          questionAr: "",
          questionEn: ""
        }
      ]
    });

    expect(markup.match(/aria-controls=/g)).toHaveLength(1);
    expect(markup.match(/role="region"/g)).toHaveLength(1);
    expect(markup).toContain("<h3>Static question</h3>");
    expect(markup).toContain("<p>Ordinary answer</p>");
    expect(markup).not.toContain("faq-button-question-only");
    expect(markup).not.toContain("faq-region-question-only");
    expect(markup).not.toContain("faq-region-answer-only");
  });

  it("integrates carousel, tabs, capability, and FAQ semantics without hiding SSR content", () => {
    const carousel = renderWidget("cards_grid", "showcaseSlider");
    const tabs = renderWidget("cards_grid", "solutionTabs");
    const capabilities = renderWidget("feature_listing", "capabilityColumns");
    const faq = renderWidgetWithCollections("faq_accordion", "default", {
      faqs: [
        {
          answerAr: "",
          answerEn: "Answer one",
          id: "faq-one",
          questionAr: "",
          questionEn: "Question one"
        },
        {
          answerAr: "",
          answerEn: "Answer only",
          id: "faq-answer-only",
          questionAr: "",
          questionEn: ""
        }
      ]
    });

    expect(carousel).toContain('data-carousel="cards_grid-showcaseSlider"');
    expect(carousel).toContain("CMS card one");
    expect(carousel).toContain("CMS card two");
    expect(tabs).toContain('role="tablist"');
    expect(tabs.match(/role="tabpanel"/g)).toHaveLength(2);
    expect(tabs).toContain("CMS card one body");
    expect(tabs).toContain("CMS card two body");
    expect(capabilities).toContain('data-capability-selector="feature_listing-capabilityColumns"');
    expect(capabilities.match(/data-capability-state="expanded"/g)).toHaveLength(1);
    expect(faq).toContain('aria-controls="faq_accordion-default-faq-region-faq-one-0"');
    expect(faq).toContain("Answer one");
    expect(faq).toContain("Answer only");
    for (const markup of [carousel, tabs, capabilities, faq]) {
      expect(markup).not.toContain('hidden=""');
    }
  });

  it("adds a visible motion boundary only for configured motion and defaults showcase autoplay on", () => {
    const staticSection = renderWidget("benefits", "mediaSplit");
    const immediateHero = renderWidget("hero", "homeHeroV2", {
      config: {
        presentation: {
          intensity: 100,
          motion: "reveal",
          preset: "homeHeroV2",
          widgetKey: "hero"
        }
      }
    });
    const revealSection = renderWidget("benefits", "mediaSplit", {
      config: {
        presentation: {
          intensity: 80,
          motion: "reveal",
          preset: "mediaSplit",
          widgetKey: "benefits"
        }
      }
    });
    const manual = renderWidget("cards_grid", "showcaseSlider");
    const autoplayDisabled = renderWidget("cards_grid", "showcaseSlider", {
      config: {
        autoplay: false,
        presentation: {
          intensity: 80,
          motion: "slider",
          preset: "showcaseSlider",
          widgetKey: "cards_grid"
        }
      }
    });
    const autoplay = renderWidget("cards_grid", "showcaseSlider", {
      config: {
        autoplay: true,
        presentation: {
          intensity: 80,
          motion: "slider",
          preset: "showcaseSlider",
          widgetKey: "cards_grid"
        }
      }
    });

    expect(staticSection).not.toContain("data-motion-boundary");
    expect(staticSection).toContain('data-motion-sequence="staggered"');
    expect(immediateHero).toContain('data-motion-entrance="immediate"');
    expect(immediateHero).toContain('data-motion-sequence="hero"');
    expect(immediateHero).toContain('data-motion-staged="true"');
    expect(immediateHero).toContain('data-motion-replay="false"');
    expect(revealSection).toContain('data-motion-state="visible"');
    expect(revealSection).toContain('data-motion-entrance="deferred"');
    expect(revealSection).toContain('data-motion-replay="true"');
    expect(revealSection).toContain('data-motion-staged="false"');
    expect(revealSection).toContain('data-motion-sequence="staggered"');
    expect(revealSection).not.toContain("data-title-motion");
    expect(revealSection).toContain("CMS benefit one");
    expect(manual).toContain('data-autoplay="true"');
    expect(autoplayDisabled).not.toContain('data-autoplay="true"');
    expect(autoplay).toContain('data-autoplay="true"');
  });

  it("renders the showcase as a looping 3500ms card-link rail with CMS icon/media and See All", () => {
    const markup = renderWidget("cards_grid", "showcaseSlider", {
      config: {
        autoplay: true,
        loop: true,
        primaryCtaLink: "/features",
        presentation: {
          intensity: 80,
          motion: "slider",
          preset: "showcaseSlider",
          widgetKey: "cards_grid"
        },
        showCounter: true,
        showPagination: false
      },
      contentAr: {
        cards_grid: [],
        primaryCtaLabel: "عرض الكل"
      },
      contentEn: {
        cards_grid: [
          {
            ctaLabel: "Open linked card",
            description: "Linked **card** body",
            iconMediaId: "dashboard-media",
            imageMediaId: "dashboard-media",
            link: "/features/feature-one",
            title: "Linked card"
          },
          {
            ctaLabel: "Unsafe card",
            description: "Static body",
            link: "javascript:alert(1)",
            title: "Static card"
          }
        ],
        primaryCtaLabel: "See All",
        title: "Our Features"
      }
    });

    expect(markup).toContain('data-loop="true"');
    expect(markup).toContain('data-draggable="true"');
    expect(markup).toContain('data-autoplay-interval="3500"');
    expect(markup).toContain('data-autoplay-compact="true"');
    expect(markup).toContain('data-show-autoplay-control="false"');
    expect(markup).toContain('data-stop-autoplay-on-interaction="false"');
    expect(markup).toContain('href="/en/features"');
    expect(markup).toContain('href="/en/features/feature-one"');
    expect(markup).toContain("See All");
    expect(markup).toContain("Linked <strong>card</strong> body");
    expect(markup).toContain('class="cms-formatted-text home-card__description"');
    expect(markup).toContain('class="home-card__badge-icon"');
    expect(markup.match(/data-media-id="dashboard-media"/g)).toHaveLength(2);
    expect(markup).toContain('href="/en/features"');
    expect(markup).not.toContain("<noscript>");
    expect(markup).not.toContain("data-carousel-page");
    expect(markup).not.toContain('href="javascript:alert(1)"');
  });
});
