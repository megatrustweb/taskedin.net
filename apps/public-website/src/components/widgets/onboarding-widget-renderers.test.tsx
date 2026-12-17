import { defaultPublicHeaderConfig, defaultPublicTheme } from "@taskedin/shared-types-validation";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it } from "vitest";

import type {
  JsonObject,
  PublicBootstrap,
  PublicCollections,
  PublicOnboardingCategory,
  PublicOnboardingTutorial,
  PublicPage,
  PublicPageWidget,
  SupportedLanguage
} from "../../lib/types";
import { PublicPageRenderer } from "../public-page-renderer";
import {
  filterOnboardingTutorials,
  type OnboardingTutorialViewModel
} from "../interaction/onboarding-library.client";
import { preloadOnboardingLibraryIsland } from "../interaction/onboarding-library-island.client";

beforeAll(async () => {
  await preloadOnboardingLibraryIsland();
});

const categories: PublicOnboardingCategory[] = [
  ["getting-started", "البدء", "Getting Started"],
  ["tasks", "المهام", "Tasks"],
  ["projects", "المشروعات", "Projects & Workspaces"],
  ["meetings", "الاجتماعات", "Meetings"],
  ["reports", "التقارير", "Reports & Dashboards"],
  ["performance", "أداء الفريق", "Team Performance"],
  ["administration", "الإدارة", "Administration"]
].map(([key, nameAr, nameEn], ordering) => ({
  id: `category-${ordering + 1}`,
  key: key!,
  nameAr: nameAr!,
  nameEn: nameEn!,
  ordering
}));

function tutorial(
  index: number,
  options: { featured?: boolean; category?: PublicOnboardingCategory } = {}
): PublicOnboardingTutorial {
  return {
    category: options.category ?? categories[index % categories.length]!,
    descriptionAr: `وصف عربي مستقل للدرس ${index + 1}`,
    descriptionEn: `Independent English tutorial description ${index + 1}`,
    ctaLabelAr: null,
    ctaLabelEn: null,
    durationSeconds: 180 + index * 30,
    id: `tutorial-${index + 1}`,
    isFeatured: Boolean(options.featured),
    ordering: index,
    thumbnailMediaId: null,
    titleAr: options.featured ? "مقدمة إلى Taskedin" : `درس عربي ${index + 1}`,
    titleEn: options.featured ? "Introduction to Taskedin" : `English Tutorial ${index + 1}`,
    uploadedMediaId: null,
    videoSourceUrl: index === 1 ? "https://example.test/tutorial" : null
  };
}

const onboardingItems = [
  tutorial(0, { featured: true, category: categories[0] }),
  ...Array.from({ length: 8 }, (_, index) => tutorial(index + 1))
];

const bootstrap: PublicBootstrap = {
  defaultLanguage: "en",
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
  featureCategories: [],
  features: [],
  media: [],
  onboarding: { categories, items: onboardingItems, media: [] },
  pricing: { comparisonRows: [], media: [], modules: [], plans: [] },
  requestTypes: []
};

function widget(
  key: "inner_hero" | "cards_grid" | "onboarding_videos" | "cta_banner",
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
    id: `onboarding-widget-${ordering}`,
    ordering,
    widgetDefinition: { id: `definition-${key}`, key, nameAr: "قسم", nameEn: "Section" }
  };
}

const learningCardsEn = Array.from({ length: 5 }, (_, index) => ({
  description: `Learning step description ${index + 1}`,
  id: `step-${index + 1}`,
  title: `Learning Step ${index + 1}`
}));
const learningCardsAr = Array.from({ length: 5 }, (_, index) => ({
  description: `وصف خطوة التعلم ${index + 1}`,
  id: `step-${index + 1}`,
  title: `خطوة التعلم ${index + 1}`
}));

