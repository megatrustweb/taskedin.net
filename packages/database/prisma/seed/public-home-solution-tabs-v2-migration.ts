import type { PublicHomeBatch1WidgetState } from "./public-home-batch-1-migration.ts";

type JsonPrimitive = boolean | number | string | null;
type JsonValue = JsonPrimitive | JsonObject | JsonValue[];
type JsonObject = { [key: string]: JsonValue };
type SupportedLanguage = "ar" | "en";
type MigrationResult = PublicHomeBatch1WidgetState & { changed: boolean };

export const publicHomeSolutionTabsV2MigrationKey = "publicHomeSolutionTabsV2";

const requiredMediaRoles = [
  "home-solution-slide-marketing",
  "home-solution-slide-sales",
  "home-solution-slide-product",
  "home-solution-slide-operations"
] as const;

const solutionSeeds = [
  {
    id: "solution-pmo-operations",
    tone: "teal",
    mediaRoles: [
      "home-solution-slide-operations",
      "home-solution-slide-product",
      "home-solution-slide-sales"
    ],
    en: {
      tabLabel: "PMO & Ops",
      eyebrow: "PROJECT MANAGEMENT",
      title: "Deliver strategic initiatives on time with clarity and predictability",
      description:
        "Connect portfolios, projects, owners, and risks in one operational view so every initiative keeps moving.",
      tags: [
        "Task boards",
        "Project tracking",
        "Team workspaces",
        "Progress reports",
        "AI insights",
        "Custom workflows"
      ],
      slideLabels: [
        "Project operations overview",
        "Sprint delivery overview",
        "Revenue handoff overview"
      ]
    },
    ar: {
      tabLabel: "إدارة المشروعات والعمليات",
      eyebrow: "إدارة المشروعات",
      title: "نفّذ المبادرات الاستراتيجية في موعدها بوضوح وتوقع دقيق",
      description:
        "اربط المحافظ والمشروعات والمسؤولين والمخاطر في رؤية تشغيلية واحدة تحافظ على تقدم كل مبادرة.",
      tags: [
        "لوحات المهام",
        "تتبع المشروعات",
        "مساحات الفرق",
        "تقارير التقدم",
        "رؤى ذكية",
        "تدفقات مخصصة"
      ],
      slideLabels: [
        "نظرة عامة على عمليات المشروعات",
        "نظرة على تسليم السباقات",
        "نظرة على تسليمات الإيرادات"
      ]
    }
  },
  {
    id: "solution-marketing",
    tone: "purple",
    mediaRoles: [
      "home-solution-slide-marketing",
      "home-solution-slide-operations",
      "home-solution-slide-sales"
    ],
    en: {
      tabLabel: "Marketing",
      eyebrow: "CAMPAIGN OPERATIONS",
      title: "Launch every campaign with clear deadlines and shared priorities",
      description:
        "Coordinate briefs, creative reviews, and approvals so everyone knows what needs to go live next.",
      tags: [
        "Campaign plans",
        "Content calendars",
        "Creative briefs",
        "Asset reviews",
        "Team approvals",
        "Launch dates"
      ],
      slideLabels: [
        "Marketing analytics overview",
        "Campaign operations overview",
        "Sales campaign handoff"
      ]
    },
    ar: {
      tabLabel: "التسويق",
      eyebrow: "عمليات الحملات",
      title: "أطلق حملاتك في موعدها ونسّق العمل بين الفرق",
      description:
        "اجمع خطط الحملات ومواعيد النشر وملاحظات المراجعين ليتابع فريقك كل مادة حتى اعتمادها ونشرها.",
      tags: [
        "خطط الحملات",
        "تقويم المحتوى",
        "موجز الحملة",
        "مراجعة التصاميم",
        "اعتماد المواد",
        "مواعيد الإطلاق"
      ],
      slideLabels: [
        "نظرة على تحليلات التسويق",
        "نظرة على عمليات الحملات",
        "تسليم الحملة إلى المبيعات"
      ]
    }
  },
  {
    id: "solution-sales-revenue",
    tone: "blue",
    mediaRoles: [
      "home-solution-slide-sales",
      "home-solution-slide-marketing",
      "home-solution-slide-operations"
    ],
    en: {
      tabLabel: "Sales & Revenue",
      eyebrow: "REVENUE OPERATIONS",
      title: "Keep every sales conversation moving toward its next step",
      description:
        "Track opportunities, assign follow-ups, and share forecasts so every handoff keeps the customer in view.",
      tags: [
        "Sales pipeline",
        "Customer notes",
        "Follow-up tasks",
        "Deal stages",
        "Revenue forecasts",
        "Team handoffs"
      ],
      slideLabels: [
        "Sales pipeline overview",
        "Marketing contribution overview",
        "Revenue operations overview"
      ]
    },
    ar: {
      tabLabel: "المبيعات والإيرادات",
      eyebrow: "عمليات الإيرادات",
      title: "حدّد الخطوة التالية لكل فرصة بيع مع فريقك",
      description:
        "سجّل تفاصيل كل فرصة وحدّد مسؤول المتابعة وشارك التوقعات مع فريقك قبل اجتماع المبيعات.",
      tags: [
        "مسار المبيعات",
        "ملاحظات العملاء",
        "مهام المتابعة",
        "مراحل الصفقة",
        "توقعات الإيرادات",
        "تسليم الفرص"
      ],
      slideLabels: [
        "نظرة على مسار المبيعات",
        "نظرة على مساهمة التسويق",
        "نظرة على عمليات الإيرادات"
      ]
    }
  },
  {
    id: "solution-it-support",
    tone: "rose",
    mediaRoles: [
      "home-solution-slide-operations",
      "home-solution-slide-product",
      "home-solution-slide-sales"
    ],
    en: {
      tabLabel: "IT & Support",
      eyebrow: "SERVICE OPERATIONS",
      title: "Route urgent requests to the right people without delay",
      description:
        "Organize incoming tickets, prioritize incidents, and track response times so critical issues get attention first.",
      tags: [
        "Service requests",
        "Incident priorities",
        "Ticket owners",
        "Response times",
        "Service levels",
        "Resolution notes"
      ],
      slideLabels: [
        "Service operations overview",
        "Technical delivery overview",
        "Support request overview"
      ]
    },
    ar: {
      tabLabel: "تقنية المعلومات والدعم",
      eyebrow: "عمليات الخدمة",
      title: "وجّه طلبات الدعم العاجلة إلى المسؤول المناسب فورًا",
      description:
        "رتّب التذاكر حسب الأولوية وحدّد المسؤول عن كل طلب وتابع وقت الاستجابة حتى الحل.",
      tags: [
        "طلبات الدعم",
        "أولوية الحوادث",
        "توزيع التذاكر",
        "وقت الاستجابة",
        "مستويات الخدمة",
        "ملاحظات الحل"
      ],
      slideLabels: ["نظرة على عمليات الخدمة", "نظرة على التسليم التقني", "نظرة على طلبات الدعم"]
    }
  },
  {
    id: "solution-product-engineering",
    tone: "green",
    mediaRoles: [
      "home-solution-slide-product",
      "home-solution-slide-operations",
      "home-solution-slide-marketing"
    ],
    en: {
      tabLabel: "Product & Engineering",
      eyebrow: "PRODUCT DELIVERY",
      title: "Bring product plans and engineering work together before release",
      description:
        "Connect roadmap priorities with sprint tasks, spot dependencies early, and coordinate releases across product teams.",
      tags: [
        "Product roadmaps",
        "Sprint planning",
        "Task dependencies",
        "Bug reports",
        "Release dates",
        "Team reviews"
      ],
      slideLabels: [
        "Product sprint overview",
        "Delivery operations overview",
        "Launch analytics overview"
      ]
    },
    ar: {
      tabLabel: "المنتج والهندسة",
      eyebrow: "تسليم المنتج",
      title: "اربط خطط المنتج بعمل المطورين قبل كل إصدار",
      description:
        "حوّل أولويات المنتج إلى مهام واضحة واكشف الاعتماديات مبكرًا ونسّق مواعيد الإصدارات مع فريقك.",
      tags: [
        "خارطة المنتج",
        "تخطيط الدورات",
        "ترابط المهام",
        "تقارير الأخطاء",
        "مواعيد الإصدارات",
        "مراجعات الفريق"
      ],
      slideLabels: ["نظرة على سباق المنتج", "نظرة على عمليات التسليم", "نظرة على تحليلات الإطلاق"]
    }
  }
] as const;

