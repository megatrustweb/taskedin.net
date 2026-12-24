import { defaultPublicHeaderConfig, defaultPublicTheme } from "@taskedin/shared-types-validation";
import type { JsonObject, PublicBootstrap, PublicCollections, PublicPage } from "../../lib/types";

export const bootstrap: PublicBootstrap = {
  defaultLanguage: "ar",
  externalLinks: [
    {
      id: "subscription",
      key: "subscription",
      labelAr: "الاشتراك",
      labelEn: "Subscription",
      openInNewTab: true,
      url: "https://example.test/subscribe"
    },
    {
      id: "free-trial",
      key: "free_trial",
      labelAr: "التجربة المجانية",
      labelEn: "Free trial",
      url: "https://example.test/trial"
    }
  ],
  footer: [],
  header: defaultPublicHeaderConfig,
  media: [
    {
      altTextAr: "أيقونة المهام",
      altTextEn: "Tasks icon",
      height: 64,
      id: "tasks-icon",
      mimeType: "image/png",
      url: "https://cdn.example.test/tasks.png",
      variants: [],
      width: 64
    }
  ],
  navigation: [],
  contactPageId: "contact",
  routeCatalogue: [
    { id: "contact", parentId: "team", slugAr: "تواصل", slugEn: "get-in-touch" },
    { id: "team", parentId: null, slugAr: "فريق", slugEn: "team" }
  ],
  theme: defaultPublicTheme,
  validationIssues: []
};

export function plan(key: string, ordering: number, popular = false) {
  return {
    ctaExternalLinkKey: "subscription",
    ctaLabelAr: "اختر الباقة",
    ctaLabelEn: "Choose plan",
    currency: "USD",
    descriptionAr: `وصف ${key}`,
    descriptionEn: `${key} description`,
    details: {
      version: 1 as const,
      features: [{ ar: `ميزة ${key}`, en: `${key} feature` }],
      limits: []
    },
    id: `plan-${key}`,
    isMostPopular: popular,
    key,
    monthlyPrice: ordering === 2 ? null : ordering === 0 ? 0 : 10,
    pricingType: "FIXED" as const,
    monthlyPriceBeforeDiscount: ordering === 1 ? 20 : null,
    modules: [
      {
        iconMediaId: "tasks-icon",
        id: `module-${key}`,
        nameAr: "المهام",
        nameEn: "Tasks",
        ordering: 0,
        tooltipAr: null,
        tooltipEn: "Plan module"
      }
    ],
    nameAr: `الباقة ${ordering + 1}`,
    nameEn: `Plan ${ordering + 1}`,
    ordering,
    yearlyPrice: ordering === 2 ? null : ordering === 0 ? 0 : 100,
    yearlyPriceBeforeDiscount: ordering === 1 ? 200 : null
  };
}

export const plans = [plan("starter", 0), plan("growth", 1, true), plan("enterprise", 2)];

export const collections: PublicCollections = {
  blogPosts: [],
  faqs: [
    {
      answerAr: "إجابة الأسعار",
      answerEn: "Pricing answer",
      categoryKey: "pricing",
      id: "pricing-faq",
      questionAr: "سؤال الأسعار",
      questionEn: "Pricing question",
      showOnHome: false
    },
    {
      answerAr: "إجابة أخرى",
      answerEn: "Other answer",
      categoryKey: "general",
      id: "other-faq",
      questionAr: "سؤال آخر",
      questionEn: "Other question",
      showOnHome: false
    }
  ],
  featureCategories: [],
  features: [],
  media: [],
  onboarding: { categories: [], items: [], media: [] },
  pricing: {
    comparisonRows: [
      {
        id: "comparison-row",
        labelAr: "إدارة المهام",
        labelEn: "Task management",
        ordering: 0,
        values: {
          version: 1,
          group: { key: "core", labelAr: "أساسي", labelEn: "Core", ordering: 0 },
          tooltipAr: "توضيح",
          tooltipEn: "Explanation",
          cells: {
            starter: { kind: "included" },
            growth: { kind: "number", value: 20, suffixAr: "مستخدم", suffixEn: "users" },
            enterprise: { kind: "missing" }
          }
        }
      }
    ],
    media: [],
    modules: [],
    plans
  },
  requestTypes: []
};

