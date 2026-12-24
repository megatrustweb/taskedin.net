import {
  defaultPublicHeaderConfig,
  defaultPublicTheme,
  type PublicFeatureIconKey
} from "@taskedin/shared-types-validation";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it } from "vitest";

import type {
  JsonObject,
  PublicBootstrap,
  PublicCollections,
  PublicFeature,
  PublicFeatureCategory,
  PublicPage,
  PublicPageWidget,
  SupportedLanguage
} from "../../lib/types";
import { PublicPageRenderer } from "../public-page-renderer";
import { preloadFeatureFilterIsland } from "../interaction/feature-filter-island.client";

beforeAll(async () => {
  await preloadFeatureFilterIsland();
});

const categoryData = [
  ["task", "إدارة المهام", "Task Management"],
  ["projects", "المشاريع ومساحات العمل", "Projects & Workspaces"],
  ["meetings", "الاجتماعات", "Meetings"],
  ["reports", "التقارير ولوحات المعلومات", "Reports & Dashboards"],
  ["performance", "أداء الفريق", "Team Performance"],
  ["communication", "التواصل", "Communication"],
  ["administration", "الإدارة", "Administration"]
] as const;

const categories: PublicFeatureCategory[] = categoryData.map(([id, nameAr, nameEn]) => ({
  id,
  nameAr,
  nameEn,
  slugAr: id,
  slugEn: id
}));

const featureData = [
  ["Task & Project Management", "إدارة المهام والمشاريع", "task", "check-square"],
  ["Checklists & Recurring Work", "قوائم التحقق والعمل المتكرر", "task", "clipboard-list"],
  ["Goals & Responsibilities", "الأهداف والمسؤوليات", "performance", "target"],
  ["Meetings & Decisions", "الاجتماعات والقرارات", "meetings", "calendar-check"],
  [
    "Comments, Files & Activity Updates",
    "التعليقات والملفات وتحديثات النشاط",
    "communication",
    "message-square"
  ],
  ["Custom Workspaces", "مساحات عمل مخصصة", "projects", "layers"],
  ["Workload & Capacity Planning", "تخطيط عبء العمل والطاقة الاستيعابية", "projects", "users"],
  ["Time Tracking", "تتبّع الوقت", "task", "activity"],
  [
    "Dashboards & Detailed Reports",
    "لوحات المعلومات والتقارير التفصيلية",
    "reports",
    "bar-chart-2"
  ],
  ["Team Performance", "أداء الفريق", "performance", "target"],
  ["Roles & Permissions", "الأدوار والصلاحيات", "administration", "shield"],
  [
    "Arabic-First Bilingual Experience",
    "تجربة ثنائية اللغة تبدأ بالعربية",
    "administration",
    "globe"
  ]
] as const;

const features: PublicFeature[] = featureData.map(
  ([titleEn, titleAr, categoryId, iconKey], index) => {
    const category = categories.find((candidate) => candidate.id === categoryId);
    if (!category) throw new Error(`Missing feature test category ${categoryId}.`);
    const id = `feature-${index + 1}`;
    return {
      category,
      iconKey: iconKey as PublicFeatureIconKey,
      id,
      page: {
        id: `page-${index + 1}`,
        parent: {
          id: "features-parent",
          slugAr: "features",
          slugEn: "features",
          titleAr: "المميزات",
          titleEn: "Features"
        },
        slugAr: `feature-${index + 1}`,
        slugEn: `feature-${index + 1}`,
        titleAr,
        titleEn,
        widgets: []
      },
      pageId: `page-${index + 1}`,
      summaryAr: `وصف عربي مستقل للميزة رقم ${index + 1}.`,
      summaryEn: `Independent English summary for feature ${index + 1}.`,
      showOnIndex: true
    };
  }
);

const hiddenHomeFeature: PublicFeature = {
  ...features[0]!,
  id: "home-only-feature",
  page: {
    ...features[0]!.page,
    id: "home-only-page",
    slugAr: "home-only",
    slugEn: "home-only",
    titleAr: "ميزة للرئيسية فقط",
    titleEn: "Home-only legacy feature"
  },
  pageId: "home-only-page",
  showOnIndex: false
};

const baseBootstrap: PublicBootstrap = {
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
  media: [],
  navigation: [],
  routeCatalogue: [],
  theme: defaultPublicTheme,
  validationIssues: []
};

const collections: PublicCollections = {
  blogPosts: [],
  faqs: [],
  featureCategories: categories,
  features: [...features, hiddenHomeFeature],
  media: [],
  onboarding: { categories: [], items: [], media: [] },
  pricing: { comparisonRows: [], media: [], modules: [], plans: [] },
  requestTypes: []
};

