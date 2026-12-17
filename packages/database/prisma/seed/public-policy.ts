import { policyGuides } from "./taskedin-policy-guides.js";

type JsonObject = Record<string, unknown>;

export const publicPolicyWidgetKeys = [
  "inner_hero",
  "policy_rich_text",
  "cards_grid",
  "cta_banner"
] as const;
export const publicPolicyDefaultWidgetKeys = publicPolicyWidgetKeys;

export const publicPolicyPageSeeds = [
  {
    pageKey: "privacy-policy",
    titleEn: "Privacy Policy",
    titleAr: "سياسة الخصوصية",
    headingsEn: [
      "Introduction",
      "Information We Collect",
      "How Information Is Used",
      "Data Sharing",
      "Security",
      "Data Retention",
      "User Choices",
      "Contact"
    ],
    headingsAr: [
      "المقدمة",
      "المعلومات التي نجمعها",
      "كيفية استخدام المعلومات",
      "مشاركة البيانات",
      "الأمان",
      "الاحتفاظ بالبيانات",
      "خيارات المستخدم",
      "التواصل"
    ],
    related: ["terms-and-conditions", "returns-policy", "contact-us", "faqs"]
  },
  {
    pageKey: "terms-and-conditions",
    titleEn: "Terms & Conditions",
    titleAr: "الشروط والأحكام",
    headingsEn: [
      "Introduction",
      "Scope and Acceptance",
      "Use of the Service",
      "Accounts and Access",
      "Acceptable Use",
      "Intellectual Property",
      "Changes and Termination",
      "Contact"
    ],
    headingsAr: [
      "المقدمة",
      "النطاق والقبول",
      "استخدام الخدمة",
      "الحسابات والوصول",
      "الاستخدام المقبول",
      "الملكية الفكرية",
      "التغييرات والإنهاء",
      "التواصل"
    ],
    related: ["privacy-policy", "returns-policy", "contact-us", "faqs"]
  },
  {
    pageKey: "returns-policy",
    titleEn: "Returns Policy",
    titleAr: "سياسة الاسترجاع",
    headingsEn: [
      "Introduction",
      "Scope",
      "Eligibility",
      "Request Process",
      "Review and Decision",
      "Outcome and Method",
      "Timing",
      "Contact"
    ],
    headingsAr: [
      "المقدمة",
      "النطاق",
      "الأهلية",
      "آلية تقديم الطلب",
      "المراجعة والقرار",
      "النتيجة وطريقة التنفيذ",
      "المدة الزمنية",
      "التواصل"
    ],
    related: ["privacy-policy", "terms-and-conditions", "contact-us", "faqs"]
  },
  {
    pageKey: "delivery-policy",
    titleEn: "Delivery Policy",
    titleAr: "سياسة التوصيل",
    headingsEn: [
      "Introduction",
      "Scope",
      "Delivery Method",
      "Availability",
      "Timing",
      "Access Issues",
      "Changes",
      "Contact"
    ],
    headingsAr: [
      "المقدمة",
      "النطاق",
      "طريقة التسليم",
      "التوفر",
      "المدة الزمنية",
      "مشكلات الوصول",
      "التغييرات",
      "التواصل"
    ],
    related: ["privacy-policy", "terms-and-conditions", "returns-policy", "contact-us"]
  }
] as const;

export type PublicPolicyPageKey = (typeof publicPolicyPageSeeds)[number]["pageKey"];