const widgets: Array<{
  key: string;
  preset: string;
  contentEn: JsonObject;
  contentAr: JsonObject;
  config?: JsonObject;
}> = [
  {
    key: "inner_hero",
    preset: "pricingHero",
    contentEn: { eyebrow: "Pricing", title: "Choose your plan", description: "Compare clearly" },
    contentAr: { eyebrow: "الأسعار", title: "اختر باقتك", description: "قارن بوضوح" }
  },
  {
    key: "pricing_plans",
    preset: "pricingPlans",
    contentEn: {
      title: "Plans",
      monthlyLabel: "Monthly",
      yearlyLabel: "Yearly",
      popularLabel: "Most popular",
      missingPriceLabel: "Contact us",
      monthlyPeriodLabel: "/ month",
      yearlyPeriodLabel: "/ year",
      featuresLabel: "Features",
      modulesLabel: "Modules"
    },
    contentAr: {
      title: "الباقات",
      monthlyLabel: "شهريًا",
      yearlyLabel: "سنويًا",
      popularLabel: "الأكثر شيوعًا",
      missingPriceLabel: "تواصل معنا",
      monthlyPeriodLabel: "/ شهر",
      yearlyPeriodLabel: "/ سنة",
      featuresLabel: "المميزات",
      modulesLabel: "الوحدات"
    }
  },
  {
    key: "comparison_table",
    preset: "pricingComparison",
    contentEn: {
      title: "Compare",
      actionRowLabel: "Next step",
      featureColumnLabel: "Feature",
      missingValueLabel: "Not available",
      scrollInstruction: "Scroll to compare"
    },
    contentAr: {
      title: "قارن",
      featureColumnLabel: "الميزة",
      missingValueLabel: "قيد الاعتماد",
      scrollInstruction: "مرر للمقارنة"
    }
  },
  {
    key: "how_it_works",
    preset: "pricingExplainer",
    contentEn: {
      title: "How it works",
      steps: [{ id: "compare", title: "Compare plans", description: "Review every value" }]
    },
    contentAr: {
      title: "كيف تبدأ",
      steps: [{ id: "compare", title: "قارن الباقات", description: "راجع كل قيمة" }]
    }
  },
  {
    key: "faq_accordion",
    preset: "pricingFaq",
    contentEn: { title: "Pricing FAQ" },
    contentAr: { title: "أسئلة الأسعار" },
    config: { categoryKey: "pricing", initialExpandedIndex: 0 }
  },
  {
    key: "cta_banner",
    preset: "pricingCta",
    contentEn: {
      title: "Ready to start?",
      primaryCtaLabel: "Start Free Trial",
      secondaryCtaLabel: "Contact Us"
    },
    contentAr: {
      title: "هل أنت جاهز؟",
      primaryCtaLabel: "ابدأ التجربة المجانية",
      secondaryCtaLabel: "تواصل معنا"
    },
    config: { primaryCtaExternalLinkKey: "free_trial", secondaryCtaLink: "/contact-us" }
  }
];

export function page(): PublicPage {
  return {
    id: "pricing-page",
    slugAr: "pricing",
    slugEn: "pricing",
    titleAr: "الأسعار",
    titleEn: "Pricing",
    widgets: widgets.map((widget, index) => ({
      config: {
        ...(widget.config ?? {}),
        presentation: { preset: widget.preset, widgetKey: widget.key }
      },
      contentAr: widget.contentAr,
      contentEn: widget.contentEn,
      id: `pricing-widget-${index}`,
      ordering: index,
      status: "ACTIVE",
      widgetDefinition: {
        id: `definition-${widget.key}`,
        key: widget.key,
        nameAr: "قسم",
        nameEn: "Section"
      }
    }))
  };
}