function featuresWidget(
  key: "inner_hero" | "feature_listing" | "cta_banner",
  preset: string,
  ordering: number,
  contentEn: JsonObject,
  contentAr: JsonObject,
  config: JsonObject = {}
): PublicPageWidget {
  return {
    config: { ...config, presentation: { preset, widgetKey: key } },
    contentAr,
    contentEn,
    id: `features-widget-${ordering}`,
    ordering,
    widgetDefinition: { id: `definition-${key}`, key, nameAr: "قسم", nameEn: "Section" }
  };
}

const filterCategoryIds = categories.map((category) => category.id);
const widgets = [
  featuresWidget(
    "inner_hero",
    "featuresIndexHero",
    0,
    {
      description: "English hero description",
      eyebrow: "Features",
      primaryCtaLabel: "Start Free Trial",
      secondaryCtaLabel: "Talk to Sales",
      title:
        "Everything Your Team Needs to <highlight>[Manage Work / Track Performance]</highlight>"
    },
    {
      description: "وصف عربي مستقل",
      eyebrow: "المميزات",
      primaryCtaLabel: "ابدأ التجربة المجانية",
      secondaryCtaLabel: "تحدث مع المبيعات",
      title: "كل ما يحتاجه فريقك <highlight>[لإدارة العمل / لتتبّع الأداء]</highlight>"
    },
    { primaryCtaExternalLinkKey: "free_trial", secondaryCtaLink: "/contact-us" }
  ),
  featuresWidget(
    "feature_listing",
    "featuresIndexGrid",
    1,
    {
      allLabel: "All",
      emptyStateLabel: "No published features in this category.",
      filterLabel: "Filter by category:",
      learnMoreLabel: "Learn More"
    },
    {
      allLabel: "الكل",
      emptyStateLabel: "لا توجد ميزات منشورة في هذا التصنيف.",
      filterLabel: "تصفية حسب التصنيف:",
      learnMoreLabel: "اعرف المزيد"
    },
    { filterCategoryIds }
  ),
  featuresWidget(
    "cta_banner",
    "featuresIndex",
    2,
    {
      description: "English CTA description",
      primaryCtaLabel: "Start Free Trial",
      secondaryCtaLabel: "Contact Us",
      title: "Ready to Bring Your Team's Work Into One Place?"
    },
    {
      description: "وصف عربي للدعوة",
      primaryCtaLabel: "ابدأ التجربة المجانية",
      secondaryCtaLabel: "تواصل معنا",
      title: "هل أنت مستعد لجمع عمل فريقك في مكان واحد؟"
    },
    { primaryCtaExternalLinkKey: "free_trial", secondaryCtaLink: "/contact-us" }
  )
];

function renderFeatures(
  language: SupportedLanguage,
  bootstrap: PublicBootstrap = baseBootstrap,
  sourceFeatures: PublicFeature[] = collections.features,
  sourceWidgets: PublicPageWidget[] = widgets,
  categorySelection?: Pick<PublicCollections, "selectedFeatureCategoryId" | "featureCategories">
) {
  const page: PublicPage = {
    id: "features-page",
    slugAr: "features",
    slugEn: "features",
    titleAr: "المميزات",
    titleEn: "Features",
    widgets: sourceWidgets
  };
  return renderToStaticMarkup(
    <PublicPageRenderer
      bootstrap={bootstrap}
      collections={{ ...collections, features: sourceFeatures, ...categorySelection }}
      language={language}
      page={page}
    />
  );
}