const relatedResources = {
  "privacy-policy": {
    iconKey: "privacy",
    titleEn: "Privacy Policy",
    titleAr: "سياسة الخصوصية",
    descriptionEn: "Review the pending privacy-policy structure and publication state.",
    descriptionAr: "راجع هيكل سياسة الخصوصية وحالة نشرها المعلّقة.",
    actionEn: "View policy",
    actionAr: "عرض السياسة",
    path: "/privacy-policy"
  },
  "terms-and-conditions": {
    iconKey: "terms",
    titleEn: "Terms & Conditions",
    titleAr: "الشروط والأحكام",
    descriptionEn: "Review the pending terms structure and publication state.",
    descriptionAr: "راجع هيكل الشروط والأحكام وحالة نشره المعلّقة.",
    actionEn: "View terms",
    actionAr: "عرض الشروط",
    path: "/terms-and-conditions"
  },
  "returns-policy": {
    iconKey: "returns",
    titleEn: "Returns Policy",
    titleAr: "سياسة الاسترجاع",
    descriptionEn: "Review the pending returns-policy structure and publication state.",
    descriptionAr: "راجع هيكل سياسة الاسترجاع وحالة نشرها المعلّقة.",
    actionEn: "View policy",
    actionAr: "عرض السياسة",
    path: "/returns-policy"
  },
  "contact-us": {
    iconKey: "contact",
    titleEn: "Contact Us",
    titleAr: "تواصل معنا",
    descriptionEn: "Use the published contact page for general questions.",
    descriptionAr: "استخدم صفحة التواصل المنشورة للاستفسارات العامة.",
    actionEn: "Contact Taskedin",
    actionAr: "تواصل مع Taskedin",
    path: "/contact-us"
  },
  faqs: {
    iconKey: "help",
    titleEn: "Frequently Asked Questions",
    titleAr: "الأسئلة الشائعة",
    descriptionEn: "Find out how to assign tasks, run meetings and track progress in team reports.",
    descriptionAr: "تعرّف على كيفية إسناد المهام وعقد الاجتماعات ومتابعة التقدّم في تقارير الفريق.",
    actionEn: "Browse FAQs",
    actionAr: "تصفح الأسئلة",
    path: "/faqs"
  }
} as const;

function policyDocumentHtml(
  headings: readonly string[],
  language: "ar" | "en",
  sections?: readonly string[]
): string {
  if (sections) {
    if (headings.length !== sections.length) throw new Error("Policy section count mismatch");
    return headings.map((heading, i) => `<h2>${heading}</h2><p>${sections[i]}</p>`).join("");
  }
  const paragraph =
    language === "ar"
      ? "تفاصيل هذا القسم غير محددة بعد (TBD)، وهي عنصر نائب غير ملزم ويتطلب صياغة ومراجعة واعتمادًا نهائيًا من المسؤول القانوني قبل النشر."
      : "The details for this section are TBD. This is a non-binding placeholder that requires final drafting, review, and approval by the legal owner before publication.";
  return headings.map((heading) => `<h2>${heading}</h2><p>${paragraph}</p>`).join("");
}

function policySeo(titleAr: string, titleEn: string) {
  return {
    metaTitleAr: `${titleAr} | Taskedin`,
    metaTitleEn: `${titleEn} | Taskedin`,
    metaDescriptionAr:
      "هيكل محتوى قانوني ثنائي اللغة بانتظار الصياغة والمراجعة والاعتماد النهائي من المسؤول القانوني.",
    metaDescriptionEn:
      "Bilingual legal-content structure awaiting final drafting, review, and approval by the legal owner."
  };
}

export const publicPolicySeoByPageKey = Object.fromEntries(
  publicPolicyPageSeeds.map((page) => [
    page.pageKey,
    {
      ...policySeo(page.titleAr, page.titleEn),
      ...(page.pageKey === "delivery-policy"
        ? {}
        : {
            metaDescriptionAr: policyGuides[page.pageKey].ar.summary,
            metaDescriptionEn: policyGuides[page.pageKey].en.summary
          })
    }
  ])
) as Record<PublicPolicyPageKey, ReturnType<typeof policySeo>>;

export interface PublicPolicyWidgetSeed {
  key: (typeof publicPolicyWidgetKeys)[number];
  ordering: number;
  contentAr: JsonObject;
  contentEn: JsonObject;
  config: JsonObject;
  status: "ACTIVE";
}