function objectValue(value: JsonValue | undefined): JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value : {};
}

function stringValue(value: JsonValue | undefined) {
  return typeof value === "string" ? value.trim() : "";
}

function presentationPreset(config: JsonObject) {
  return stringValue(objectValue(config.presentation).preset);
}

export function buildPublicHomeSolutionTabs(
  language: SupportedLanguage,
  mediaIds: Readonly<Record<string, string>>
): JsonObject[] {
  return solutionSeeds.map((seed) => {
    const content = seed[language];
    return {
      id: seed.id,
      tone: seed.tone,
      tabLabel: content.tabLabel,
      eyebrow: content.eyebrow,
      title: content.title,
      description: content.description,
      tags: [...content.tags],
      ctaLabel: language === "ar" ? "ابدأ الآن ←" : "Get Started →",
      externalLinkKey: "free_trial",
      slides: seed.mediaRoles.map((role, index) => ({
        id: `${seed.id}-slide-${index + 1}`,
        label: content.slideLabels[index],
        mediaId: mediaIds[role] ?? ""
      }))
    };
  });
}

function hasLegacySeedLabels(content: JsonObject, language: SupportedLanguage) {
  if (!Array.isArray(content.solutions) || content.solutions.length !== solutionSeeds.length) {
    return false;
  }
  return content.solutions.every(
    (candidate, index) =>
      stringValue(objectValue(candidate).tabLabel) === solutionSeeds[index]?.[language].tabLabel
  );
}

