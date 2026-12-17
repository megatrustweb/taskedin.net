type JsonObject = Record<string, unknown>;

export const publicOnboardingWidgetKeys = [
  "inner_hero",
  "cards_grid",
  "onboarding_videos",
  "cta_banner"
] as const;
export const publicOnboardingDefaultWidgetKeys = publicOnboardingWidgetKeys;

export const publicOnboardingSeo = {
  metaTitleAr: "دليل استخدام Taskedin | تعلّم الأساسيات خطوة بخطوة",
  metaTitleEn: "Taskedin Onboarding | Learn the Essentials Step by Step",
  metaDescriptionAr:
    "دروس إرشادية مُدارة عبر نظام المحتوى لمساعدة الفرق على فهم مساحات العمل والمهام والاجتماعات والتقارير.",
  metaDescriptionEn:
    "CMS-managed tutorials that help teams understand workspaces, tasks, meetings, and reports."
} as const;

export const publicOnboardingCategorySeeds = [
  { key: "getting-started", nameEn: "Getting Started", nameAr: "البدء" },
  { key: "tasks", nameEn: "Tasks", nameAr: "المهام" },
  {
    key: "projects-workspaces",
    nameEn: "Projects & Workspaces",
    nameAr: "المشروعات ومساحات العمل"
  },
  { key: "meetings", nameEn: "Meetings", nameAr: "الاجتماعات" },
  {
    key: "reports-dashboards",
    nameEn: "Reports & Dashboards",
    nameAr: "التقارير ولوحات المعلومات"
  },
  { key: "team-performance", nameEn: "Team Performance", nameAr: "أداء الفريق" },
  { key: "administration", nameEn: "Administration", nameAr: "الإدارة" }
] as const;

export type PublicOnboardingCategoryKey = (typeof publicOnboardingCategorySeeds)[number]["key"];

export const publicOnboardingCtaLabels = {
  ar: "شاهد الدرس",
  en: "Watch Tutorial"
} as const;

export const publicOnboardingTutorialSeeds = [
  {
    id: "onboarding-featured-introduction",
    categoryKey: "getting-started" as const,
    titleEn: "Introduction to Taskedin",
    titleAr: "مقدمة إلى Taskedin",
    descriptionEn:
      "A complete walkthrough of Taskedin's core features — workspaces, tasks, meetings, and reports. Ideal for new team members and managers.",
    descriptionAr:
      "جولة شاملة في إمكانات Taskedin الأساسية: مساحات العمل والمهام والاجتماعات والتقارير، ومناسبة لأعضاء الفريق والمديرين الجدد.",
    isFeatured: true,
    ordering: 0
  },
  {
    id: "onboarding-create-first-workspace",
    categoryKey: "getting-started" as const,
    titleEn: "Create Your First Workspace",
    titleAr: "أنشئ مساحة عملك الأولى",
    descriptionEn: "Set up a workspace, invite team members, and organize your first projects.",
    descriptionAr: "أنشئ مساحة عمل، وادعُ أعضاء الفريق، ونظّم مشروعاتك الأولى.",
    isFeatured: false,
    ordering: 1
  },
  {
    id: "onboarding-add-tasks-owners",
    categoryKey: "tasks" as const,
    titleEn: "Add Tasks and Assign Owners",
    titleAr: "أضف المهام وحدد المسؤولين",
    descriptionEn: "Create tasks, set priorities, assign team members, and schedule due dates.",
    descriptionAr: "أنشئ المهام وحدد الأولويات والمسؤولين ومواعيد الاستحقاق.",
    isFeatured: false,
    ordering: 2
  },
  {
    id: "onboarding-track-progress",
    categoryKey: "tasks" as const,
    titleEn: "Track Progress and Overdue Work",
    titleAr: "تابع التقدم والعمل المتأخر",
    descriptionEn: "Use dashboards and task views to monitor completion rates and flag delays.",
    descriptionAr: "استخدم لوحات المعلومات وعروض المهام لمتابعة الإنجاز ورصد التأخير.",
    isFeatured: false,
    ordering: 3
  },
  {
    id: "onboarding-document-meetings",
    categoryKey: "meetings" as const,
    titleEn: "Document Meeting Decisions",
    titleAr: "وثّق قرارات الاجتماعات",
    descriptionEn: "Record meeting notes, attendees, and follow-up actions directly in Taskedin.",
    descriptionAr: "سجّل ملاحظات الاجتماع والحضور وإجراءات المتابعة مباشرة داخل Taskedin.",
    isFeatured: false,
    ordering: 4
  },
  {
    id: "onboarding-review-team-workload",
    categoryKey: "reports-dashboards" as const,
    titleEn: "Review Team Workload",
    titleAr: "راجع أعباء عمل الفريق",
    descriptionEn: "Read workload distribution charts to balance assignments across your team.",
    descriptionAr: "اقرأ مخططات توزيع عبء العمل لتحقيق توازن أفضل بين أعضاء الفريق.",
    isFeatured: false,
    ordering: 5
  },
  {
    id: "onboarding-read-dashboard-reports",
    categoryKey: "reports-dashboards" as const,
    titleEn: "Read Dashboard Reports",
    titleAr: "اقرأ تقارير لوحات المعلومات",
    descriptionEn: "Navigate Taskedin reports to track performance indicators and team output.",
    descriptionAr: "تنقّل بين تقارير Taskedin لمتابعة مؤشرات الأداء ومخرجات الفريق.",
    isFeatured: false,
    ordering: 6
  },
  {
    id: "onboarding-manage-roles",
    categoryKey: "administration" as const,
    titleEn: "Manage Roles and Permissions",
    titleAr: "أدر الأدوار والصلاحيات",
    descriptionEn:
      "Configure user roles, access levels, and workspace permissions for your organization.",
    descriptionAr: "اضبط أدوار المستخدمين ومستويات الوصول وصلاحيات مساحات العمل في مؤسستك.",
    isFeatured: false,
    ordering: 7
  },
  {
    id: "onboarding-comments-files-updates",
    categoryKey: "getting-started" as const,
    titleEn: "Use Comments, Files, and Updates",
    titleAr: "استخدم التعليقات والملفات والتحديثات",
    descriptionEn:
      "Attach files, leave comments, and post updates to keep your team aligned on tasks.",
    descriptionAr: "أرفق الملفات وأضف التعليقات والتحديثات للحفاظ على توافق الفريق حول المهام.",
    isFeatured: false,
    ordering: 8
  }
] as const;

