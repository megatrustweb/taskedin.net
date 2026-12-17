type JsonObject = Record<string, unknown>;

export const publicBlogsWidgetKeys = ["inner_hero", "blog_listing", "cta_banner"] as const;
export const publicBlogsDefaultWidgetKeys = [
  "inner_hero",
  "blog_listing",
  "blog_listing",
  "cta_banner"
] as const;

export const publicBlogsSeo = {
  metaTitleAr: "مدونة Taskedin | إرشادات عملية لعمل أوضح",
  metaTitleEn: "Taskedin Blog | Practical Guidance for Better Work",
  metaDescriptionAr:
    "مقالات عملية حول إدارة المهام والاجتماعات وأداء الفريق والتقارير ووضوح العمليات.",
  metaDescriptionEn:
    "Practical articles on task management, meetings, team performance, reporting, and operational clarity."
} as const;

export const publicBlogCategorySeeds = [
  { key: "work-management", nameEn: "Work Management", nameAr: "إدارة العمل" },
  { key: "task-management", nameEn: "Task Management", nameAr: "إدارة المهام" },
  { key: "meetings", nameEn: "Meetings", nameAr: "الاجتماعات" },
  {
    key: "reports-dashboards",
    nameEn: "Reports & Dashboards",
    nameAr: "التقارير ولوحات المعلومات"
  },
  { key: "team-performance", nameEn: "Team Performance", nameAr: "أداء الفريق" },
  { key: "productivity", nameEn: "Productivity", nameAr: "الإنتاجية" },
  { key: "digital-transformation", nameEn: "Digital Transformation", nameAr: "التحول الرقمي" }
] as const;

export type PublicBlogCategoryKey = (typeof publicBlogCategorySeeds)[number]["key"];

export const publicBlogTagSeeds = [
  { key: "clarity", nameEn: "Clarity", nameAr: "الوضوح" },
  { key: "accountability", nameEn: "Accountability", nameAr: "المساءلة" },
  { key: "follow-up", nameEn: "Follow-up", nameAr: "المتابعة" },
  { key: "operations", nameEn: "Operations", nameAr: "العمليات" }
] as const;

export type PublicBlogTagKey = (typeof publicBlogTagSeeds)[number]["key"];

export const publicBlogCtaLabels = {
  ar: "اقرأ المقال",
  en: "Read article"
} as const;

export const publicBlogAdditionalPageSeeds = [
  {
    pageKey: "blogs/building-accountability-without-extra-noise",
    parentSlugEn: "blogs",
    templateKey: "blog_post_template" as const,
    titleEn: "Building Accountability Without Extra Noise",
    titleAr: "بناء المساءلة دون ضوضاء إضافية",
    slugEn: "building-accountability-without-extra-noise",
    slugAr: "building-accountability-without-extra-noise",
    excerptEn:
      "Accountability doesn't require surveillance. Discover lightweight practices that build team ownership and trust.",
    excerptAr: "لا تتطلب المساءلة المراقبة. اكتشف ممارسات بسيطة تعزز مسؤولية الفريق والثقة.",
    categoryKey: "team-performance" as const,
    tagKeys: ["accountability", "clarity"] as const,
    readingTimeMinutesEn: 6,
    readingTimeMinutesAr: 7,
    publishedAt: "2026-01-18T09:00:00.000Z"
  },
  {
    pageKey: "blogs/using-dashboards-to-understand-team-progress",
    parentSlugEn: "blogs",
    templateKey: "blog_post_template" as const,
    titleEn: "Using Dashboards to Understand Team Progress",
    titleAr: "استخدام لوحات المعلومات لفهم تقدم الفريق",
    slugEn: "using-dashboards-to-understand-team-progress",
    slugAr: "using-dashboards-to-understand-team-progress",
    excerptEn:
      "Dashboards are only useful when they're readable. Learn how to design views that surface the right signals, not just more data.",
    excerptAr:
      "تكون لوحات المعلومات مفيدة عندما تكون سهلة القراءة. تعلّم تصميم عروض تبرز المؤشرات الصحيحة بدلًا من زيادة البيانات.",
    categoryKey: "reports-dashboards" as const,
    tagKeys: ["clarity", "operations"] as const,
    readingTimeMinutesEn: 4,
    readingTimeMinutesAr: 5,
    publishedAt: "2026-01-17T09:00:00.000Z"
  },
  {
    pageKey: "blogs/reducing-forgotten-tasks-and-follow-up-gaps",
    parentSlugEn: "blogs",
    templateKey: "blog_post_template" as const,
    titleEn: "Reducing Forgotten Tasks and Follow-up Gaps",
    titleAr: "تقليل المهام المنسية وفجوات المتابعة",
    slugEn: "reducing-forgotten-tasks-and-follow-up-gaps",
    slugAr: "reducing-forgotten-tasks-and-follow-up-gaps",
    excerptEn:
      "Missed follow-ups cost more than time. Explore how automated reminders and task tracking close the execution gap.",
    excerptAr:
      "تكلف المتابعات الفائتة أكثر من الوقت. استكشف كيف تسد التذكيرات الآلية وتتبع المهام فجوة التنفيذ.",
    categoryKey: "productivity" as const,
    tagKeys: ["follow-up", "operations"] as const,
    readingTimeMinutesEn: 4,
    readingTimeMinutesAr: 5,
    publishedAt: "2026-01-16T09:00:00.000Z"
  }
] as const;

export interface PublicBlogsWidgetSeed {
  key: (typeof publicBlogsWidgetKeys)[number];
  ordering: number;
  contentAr: JsonObject;
  contentEn: JsonObject;
  config: JsonObject;
  status: "ACTIVE";
}