const widgets = [
  widget(
    "inner_hero",
    "onboardingHero",
    0,
    {
      description: "English onboarding hero description",
      eyebrow: "Onboarding",
      primaryCtaLabel: "Browse Tutorials",
      secondaryCtaLabel: "Contact Support",
      title: "Get Started with Taskedin"
    },
    {
      description: "وصف عربي مستقل لدليل الاستخدام",
      eyebrow: "دليل الاستخدام",
      primaryCtaLabel: "تصفح الدروس",
      secondaryCtaLabel: "تواصل مع الدعم",
      title: "ابدأ استخدام Taskedin"
    },
    {
      primaryCtaLink: "/onboarding#onboarding-tutorials",
      secondaryCtaExternalLinkKey: "app_support_form"
    }
  ),
  widget(
    "cards_grid",
    "onboardingLearningPath",
    1,
    { cards: learningCardsEn, description: "Follow the steps.", title: "Your Learning Path" },
    { cards: learningCardsAr, description: "اتبع الخطوات.", title: "مسار التعلّم" }
  ),
  widget(
    "onboarding_videos",
    "onboardingLibrary",
    2,
    {
      allLabel: "All",
      countLabel: "tutorials",
      emptyCollectionLabel: "No tutorials yet.",
      featuredLabel: "Featured Tutorial",
      noResultsLabel: "No matching tutorials.",
      searchLabel: "Search tutorials",
      tutorialsTitle: "All Tutorials",
      unavailableVideoLabel: "Video coming soon",
      watchLabel: "Watch Tutorial"
    },
    {
      allLabel: "الكل",
      countLabel: "دروس",
      emptyCollectionLabel: "لا توجد دروس.",
      featuredLabel: "درس مميز",
      noResultsLabel: "لا توجد نتائج.",
      searchLabel: "ابحث في الدروس",
      tutorialsTitle: "كل الدروس",
      unavailableVideoLabel: "الفيديو قريبًا",
      watchLabel: "شاهد الدرس"
    },
    { searchEnabled: true }
  ),
  widget(
    "cta_banner",
    "onboardingCta",
    3,
    {
      description: "English CTA description",
      primaryCtaLabel: "Start Free Trial",
      secondaryCtaLabel: "Explore Features",
      title: "Ready to See Taskedin in Action?"
    },
    {
      description: "وصف عربي للدعوة",
      primaryCtaLabel: "ابدأ التجربة المجانية",
      secondaryCtaLabel: "استكشف المميزات",
      title: "هل أنت مستعد لرؤية Taskedin أثناء العمل؟"
    },
    { primaryCtaExternalLinkKey: "free_trial", secondaryCtaLink: "/features" }
  )
];

function renderOnboarding(
  language: SupportedLanguage,
  sourceBootstrap = bootstrap,
  sourceCollections: PublicCollections = collections,
  sourceWidgets: PublicPageWidget[] = widgets
) {
  const page: PublicPage = {
    id: "onboarding-page",
    slugAr: "onboarding",
    slugEn: "onboarding",
    titleAr: "دليل الاستخدام",
    titleEn: "Onboarding",
    widgets: sourceWidgets
  };
  return renderToStaticMarkup(
    <PublicPageRenderer
      bootstrap={sourceBootstrap}
      collections={sourceCollections}
      language={language}
      page={page}
    />
  );
}

const onboardingStyles = ["onboarding.css", "onboarding-library.css", "onboarding-posters.css"]
  .map((file) => readFileSync(new URL("../../styles/" + file, import.meta.url), "utf8"))
  .join("\n");
