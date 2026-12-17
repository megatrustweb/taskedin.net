import { defaultPublicHeaderConfig, defaultPublicTheme } from "@taskedin/shared-types-validation";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type {
  JsonObject,
  PublicBootstrap,
  PublicCollections,
  PublicFaqItem,
  PublicPage,
  PublicPageWidget,
  SupportedLanguage
} from "../../lib/types";
import { PublicPageRenderer } from "../public-page-renderer";
import {
  filterFaqDirectoryItems,
  type FaqDirectoryItemViewModel
} from "../interaction/faq-directory.client";

const faqStyles = ["faqs.css", "faqs-directory.css", "faqs-resources.css"]
  .map((name) => readFileSync(new URL(`../../styles/${name}`, import.meta.url), "utf8"))
  .join("\n");

const productCategory = {
  id: "faq-category-product",
  key: "product",
  nameAr: "المنتج",
  nameEn: "Product",
  ordering: 0
};
const pricingCategory = {
  id: "faq-category-pricing",
  key: "pricing",
  nameAr: "الأسعار",
  nameEn: "Pricing",
  ordering: 1
};

const faqs: PublicFaqItem[] = [
  {
    answerAr: "<p>Taskedin ينظم العمل اليومي.</p>",
    answerEn: "<p>Taskedin organizes daily work.</p>",
    category: productCategory,
    categoryKey: "product",
    id: "faq-product",
    ordering: 0,
    questionAr: "ما هو Taskedin؟",
    questionEn: "What is Taskedin?",
    relatedAction: {
      kind: "internal",
      labelAr: "استكشف المميزات",
      labelEn: "Explore features",
      page: {
        id: "features-page",
        parent: null,
        slugAr: "features",
        slugEn: "features",
        titleAr: "المميزات",
        titleEn: "Features"
      }
    },
    showOnHome: true
  },
  {
    answerAr: "<p>تُدار الباقات من نظام المحتوى.</p>",
    answerEn: "<p>Plans are managed in the CMS.</p>",
    category: pricingCategory,
    categoryKey: "pricing",
    id: "faq-pricing",
    ordering: 1,
    questionAr: "كيف تعمل الأسعار؟",
    questionEn: "How does pricing work?",
    relatedAction: {
      externalLinkKey: "support_docs",
      kind: "external",
      labelAr: "اقرأ دليل الدعم",
      labelEn: "Read support guidance"
    },
    showOnHome: false
  },
  {
    answerAr: '<p>إجابة آمنة.</p><script>alert("x")</script>',
    answerEn: '<p>A safe answer.</p><script>alert("x")</script>',
    category: productCategory,
    categoryKey: "product",
    id: "faq-safe",
    ordering: 2,
    questionAr: "هل المحتوى آمن؟",
    questionEn: "Is the content safe?",
    relatedAction: null,
    showOnHome: false
  }
];

const bootstrap: PublicBootstrap = {
  defaultLanguage: "en",
  externalLinks: [
    {
      id: "support-docs",
      key: "support_docs",
      labelAr: "الدعم",
      labelEn: "Support",
      openInNewTab: true,
      url: "https://example.test/support",
      visibleInAr: true,
      visibleInEn: true
    },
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
  faqs,
  featureCategories: [],
  features: [],
  media: [],
  onboarding: { categories: [], items: [], media: [] },
  pricing: { comparisonRows: [], media: [], modules: [], plans: [] },
  requestTypes: []
};

function widget(
  key: "inner_hero" | "faq_accordion" | "cards_grid" | "cta_banner",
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
    id: `faqs-widget-${ordering}`,
    ordering,
    widgetDefinition: { id: `definition-${key}`, key, nameAr: "قسم", nameEn: "Section" }
  };
}

const cardsEn = [
  ["features", "grid", "Explore Features", "See every capability.", "View features", "/features"],
  ["pricing", "tag", "View Pricing", "Compare managed plans.", "View pricing", "/pricing"],
  [
    "onboarding",
    "play",
    "Watch Onboarding",
    "Learn the basics.",
    "Browse tutorials",
    "/onboarding"
  ],
  ["support", "message", "Contact Support", "Ask for help.", "Contact us", "/contact-us"]
].map(([id, iconKey, title, description, actionLabel, actionLink]) => ({
  actionLabel,
  actionLink,
  description,
  iconKey,
  id,
  title
}));
const cardsAr = cardsEn.map((card, index) => ({
  ...card,
  actionLabel: `إجراء ${index + 1}`,
  description: `وصف عربي ${index + 1}`,
  title: `بطاقة عربية ${index + 1}`
}));