export function buildPublicBlogsIndexSeed(): PublicBlogsWidgetSeed[] {
  return [
    {
      key: "inner_hero",
      ordering: 0,
      contentEn: {
        eyebrow: "Blog",
        title: "Practical Guidance for Better\nWork Execution",
        description:
          "CMS-managed articles on task management, team performance, meetings, reporting, and operational clarity. Click any article to read the full post.",
        primaryCtaLabel: "Explore Features"
      },
      contentAr: {
        eyebrow: "المدونة",
        title: "إرشادات عملية لتنفيذ\nالعمل بصورة أفضل",
        description:
          "مقالات مُدارة عبر نظام المحتوى حول إدارة المهام وأداء الفريق والاجتماعات والتقارير ووضوح العمليات. افتح أي مقال لقراءة المحتوى كاملًا.",
        primaryCtaLabel: "استكشف المميزات"
      },
      config: {
        localPlaceholder: true,
        primaryCtaLink: "/features",
        presentation: {
          widgetKey: "inner_hero",
          preset: "blogsIndexHero",
          alignment: "start",
          background: "none",
          density: "spacious",
          intensity: 20,
          layout: "split",
          mediaPosition: "end",
          motion: "reveal",
          windowBehavior: {
            compact: { layout: "stack", mediaPosition: "bottom" },
            medium: { layout: "stack", mediaPosition: "bottom" }
          }
        }
      },
      status: "ACTIVE"
    },
    {
      key: "blog_listing",
      ordering: 1,
      contentEn: {
        featuredLabel: "Featured Article",
        readMoreLabel: publicBlogCtaLabels.en
      },
      contentAr: {
        featuredLabel: "مقال مميز",
        readMoreLabel: publicBlogCtaLabels.ar
      },
      config: {
        localPlaceholder: true,
        featuredLimit: 3,
        presentation: {
          widgetKey: "blog_listing",
          preset: "blogsFeatured",
          alignment: "start",
          background: "none",
          density: "spacious",
          intensity: 15,
          layout: "stack",
          mediaPosition: "none",
          motion: "reveal"
        }
      },
      status: "ACTIVE"
    },
    {
      key: "blog_listing",
      ordering: 2,
      contentEn: {
        searchPlaceholder: "Search articles...",
        tagFilterLabel: "Tag",
        allLabel: "All",
        applyLabel: "Apply",
        readMoreLabel: "Read article",
        noPostsLabel: "No blog posts have been published yet.",
        noResultsLabel: "No articles match this category or search.",
        previousLabel: "Previous",
        nextLabel: "Next",
        pageLabel: "Page"
      },
      contentAr: {
        searchPlaceholder: "ابحث في المقالات...",
        tagFilterLabel: "الوسم",
        allLabel: "الكل",
        applyLabel: "تطبيق",
        readMoreLabel: "اقرأ المقال",
        noPostsLabel: "لا توجد مقالات منشورة بعد.",
        noResultsLabel: "لا توجد مقالات تطابق التصنيف أو البحث.",
        previousLabel: "السابق",
        nextLabel: "التالي",
        pageLabel: "صفحة"
      },
      config: {
        localPlaceholder: true,
        searchEnabled: true,
        tagFilterEnabled: true,
        pageSize: 6,
        presentation: {
          widgetKey: "blog_listing",
          preset: "blogsIndex",
          alignment: "start",
          background: "none",
          density: "spacious",
          intensity: 15,
          layout: "stack",
          mediaPosition: "none",
          motion: "reveal"
        }
      },
      status: "ACTIVE"
    },
    {
      key: "cta_banner",
      ordering: 3,
      contentEn: {
        eyebrow: "Get Started",
        title: "Ready to Bring Clarity to Your Team's\nWork?",
        description: "Explore Taskedin features or start your free trial today.",
        primaryCtaLabel: "Start Free Trial",
        secondaryCtaLabel: "Explore Features"
      },
      contentAr: {
        eyebrow: "ابدأ الآن",
        title: "هل أنت مستعد لإضافة الوضوح\nإلى عمل فريقك؟",
        description: "استكشف مميزات Taskedin أو ابدأ تجربتك المجانية اليوم.",
        primaryCtaLabel: "ابدأ التجربة المجانية",
        secondaryCtaLabel: "استكشف المميزات"
      },
      config: {
        localPlaceholder: true,
        primaryCtaExternalLinkKey: "free_trial",
        secondaryCtaLink: "/features",
        presentation: {
          widgetKey: "cta_banner",
          preset: "blogsIndexCta",
          alignment: "center",
          background: "soft",
          density: "spacious",
          intensity: 20,
          layout: "stack",
          mediaPosition: "none",
          motion: "reveal"
        }
      },
      status: "ACTIVE"
    }
  ];
}

export function isLegacyBlogsIndexComposition(
  widgets: readonly { key: string; config?: unknown }[]
) {
  if (widgets.length !== 2) return false;
  if (widgets[0]?.key !== "inner_hero" || widgets[1]?.key !== "blog_listing") return false;
  return widgets.every((widget) => {
    if (!widget.config || typeof widget.config !== "object" || Array.isArray(widget.config)) {
      return false;
    }
    const config = widget.config as JsonObject;
    if (config.localPlaceholder !== true) return false;
    const presentation = config.presentation;
    return (
      presentation === undefined ||
      (typeof presentation === "object" &&
        presentation !== null &&
        !Array.isArray(presentation) &&
        ((presentation as JsonObject).preset === undefined ||
          (presentation as JsonObject).preset === "default"))
    );
  });
}