function upgradeLegacyContent(
  content: JsonObject,
  language: SupportedLanguage,
  mediaIds: Readonly<Record<string, string>>
) {
  if (!hasLegacySeedLabels(content, language)) return content;
  const desired = buildPublicHomeSolutionTabs(language, mediaIds);
  const current = content.solutions as JsonValue[];
  return {
    ...content,
    carouselLabel: language === "ar" ? "معرض حلول Taskedin" : "Taskedin solution gallery",
    previousLabel: language === "ar" ? "الصورة السابقة" : "Previous image",
    nextLabel: language === "ar" ? "الصورة التالية" : "Next image",
    slideLabel: language === "ar" ? "صورة" : "Image",
    solutions: current.map((candidate, index) => ({
      ...desired[index],
      ...objectValue(candidate),
      id: desired[index]?.id ?? `solution-tab-${index + 1}`,
      tone: desired[index]?.tone ?? "teal",
      description:
        stringValue(objectValue(candidate).description) || desired[index]?.description || "",
      slides: desired[index]?.slides ?? []
    }))
  };
}

export function migratePublicHomeSolutionTabsV2(
  current: PublicHomeBatch1WidgetState,
  mediaIds: Readonly<Record<string, string>>
): MigrationResult {
  const config = structuredClone(current.config);
  const contentAr = structuredClone(current.contentAr);
  const contentEn = structuredClone(current.contentEn);
  const migrations = objectValue(config.seedMigrations);
  const target = current.key === "cards_grid" && presentationPreset(config) === "solutionTabs";

  if (!target || migrations[publicHomeSolutionTabsV2MigrationKey] === true) {
    return { changed: false, config, contentAr, contentEn, key: current.key };
  }
  if (requiredMediaRoles.some((role) => !mediaIds[role]?.trim())) {
    return { changed: false, config, contentAr, contentEn, key: current.key };
  }

  config.autoplay = typeof config.autoplay === "boolean" ? config.autoplay : true;
  config.autoplayIntervalMs =
    typeof config.autoplayIntervalMs === "number" ? config.autoplayIntervalMs : 5_000;
  config.seedMigrations = { ...migrations, [publicHomeSolutionTabsV2MigrationKey]: true };

  return {
    changed: true,
    config,
    contentAr: upgradeLegacyContent(contentAr, "ar", mediaIds),
    contentEn: upgradeLegacyContent(contentEn, "en", mediaIds),
    key: current.key
  };
}