const widgets = [
  widget(
    "inner_hero",
    "faqsHero",
    0,
    {
      description: "Find practical product answers.",
      eyebrow: "Help Center",
      secondaryCtaLabel: "Contact Support",
      title: "Answers to Your Taskedin Questions",
      visualRowOne: "Tasks & Workspaces",
      visualRowThree: "Reports & Dashboards",
      visualRowTwo: "Meetings & Decisions",
      visualStatus: "Live overview",
      visualTitle: "Taskedin Dashboard"
    },
    {
      description: "اعثر على إجابات عملية.",
      eyebrow: "مركز المساعدة",
      secondaryCtaLabel: "تواصل مع الدعم",
      title: "إجابات عن أسئلتك حول Taskedin",
      visualRowOne: "المهام ومساحات العمل",
      visualRowThree: "التقارير ولوحات المعلومات",
      visualRowTwo: "الاجتماعات والقرارات",
      visualStatus: "نظرة مباشرة",
      visualTitle: "لوحة معلومات Taskedin"
    },
    { secondaryCtaLink: "/contact-us" }
  ),
  widget(
    "faq_accordion",
    "faqsDirectory",
    1,
    {
      allLabel: "All",
      clearLabel: "Clear search",
      description: "Search or filter every answer.",
      emptyDescription: "Please check later.",
      emptyTitle: "No FAQs yet",
      eyebrow: "Frequently Asked Questions",
      noResultsDescription: "Try another search.",
      noResultsTitle: "No matching questions",
      relatedLabel: "Related",
      resultLabel: "questions",
      searchLabel: "Search questions and answers",
      title: "Everything You Need to Know"
    },
    {
      allLabel: "الكل",
      clearLabel: "مسح البحث",
      description: "ابحث أو صفِّ جميع الإجابات.",
      emptyDescription: "يرجى المحاولة لاحقًا.",
      emptyTitle: "لا توجد أسئلة",
      eyebrow: "الأسئلة الشائعة",
      noResultsDescription: "جرّب بحثًا آخر.",
      noResultsTitle: "لا توجد أسئلة مطابقة",
      relatedLabel: "ذو صلة",
      resultLabel: "أسئلة",
      searchLabel: "ابحث في الأسئلة والإجابات",
      title: "كل ما تحتاج إلى معرفته"
    },
    { categoriesEnabled: true, initialExpandedCount: 2, searchEnabled: true }
  ),
  widget(
    "cards_grid",
    "faqsNextSteps",
    2,
    {
      cards: cardsEn,
      description: "Continue with useful resources.",
      eyebrow: "Helpful Next Steps",
      title: "Still Looking for an Answer?"
    },
    {
      cards: cardsAr,
      description: "تابع إلى موارد مفيدة.",
      eyebrow: "خطوات مفيدة تالية",
      title: "ما زلت تبحث عن إجابة؟"
    }
  ),
  widget(
    "cta_banner",
    "faqsCta",
    3,
    {
      description: "Start a free trial or contact the team.",
      primaryCtaLabel: "Start Free Trial",
      secondaryCtaLabel: "Contact Support",
      title: "Ready to Put Clearer Work into Practice?"
    },
    {
      description: "ابدأ تجربة مجانية أو تواصل مع الفريق.",
      primaryCtaLabel: "ابدأ التجربة المجانية",
      secondaryCtaLabel: "تواصل مع الدعم",
      title: "هل أنت مستعد لتطبيق عمل أكثر وضوحًا؟"
    },
    { primaryCtaExternalLinkKey: "free_trial", secondaryCtaLink: "/contact-us" }
  )
];

function renderFaqs(
  language: SupportedLanguage,
  sourceBootstrap = bootstrap,
  sourceWidgets = widgets
) {
  const page: PublicPage = {
    id: "faqs-page",
    slugAr: "faqs",
    slugEn: "faqs",
    titleAr: "الأسئلة الشائعة",
    titleEn: "FAQs",
    widgets: sourceWidgets
  };
  return renderToStaticMarkup(
    <PublicPageRenderer
      bootstrap={sourceBootstrap}
      collections={collections}
      language={language}
      page={page}
    />
  );
}