export function buildPublicPolicySeed(pageKey: PublicPolicyPageKey): PublicPolicyWidgetSeed[] {
  const page = publicPolicyPageSeeds.find((candidate) => candidate.pageKey === pageKey);
  if (!page) throw new Error(`Unknown public policy page: ${pageKey}`);
  const guide = pageKey === "delivery-policy" ? undefined : policyGuides[pageKey];
  const related = page.related.map((key) => {
    const resource = { id: key, ...relatedResources[key] };
    if (!guide || key === "faqs") return resource;
    if (key === "contact-us") {
      return {
        ...resource,
        descriptionEn: "Ask the Taskedin team about your account, workspace or subscription.",
        descriptionAr: "اسأل فريق تاسكدين عن حسابك أو مساحة عملك أو اشتراكك."
      };
    }
    return {
      ...resource,
      descriptionAr: policyGuides[key].ar.summary,
      descriptionEn: policyGuides[key].en.summary
    };
  });

  return [
    {
      key: "inner_hero",
      ordering: 0,
      contentEn: {
        eyebrow: "Legal",
        title: page.titleEn,
        description:
          guide?.en.summary ??
          "This legal page is prepared for independently managed, approved English copy.",
        homeLabel: "Home",
        effectiveDateLabel: "Effective Date",
        lastUpdatedLabel: "Last Updated",
        languageLabel: "Language",
        languageValue: "English",
        missingDateLabel: guide ? "Under review" : "TBD"
      },
      contentAr: {
        eyebrow: "قانوني",
        title: page.titleAr,
        description:
          guide?.ar.summary ?? "هذه الصفحة القانونية معدّة لنص عربي مستقل تتم مراجعته واعتماده.",
        homeLabel: "الرئيسية",
        effectiveDateLabel: "تاريخ السريان",
        lastUpdatedLabel: "آخر تحديث",
        languageLabel: "اللغة",
        languageValue: "العربية",
        missingDateLabel: guide ? "قيد المراجعة" : "غير محدد"
      },
      config: {
        policy: {
          version: 1,
          effectiveDate: null,
          lastUpdatedDate: null,
          showBreadcrumb: true
        },
        presentation: {
          widgetKey: "inner_hero",
          preset: "policyHero",
          alignment: "center",
          background: "soft",
          density: "spacious",
          intensity: 8,
          layout: "stack",
          mediaPosition: "none",
          motion: "none"
        }
      },
      status: "ACTIVE"
    },
    {
      key: "policy_rich_text",
      ordering: 1,
      contentEn: {
        html: policyDocumentHtml(page.headingsEn, "en", guide?.en.sections),
        tableOfContentsLabel: "On this page",
        pendingNotice: guide
          ? "This guide is under legal review and does not change your agreement with Taskedin."
          : "Pending legal approval: this content is a non-binding placeholder and must not be treated as final policy copy.",
        emptyState: "English legal copy is not available yet and requires legal approval."
      },
      contentAr: {
        html: policyDocumentHtml(page.headingsAr, "ar", guide?.ar.sections),
        tableOfContentsLabel: "في هذه الصفحة",
        pendingNotice: guide
          ? "هذا الدليل قيد المراجعة القانونية ولا يغيّر اتفاقك مع تاسكدين."
          : "بانتظار الاعتماد القانوني: هذا المحتوى عنصر نائب غير ملزم ولا يُعامل كنص نهائي للسياسة.",
        emptyState: "النص القانوني العربي غير متاح بعد ويتطلب الاعتماد القانوني."
      },
      config: {
        policy: { version: 1, copyStatus: "pending", showTableOfContents: true },
        presentation: {
          widgetKey: "policy_rich_text",
          preset: "policyDocument",
          alignment: "start",
          background: "none",
          density: "spacious",
          intensity: 0,
          layout: "columns",
          mediaPosition: "none",
          motion: "none"
        }
      },
      status: "ACTIVE"
    },
    {
      key: "cards_grid",
      ordering: 2,
      contentEn: {
        eyebrow: "Related Resources",
        title: "Explore Related Policies",
        description: guide
          ? "Find answers about your workspace or contact the Taskedin team."
          : "Continue with another published Taskedin resource.",
        cards: related.map((item) => ({
          id: item.id,
          iconKey: item.iconKey,
          title: item.titleEn,
          description: item.descriptionEn,
          actionLabel: item.actionEn,
          actionLink: item.path
        }))
      },
      contentAr: {
        eyebrow: "موارد ذات صلة",
        title: "استكشف السياسات ذات الصلة",
        description: guide
          ? "اعثر على إجابات عن مساحة عملك أو تواصل مع فريق تاسكدين."
          : "تابع إلى مورد آخر منشور من Taskedin.",
        cards: related.map((item) => ({
          id: item.id,
          iconKey: item.iconKey,
          title: item.titleAr,
          description: item.descriptionAr,
          actionLabel: item.actionAr,
          actionLink: item.path
        }))
      },
      config: {
        presentation: {
          widgetKey: "cards_grid",
          preset: "policyRelated",
          alignment: "center",
          background: "soft",
          density: "spacious",
          intensity: 6,
          layout: "grid",
          mediaPosition: "none",
          motion: "none"
        }
      },
      status: "ACTIVE"
    },
    {
      key: "cta_banner",
      ordering: 3,
      contentEn: {
        title: "Have a question about this policy?",
        description: guide?.en.contact ?? "Use the managed contact page to send a general enquiry.",
        actionLabel: "Contact Us",
        actionLink: "/contact-us"
      },
      contentAr: {
        title: "هل لديك سؤال عن هذه السياسة؟",
        description: guide?.ar.contact ?? "استخدم صفحة التواصل المُدارة لإرسال استفسار عام.",
        actionLabel: "تواصل معنا",
        actionLink: "/contact-us"
      },
      config: {
        presentation: {
          widgetKey: "cta_banner",
          preset: "policyCta",
          alignment: "start",
          background: "soft",
          density: "comfortable",
          intensity: 8,
          layout: "split",
          mediaPosition: "none",
          motion: "none",
          windowBehavior: {
            compact: { layout: "stack" },
            medium: { layout: "stack" }
          }
        }
      },
      status: "ACTIVE"
    }
  ];
}