export interface PublicOnboardingWidgetSeed {
  key: (typeof publicOnboardingWidgetKeys)[number];
  ordering: number;
  contentAr: JsonObject;
  contentEn: JsonObject;
  config: JsonObject;
  status: "ACTIVE";
}

export function buildPublicOnboardingSeed(): PublicOnboardingWidgetSeed[] {
  return [
    {
      key: "inner_hero",
      ordering: 0,
      contentEn: {
        eyebrow: "Onboarding",
        title: "Get Started with Taskedin",
        description:
          "Step-by-step video guides and tutorials to help your team set up workspaces, manage tasks, document meetings, and review performance dashboards.",
        primaryCtaLabel: "Browse Tutorials",
        secondaryCtaLabel: "Contact Support"
      },
      contentAr: {
        eyebrow: "دليل الاستخدام",
        title: "ابدأ استخدام Taskedin",
        description:
          "أدلة ودروس مرئية خطوة بخطوة تساعد فريقك على إعداد مساحات العمل وإدارة المهام وتوثيق الاجتماعات ومراجعة لوحات الأداء.",
        primaryCtaLabel: "تصفح الدروس",
        secondaryCtaLabel: "تواصل مع الدعم"
      },
      config: {
        localPlaceholder: true,
        primaryCtaLink: "/onboarding#onboarding-tutorials",
        secondaryCtaExternalLinkKey: "app_support_form",
        presentation: {
          widgetKey: "inner_hero",
          preset: "onboardingHero",
          alignment: "start",
          background: "soft",
          density: "spacious",
          intensity: 18,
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
      key: "cards_grid",
      ordering: 1,
      contentEn: {
        title: "Your Learning Path",
        description: "Follow these steps to get the most out of Taskedin.",
        cards: [
          {
            id: "understand-workspaces",
            title: "Understand Workspaces",
            description: "Learn how teams and projects are organized."
          },
          {
            id: "create-assign-tasks",
            title: "Create & Assign Tasks",
            description: "Add tasks, set owners, and due dates."
          },
          {
            id: "follow-progress",
            title: "Follow Up on Progress",
            description: "Track completion and overdue work."
          },
          {
            id: "document-meetings",
            title: "Document Meetings",
            description: "Record decisions and action items."
          },
          {
            id: "review-dashboards",
            title: "Review Dashboards",
            description: "Read performance data and reports."
          }
        ]
      },
      contentAr: {
        title: "مسار التعلّم",
        description: "اتبع هذه الخطوات لتحقيق أقصى استفادة من Taskedin.",
        cards: [
          {
            id: "understand-workspaces",
            title: "افهم مساحات العمل",
            description: "تعرّف على كيفية تنظيم الفرق والمشروعات."
          },
          {
            id: "create-assign-tasks",
            title: "أنشئ المهام وأسندها",
            description: "أضف المهام وحدد المسؤولين ومواعيد الاستحقاق."
          },
          {
            id: "follow-progress",
            title: "تابع التقدم",
            description: "راقب الإنجاز والعمل المتأخر."
          },
          {
            id: "document-meetings",
            title: "وثّق الاجتماعات",
            description: "سجّل القرارات وبنود العمل."
          },
          {
            id: "review-dashboards",
            title: "راجع لوحات المعلومات",
            description: "اقرأ بيانات الأداء والتقارير."
          }
        ]
      },
      config: {
        localPlaceholder: true,
        presentation: {
          widgetKey: "cards_grid",
          preset: "onboardingLearningPath",
          alignment: "center",
          background: "none",
          density: "spacious",
          intensity: 12,
          layout: "grid",
          mediaPosition: "none",
          motion: "reveal"
        }
      },
      status: "ACTIVE"
    },
    {
      key: "onboarding_videos",
      ordering: 2,
      contentEn: {
        featuredLabel: "Featured Tutorial",
        tutorialsTitle: "All Tutorials",
        allLabel: "All",
        searchLabel: "Search tutorials",
        watchLabel: "Watch Tutorial",
        countLabel: "tutorials",
        emptyCollectionLabel: "No tutorials have been published yet.",
        noResultsLabel: "No tutorials match this category or search.",
        unavailableVideoLabel: "Video coming soon"
      },
      contentAr: {
        featuredLabel: "درس مميز",
        tutorialsTitle: "كل الدروس",
        allLabel: "الكل",
        searchLabel: "ابحث في الدروس",
        watchLabel: "شاهد الدرس",
        countLabel: "دروس",
        emptyCollectionLabel: "لا توجد دروس منشورة بعد.",
        noResultsLabel: "لا توجد دروس تطابق التصنيف أو البحث.",
        unavailableVideoLabel: "الفيديو قريبًا"
      },
      config: {
        localPlaceholder: true,
        searchEnabled: true,
        presentation: {
          widgetKey: "onboarding_videos",
          preset: "onboardingLibrary",
          alignment: "start",
          background: "none",
          density: "spacious",
          intensity: 12,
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
        title: "Ready to See Taskedin in Action?",
        description:
          "Start a free trial, explore the features, or talk to the team about the right plan for your organization.",
        primaryCtaLabel: "Start Free Trial",
        secondaryCtaLabel: "Explore Features"
      },
      contentAr: {
        title: "هل أنت مستعد لرؤية Taskedin أثناء العمل؟",
        description:
          "ابدأ تجربة مجانية أو استكشف المميزات أو تواصل مع الفريق لمعرفة الخطة الأنسب لمؤسستك.",
        primaryCtaLabel: "ابدأ التجربة المجانية",
        secondaryCtaLabel: "استكشف المميزات"
      },
      config: {
        localPlaceholder: true,
        primaryCtaExternalLinkKey: "free_trial",
        secondaryCtaLink: "/features",
        presentation: {
          widgetKey: "cta_banner",
          preset: "onboardingCta",
          alignment: "center",
          background: "brand",
          density: "spacious",
          intensity: 18,
          layout: "stack",
          mediaPosition: "none",
          motion: "reveal"
        }
      },
      status: "ACTIVE"
    }
  ];
}

export function isLegacyOnboardingComposition(
  widgets: readonly { key: string; config?: unknown }[]
) {
  if (widgets.length !== 2) return false;
  if (widgets[0]?.key !== "inner_hero" || widgets[1]?.key !== "onboarding_videos") return false;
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