describe("Features index widget renderers", () => {
  const css = ["features-index", "features-directory"]
    .map((file) => readFileSync(new URL(`../../styles/${file}.css`, import.meta.url), "utf8"))
    .join("\n");

  it.each(["en", "ar"] as const)(
    "orders cards by configured chips while preserving editorial order within each in %s",
    (language) => {
      const reversed = [...filterCategoryIds].reverse();
      const directory = featuresWidget(
        "feature_listing",
        "featuresIndexGrid",
        1,
        {},
        {},
        { filterCategoryIds: reversed }
      );
      const markup = renderFeatures(language, baseBootstrap, features, [directory]);
      const ids = [...markup.matchAll(/href="(?:\/en)?\/features\/(feature-\d+)"/g)].map(
        (match) => match[1]
      );
      expect(ids).toEqual(
        reversed.flatMap((id) => features.filter((f) => f.category?.id === id).map((f) => f.id))
      );
      expect(features[0]?.id).toBe("feature-1");
    }
  );

  it.each(["en", "ar"] as const)(
    "uses a branded directory eyebrow and optional localized breadcrumb in %s",
    (language) => {
      const hero = widgets[0]!;
      const markup = renderFeatures(language, baseBootstrap, features, [hero]);
      expect(markup).toContain("features-index-hero__breadcrumb");
      expect(markup).toContain(language === "ar" ? 'href="/"' : 'href="/en"');
      expect(markup).toContain("cms-section-heading__eyebrow");
      const hidden = {
        ...hero,
        config: { ...(hero.config as JsonObject), showBreadcrumbs: false }
      };
      expect(renderFeatures(language, baseBootstrap, features, [hidden])).not.toContain(
        "features-index-hero__breadcrumb"
      );
    }
  );

  it("keeps the empty directory heading hidden and categories under their card titles", () => {
    for (const language of ["en", "ar"] as const) {
      const markup = renderFeatures(language);
      expect(markup).not.toContain('id="features-widget-1-directory-title"');
      expect(markup).toContain('<h2 class="features-card__title"');
      expect(markup.match(/class="features-card__category"/g)).toHaveLength(12);
      expect(markup.indexOf("features-card__category")).toBeGreaterThan(
        markup.indexOf("features-card__title")
      );
      expect(markup).not.toContain("Show all features");
    }
  });

  it("respects independent locale headings and hides optional fields without losing detail links", () => {
    const directory = featuresWidget(
      "feature_listing",
      "featuresIndexGrid",
      1,
      { title: "Our directory", description: "" },
      { title: "", description: "تصفّح الآن" },
      {
        showCardIcon: false,
        showCardTitle: false,
        showCardDescription: false,
        showCardImage: false,
        showCardButton: false
      }
    );
    const en = renderFeatures("en", baseBootstrap, features, [directory]);
    expect(en).toContain("Our directory");
    expect(en).not.toContain("تصفّح الآن");
    expect(en).not.toMatch(/features-card__(title|action|icon)|Independent English summary|<img/);
    expect(en).toContain("features-card__category");
    expect(en).toContain('href="/en/features/feature-1"');
    const ar = renderFeatures("ar", baseBootstrap, features, [
      {
        ...directory,
        config: {
          ...(directory.config as JsonObject),
          showCardTitle: true,
          showCardCategory: false
        }
      }
    ]);
    expect(ar).not.toContain("Our directory");
    expect(ar).toContain("تصفّح الآن");
    expect(ar).toContain("features-card__title");
    expect(ar).not.toContain("features-card__category");
    const blank = {
      ...directory,
      config: { ...(directory.config as JsonObject), showCardCategory: false }
    };
    expect(renderFeatures("en", baseBootstrap, features, [blank])).not.toContain(
      'class="features-card"'
    );
  });

  it("keeps a linked empty category selected without adding it to the regular filters", () => {
    const empty = {
      ...categories[0]!,
      id: "empty",
      nameEn: "Empty category",
      nameAr: "تصنيف فارغ"
    };
    const featureCategories = [...categories, empty];
    for (const language of ["ar", "en"] as const) {
      const label = language === "ar" ? empty.nameAr : empty.nameEn;
      expect(
        renderFeatures(language, baseBootstrap, features, widgets, { featureCategories })
      ).not.toContain(label);
      const selected = renderFeatures(language, baseBootstrap, features, widgets, {
        featureCategories,
        selectedFeatureCategoryId: empty.id
      });
      expect(selected).toContain(label);
      expect(selected).toContain("features-listing__empty");
      expect(selected).not.toContain('class="features-card"');
    }
  });

  it("renders the shared display name, image and icon in both languages", () => {
    const feature = {
      ...features[0]!,
      nameAr: "عنوان البطاقة",
      nameEn: "Shared card title",
      imageMediaId: "card-image",
      iconMediaId: "card-icon"
    };
    const bootstrap: PublicBootstrap = {
      ...baseBootstrap,
      media: [
        {
          id: "card-image",
          altTextAr: "صورة الميزة",
          altTextEn: "Feature image",
          mimeType: "image/png",
          url: "https://cdn.example.test/feature-image.png",
          variants: []
        },
        {
          id: "card-icon",
          altTextAr: "",
          altTextEn: "",
          mimeType: "image/png",
          url: "https://cdn.example.test/feature-icon.png",
          variants: []
        }
      ]
    };
    for (const language of ["ar", "en"] as const) {
      const markup = renderFeatures(language, bootstrap, [feature]);
      expect(markup).toContain(language === "ar" ? feature.nameAr : feature.nameEn);
      expect(markup).toContain("https://cdn.example.test/feature-image.png");
      expect(markup).toContain("https://cdn.example.test/feature-icon.png");
      expect(markup).toMatch(
        /<img[^>]*sizes="42px"[^>]*src="https:\/\/cdn\.example\.test\/feature-icon\.png"/
      );
    }
  });

  it("renders the Figma hero, listing, and CTA composition with one H1", () => {
    const markup = renderFeatures("en");
    expect(markup.match(/class="section-shell features-index-section/g)).toHaveLength(3);
    expect(markup.match(/<h1/g)).toHaveLength(1);
    for (const preset of ["featuresIndexHero", "featuresIndexGrid", "featuresIndex"]) {
      expect(markup).toContain(`data-widget-preset="${preset}"`);
    }
  });

  it("keeps exactly twelve approved published cards in initial HTML with localized routes", () => {
    const markup = renderFeatures("en");
    expect(markup.match(/class="features-card"/g)).toHaveLength(12);
    expect(markup).toContain('href="/en/features/feature-1"');
    expect(markup).toContain('href="#features-widget-1-heading"');
    expect(markup).toContain('type="search"');
    expect(markup).not.toMatch(/Business Management|Custom Interface|Self-Hosting|TBD/);
    expect(markup).not.toContain("Home-only legacy feature");
  });

  it("prefers record CTA labels, falls back to the widget label, and omits unlabeled actions", () => {
    const recordLabels = features.map((feature, index) => ({
      ...feature,
      ctaLabelEn: index === 0 ? "See capability" : null
    }));
    const overridden = renderFeatures("en", baseBootstrap, recordLabels);
    expect(overridden).toContain("See capability");
    expect(overridden).toContain("Learn More");

    const noSharedLabel = widgets.map((widget) =>
      widget.widgetDefinition?.key === "feature_listing"
        ? {
            ...widget,
            contentAr: { ...(widget.contentAr as JsonObject), learnMoreLabel: "" },
            contentEn: { ...(widget.contentEn as JsonObject), learnMoreLabel: "" }
          }
        : widget
    );
    const omitted = renderFeatures(
      "en",
      baseBootstrap,
      features.map((feature) => ({ ...feature, ctaLabelAr: null, ctaLabelEn: null })),
      noSharedLabel
    );
    expect(omitted).not.toContain("features-card__action");
    expect(omitted).not.toContain("Learn More");
  });

  it("renders All plus the seven configured category filters", () => {
    const markup = renderFeatures("en");
    expect(markup.match(/class="features-filter__chip"/g)).toHaveLength(8);
    expect(markup).toContain('data-features-filter-enhanced="false"');
    expect(markup).toContain(">All</button>");
    expect(markup).toContain(">Administration</button>");
    expect(markup).toContain("Roles &amp; Permissions");
  });

  it("renders independently authored Arabic content and RTL-safe labels", () => {
    const markup = renderFeatures("ar");
    expect(markup).toContain("كل ما يحتاجه فريقك");
    expect(markup).toContain("مساحات عمل مخصصة");
    expect(markup).toContain("تصفية حسب التصنيف:");
    expect(markup).not.toContain("English hero description");
    expect(markup).toContain('href="/features/feature-1"');
  });

  it("shows CMS-labelled unavailable CTAs as disabled controls", () => {
    const markup = renderFeatures("en", { ...baseBootstrap, externalLinks: [] });
    expect(markup).toContain('aria-disabled="true"');
    expect(markup).toContain("Start Free Trial");
    expect(markup).not.toContain('href="#"');
    expect(markup).toContain('href="/en/contact-us"');
  });

  it("uses logical responsive CSS with reduced-motion and approved grid breakpoints", () => {
    expect(css).toContain("@media (min-width: 600px)");
    expect(css).toContain("@media (min-width: 840px)");
    expect(css).toContain("@media (min-width: 1600px)");
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
    expect(css).toContain("repeat(var(--directory-columns, 1), minmax(0, 1fr))");
    for (const count of [2, 3, 4]) expect(css).toContain(`--directory-columns: ${count}`);
    expect(css).toContain("font-size: clamp(2rem, 3.55vi, 3.65rem)");
    expect(css).toContain("scroll-margin-block-start");
    expect(css).not.toMatch(/\b(left|right):/);
  });

  it("uses adaptive semantic card, chip, focus, empty, and CTA colors", () => {
    expect(css).toContain("--features-card-border: var(--color-line)");
    expect(css).toContain("background: var(--color-surface-elevated)");
    expect(css).toContain("--card-light-glow");
    expect(css).toContain("mask-composite: exclude");
    expect(css).toContain("--band-ink: var(--color-on-dark)");
    expect(css).toContain("color: var(--color-on-brand)");
    expect(css).toContain("outline: 3px solid var(--color-focus-ring)");
    expect(css).toContain("--features-tint: color-mix(in srgb, var(--color-primary)");
    expect(css).toContain("color: var(--color-text-primary)");
  });
});