describe("FAQs widget renderers", () => {
  it("resolves managed next-step Page and External Link destinations", () => {
    const managed = widget(
      "cards_grid",
      "faqsNextSteps",
      0,
      {
        cards: [
          {
            actionLabel: "Open features",
            actionPageId: "features-page",
            iconKey: "grid",
            id: "features",
            title: "Features"
          },
          {
            actionExternalLinkKey: "free_trial",
            actionLabel: "Try now",
            iconKey: "tag",
            id: "trial",
            title: "Trial"
          }
        ],
        title: "Next steps"
      },
      { cards: [], title: "الخطوات التالية" }
    );
    const markup = renderFaqs(
      "en",
      {
        ...bootstrap,
        routeCatalogue: [
          { id: "features-page", parentId: null, slugAr: "features", slugEn: "features" }
        ]
      },
      [managed]
    );

    expect(markup).toContain('href="/features"');
    expect(markup).toContain('href="https://example.test/free-trial"');
    expect(markup).not.toContain('href="#"');
  });
  it("renders the four-section Figma composition with one H1", () => {
    const markup = renderFaqs("en");
    expect(markup.match(/class="section-shell faqs-section/g)).toHaveLength(4);
    expect(markup.match(/<h1/g)).toHaveLength(1);
    for (const preset of ["faqsHero", "faqsDirectory", "faqsNextSteps", "faqsCta"]) {
      expect(markup).toContain(`data-widget-preset="${preset}"`);
    }
    expect(markup.match(/class="faqs-next-step-card"/g)).toHaveLength(4);
    expect(markup).toContain('id="faqs-widget-1-search"');
    expect(markup).toContain('for="faqs-widget-1-search"');
  });

  it("keeps all published answers readable in initial HTML and sanitizes rich text", () => {
    const markup = renderFaqs("en");
    expect(markup.match(/class="faqs-directory-item"/g)).toHaveLength(3);
    expect(markup.match(/role="region"/g)).toHaveLength(3);
    expect(markup).toContain("Taskedin organizes daily work.");
    expect(markup).toContain("A safe answer.");
    expect(markup).not.toContain("<script");
    expect(markup).not.toContain('hidden=""');
  });

  it("renders localized internal and approved external related actions", () => {
    const english = renderFaqs("en");
    const arabic = renderFaqs("ar");
    expect(english).toContain('href="/features"');
    expect(english).toContain('href="https://example.test/support"');
    expect(english).toContain('target="_blank"');
    expect(arabic).toContain('href="/ar/features"');
    expect(arabic).toContain("إجابات عن أسئلتك حول Taskedin");
    expect(arabic).not.toContain("Find practical product answers.");
  });

  it("omits unavailable external related actions and never invents fallback URLs", () => {
    const markup = renderFaqs("en", {
      ...bootstrap,
      externalLinks: bootstrap.externalLinks.filter((link) => link.key !== "support_docs")
    });
    expect(markup).not.toContain("Read support guidance");
    expect(markup).not.toContain('href="#"');
  });

  it("filters questions by category and localized search text", () => {
    const models: FaqDirectoryItemViewModel[] = faqs.map((faq) => ({
      answer: faq.answerEn,
      category: faq.category
        ? {
            id: faq.category.id,
            key: faq.category.key,
            label: faq.category.nameEn,
            ordering: faq.category.ordering
          }
        : null,
      id: faq.id,
      question: faq.questionEn,
      relatedAction: null
    }));
    expect(filterFaqDirectoryItems(models, "pricing", "", "en").map((faq) => faq.id)).toEqual([
      "faq-pricing"
    ]);
    expect(filterFaqDirectoryItems(models, "", "daily work", "en").map((faq) => faq.id)).toEqual([
      "faq-product"
    ]);
  });

  it("finds Arabic questions and answers regardless of vowel marks, spacing and alef variants", () => {
    const items: FaqDirectoryItemViewModel[] = [
      {
        id: "workspace",
        question: "كيف أُنشئ مهمة؟",
        answer: "<p>حدّد تاريخ التسليم.</p>",
        relatedAction: null,
        category: null
      }
    ];
    expect(filterFaqDirectoryItems(items, "", "انشئ   مهمة", "ar")).toEqual(items);
    expect(filterFaqDirectoryItems(items, "", "حدد تاريخ", "ar")).toEqual(items);
    expect(filterFaqDirectoryItems(items, "reports", "حدد تاريخ", "ar")).toEqual([]);
  });

  it("uses shared FAQ artwork unless explicitly disabled in the section", () => {
    const hero = widgets[0]!;
    expect(renderFaqs("en", bootstrap, [hero])).toContain('data-layer="gridDots"');
    const override = renderFaqs("ar", bootstrap, [
      {
        ...hero,
        config: {
          ...(hero.config as JsonObject),
          sectionBackground: { fill: { type: "solid", color: "#f2ecfa" }, decorations: [] }
        }
      }
    ]);
    expect(override).not.toContain('data-layer="gridDots"');
    expect(override).toContain("#f2ecfa");
  });

  it("defines the Material 3 window boundaries and reduced-motion fallback in FAQ CSS", () => {
    const css = faqStyles;
    expect(css).toContain("@media (max-width: 599px)");
    expect(css).toContain("@media (max-width: 839px)");
    expect(css).toContain("@media (max-width: 1199px)");
    expect(css).toContain("@media (min-width: 1200px)");
    expect(css).toContain("@media (min-width: 1600px)");
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
  });

  it("keeps directory controls, accordion states, and related cards semantic in dark mode", () => {
    const css = faqStyles;
    expect(css).toContain("--faqs-border: var(--color-line)");
    expect(css).toContain('html[data-public-color-scheme="dark"] .faqs-section');
    expect(css).toContain('html[data-public-color-scheme="system"] .faqs-section');
    expect(css).toContain("background: var(--color-surface-elevated)");
    expect(css).toContain("box-shadow: var(--shadow-card)");
    expect(css).toContain("outline: 3px solid var(--color-focus-ring)");
  });
});