describe("Onboarding widget renderers", () => {
  it("renders the four-section Figma composition with one H1", () => {
    const markup = renderOnboarding("en");
    expect(markup.match(/class="section-shell onboarding-section/g)).toHaveLength(4);
    expect(markup.match(/<h1/g)).toHaveLength(1);
    for (const preset of [
      "onboardingHero",
      "onboardingLearningPath",
      "onboardingLibrary",
      "onboardingCta"
    ]) {
      expect(markup).toContain(`data-widget-preset="${preset}"`);
    }
  });

  it("honors explicit background overrides and keeps the other blocks' own defaults", () => {
    const markup = renderOnboarding("en");
    expect(markup).toContain('data-layer="gridDots"');
    expect(markup).toContain('data-layer="halo"');
    expect(markup).toContain('data-layer="mesh"');
    expect(markup).toContain('class="onboarding-hero-placeholder"');
    expect(markup).toContain('href="/backgrounds/onboarding-guide.svg"');
    const customized = widgets.map((block, index) =>
      index === 0
        ? {
            ...block,
            config: {
              ...(block.config as JsonObject),
              sectionBackground: {
                fill: { type: "solid", color: "#f1eefe" },
                decorations: []
              }
            }
          }
        : block
    );
    const custom = renderOnboarding("en", bootstrap, collections, customized);
    expect(custom).toContain('data-section-fill="solid"');
    expect(custom).toContain("#f1eefe");
    expect(custom).not.toContain('data-layer="gridDots"');
    expect(custom).toContain('data-layer="mesh"');
  });

  it("keeps the featured tutorial and all eight regular tutorials in initial HTML", () => {
    const markup = renderOnboarding("en");
    expect(markup).toContain('data-onboarding-enhanced="false"');
    expect(markup).toContain("Introduction to Taskedin");
    expect(markup.match(/class="onboarding-tutorial-card"/g)).toHaveLength(8);
    expect(markup.match(/aria-pressed=/g)).toHaveLength(8);
    expect(markup).toContain("English Tutorial 9");
    expect(markup).toContain('target="_blank"');
    expect(markup).not.toContain('href="#"');
  });

  it("renders independently authored Arabic content without leaking English copy", () => {
    const markup = renderOnboarding("ar");
    expect(markup).toContain("ابدأ استخدام Taskedin");
    expect(markup).toContain("مقدمة إلى Taskedin");
    expect(markup).toContain("خطوة التعلم 5");
    expect(markup).toContain("كل الدروس");
    expect(markup).not.toContain("English onboarding hero description");
    expect(markup).toContain('href="/ar/features"');
  });

  it("prefers tutorial CTA labels, falls back to the widget label, and omits incomplete actions", () => {
    const labelledItems = onboardingItems.map((item, index) => ({
      ...item,
      ctaLabelEn: index === 1 ? "Play walkthrough" : null
    }));
    const overridden = renderOnboarding("en", bootstrap, {
      ...collections,
      onboarding: { ...collections.onboarding, items: labelledItems }
    });
    expect(overridden).toContain("Play walkthrough");

    const fallback = renderOnboarding("en");
    expect(fallback).toContain("Watch Tutorial");

    const noSharedLabel = widgets.map((widget) =>
      widget.widgetDefinition?.key === "onboarding_videos"
        ? {
            ...widget,
            contentAr: { ...(widget.contentAr as JsonObject), watchLabel: "" },
            contentEn: { ...(widget.contentEn as JsonObject), watchLabel: "" }
          }
        : widget
    );
    const omitted = renderOnboarding("en", bootstrap, collections, noSharedLabel);
    expect(omitted).not.toContain('class="onboarding-tutorial__action"');
    expect(omitted).not.toContain('class="onboarding-tutorial__play"');

    const unavailableItems = onboardingItems.map((item, index) =>
      index === 1 ? { ...item, ctaLabelEn: "Play walkthrough", videoSourceUrl: null } : item
    );
    const unavailable = renderOnboarding("en", bootstrap, {
      ...collections,
      onboarding: { ...collections.onboarding, items: unavailableItems }
    });
    expect(unavailable).not.toContain('href="https://example.test/tutorial"');
  });

  it("shows unavailable CMS-labelled video and CTA controls without unsafe fallback URLs", () => {
    const markup = renderOnboarding("en", { ...bootstrap, externalLinks: [] });
    expect(markup).toContain("Video coming soon");
    expect(markup).toContain('aria-disabled="true"');
    expect(markup).toContain('href="/features"');
    expect(markup).not.toContain('href="#"');
  });

  it("filters by category and search through one deterministic client-side model", () => {
    const models: OnboardingTutorialViewModel[] = [
      {
        actionLabel: "",
        category: { id: "tasks", key: "tasks", label: "Tasks" },
        description: "Assign an owner",
        durationSeconds: null,
        href: null,
        id: "one",
        thumbnail: null,
        title: "Create a task"
      },
      {
        actionLabel: "",
        category: { id: "meetings", key: "meetings", label: "Meetings" },
        description: "Record decisions",
        durationSeconds: null,
        href: null,
        id: "two",
        thumbnail: null,
        title: "Document meetings"
      }
    ];
    expect(filterOnboardingTutorials(models, "tasks", "owner", "en").map(({ id }) => id)).toEqual([
      "one"
    ]);
    expect(filterOnboardingTutorials(models, "tasks", "decisions", "en")).toEqual([]);
  });

  it("uses all Material 3 boundaries, logical positioning, and reduced-motion fallback", () => {
    const css = onboardingStyles;
    expect(css).toContain("@media (max-width: 599px)");
    expect(css).toContain("@media (min-width: 600px) and (max-width: 839px)");
    expect(css).toContain("@media (max-width: 1199px)");
    expect(css).toContain("@media (min-width: 1200px)");
    expect(css).toContain("@media (min-width: 1600px)");
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
    expect(css).toContain("grid-template-columns: repeat(4, minmax(0, 1fr))");
    expect(css).toContain("inset-inline-start");
    expect(css).not.toMatch(/\b(left|right):/);
  });

  it("uses adaptive semantic surfaces for controls, tutorials, and media fallbacks", () => {
    const css = onboardingStyles;
    expect(css).toContain("--onboarding-border: var(--color-line)");
    expect(css).toContain('html[data-public-color-scheme="dark"] .onboarding-section');
    expect(css).toContain('html[data-public-color-scheme="system"] .onboarding-section');
    expect(css).toContain("background: var(--color-surface-elevated)");
    expect(css).toContain("box-shadow: var(--shadow-card)");
    expect(css).toContain("outline: 3px solid var(--color-focus-ring)");
  });
});