const legacyPlaceholderHtml = "<p>TBD legal content. Local development placeholder.</p>";

function isExactJson(value: unknown, expected: unknown): boolean {
  return JSON.stringify(value) === JSON.stringify(expected);
}

export function isUntouchedLegacyPolicyComposition(input: {
  pageStatus: string;
  titleAr: string;
  titleEn: string;
  widgets: readonly {
    key: string;
    ordering: number;
    status: string;
    contentAr: unknown;
    contentEn: unknown;
    config: unknown;
  }[];
}): boolean {
  if (input.pageStatus !== "PUBLISHED" || input.widgets.length !== 2) return false;
  const [hero, document] = input.widgets;
  if (!hero || !document) return false;

  return (
    hero.key === "inner_hero" &&
    hero.ordering === 0 &&
    hero.status === "ACTIVE" &&
    isExactJson(hero.contentAr, { title: input.titleAr }) &&
    isExactJson(hero.contentEn, { title: input.titleEn }) &&
    isExactJson(hero.config, { localPlaceholder: true }) &&
    document.key === "policy_rich_text" &&
    document.ordering === 1 &&
    document.status === "ACTIVE" &&
    isExactJson(document.contentAr, { html: legacyPlaceholderHtml }) &&
    isExactJson(document.contentEn, { html: legacyPlaceholderHtml }) &&
    isExactJson(document.config, { localPlaceholder: true })
  );
}
