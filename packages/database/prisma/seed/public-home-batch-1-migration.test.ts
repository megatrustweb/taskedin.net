import { describe, expect, it } from "vitest";

import {
  migratePublicHomeBatch1V1,
  publicHomeBatch1MigrationKey,
  type PublicHomeBatch1WidgetState
} from "./public-home-batch-1-migration.ts";

const mediaIds = {
  "home-decision-clarity": "clarity-media",
  "home-decision-makers": "makers-media",
  "home-platform-capabilities": "capabilities-media",
  "home-use-cases": "use-cases-media"
};

const clarityVisualEn = {
  alt: "Analytics overview with completion, efficiency, and meeting metrics.",
  title: "Analytics Overview",
  range: "Last 30 days",
  metrics: [
    { label: "Tasks Completed", value: "247" },
    { label: "Team Efficiency", value: "94%" },
    { label: "Meetings Logged", value: "18" }
  ],
  completionLabel: "Completion",
  completionValue: "83%",
  chartLabel: "Weekly Task Completion"
};

const clarityVisualAr = {
  alt: "نظرة تحليلية تعرض مؤشرات الإنجاز والكفاءة والاجتماعات.",
  title: "نظرة تحليلية",
  range: "آخر 30 يومًا",
  metrics: [
    { label: "المهام المكتملة", value: "247" },
    { label: "كفاءة الفريق", value: "94%" },
    { label: "الاجتماعات المسجلة", value: "18" }
  ],
  completionLabel: "نسبة الإنجاز",
  completionValue: "83%",
  chartLabel: "إنجاز المهام أسبوعيًا"
};

const makersVisualEn = {
  alt: "Leadership dashboard with OKR, department progress, and weekly trend metrics.",
  scoreCards: [
    { label: "OKR Score", value: "94%" },
    { label: "Tasks on Track", value: "187/200" },
    { label: "Escalations", value: "• 2" }
  ],
  progressTitle: "Department Progress",
  progress: [
    { label: "Operations", value: "88%", amount: 88 },
    { label: "Finance", value: "72%", amount: 72 },
    { label: "HR", value: "91%", amount: 91 },
    { label: "Technology", value: "65%", amount: 65 }
  ],
  trendTitle: "Weekly trend",
  trendLabel: "OKR score"
};

const makersVisualAr = {
  alt: "لوحة قيادة تعرض الأهداف وتقدم الأقسام والاتجاه الأسبوعي.",
  scoreCards: [
    { label: "نتيجة الأهداف", value: "94%" },
    { label: "المهام على المسار", value: "187/200" },
    { label: "التصعيدات", value: "• 2" }
  ],
  progressTitle: "تقدم الأقسام",
  progress: [
    { label: "العمليات", value: "88%", amount: 88 },
    { label: "المالية", value: "72%", amount: 72 },
    { label: "الموارد البشرية", value: "91%", amount: 91 },
    { label: "التقنية", value: "65%", amount: 65 }
  ],
  trendTitle: "الاتجاه الأسبوعي",
  trendLabel: "نتيجة الأهداف"
};

const makersMetricsEn = [
  { value: "94%", label: "OKR Visibility" },
  { value: "2×", label: "Faster Decisions" },
  { value: "100%", label: "Accountability" }
];

const makersMetricsAr = [
  { value: "94%", label: "وضوح الأهداف" },
  { value: "2×", label: "قرارات أسرع" },
  { value: "100%", label: "المساءلة" }
];

const pricingPlansEn: PublicHomeBatch1WidgetState["contentEn"]["plans"] = [
  {
    name: "Starter",
    price: "Free",
    period: "",
    description: "Everything you need to get started with small projects.",
    features: [
      "Up to 3 active projects",
      "Core analytics dashboard",
      "Basic team collaboration",
      "Community forum access",
      "Email support"
    ],
    ctaLabel: "Get started for free"
  },
  {
    name: "Professional",
    price: "$29",
    period: "/mo",
    description: "Advanced features and higher limits for growing teams.",
    features: [
      "Unlimited projects",
      "Advanced BI & Dashboards",
      "Priority email support",
      "Custom API access",
      "100GB Cloud storage"
    ],
    ctaLabel: "Start 14-day trial",
    highlighted: true
  },
  {
    name: "Enterprise",
    price: "Custom",
    period: "",
    description: "Global-scale solutions with dedicated infrastructure.",
    features: [
      "SSO & SAML integration",
      "Custom SLAs & Security",
      "Dedicated account manager",
      "On-premise deployment",
      "White-label options"
    ],
    ctaLabel: "Contact sales"
  }
];

const pricingPlansAr: PublicHomeBatch1WidgetState["contentAr"]["plans"] = [
  {
    name: "البداية",
    price: "مجاني",
    period: "",
    description: "الأساسيات التي تحتاجها للبدء في المشروعات الصغيرة.",
    features: [
      "حتى 3 مشروعات نشطة",
      "لوحة تحليلات أساسية",
      "تعاون أساسي للفريق",
      "دعم المجتمع",
      "دعم بالبريد"
    ],
    ctaLabel: "ابدأ مجانًا"
  },
  {
    name: "الاحترافية",
    price: "$29",
    period: "/شهر",
    description: "مزايا متقدمة وحدود أعلى للفرق النامية.",
    features: [
      "مشروعات غير محدودة",
      "تحليلات ولوحات متقدمة",
      "دعم ذو أولوية",
      "واجهة API مخصصة",
      "تخزين سحابي 100GB"
    ],
    ctaLabel: "ابدأ تجربة 14 يومًا",
    highlighted: true
  },
  {
    name: "المؤسسات",
    price: "مخصص",
    period: "",
    description: "حلول واسعة النطاق ببنية تحتية مخصصة.",
    features: [
      "تكامل SSO وSAML",
      "اتفاقيات أمان مخصصة",
      "مدير حساب مخصص",
      "نشر محلي",
      "خيارات علامة بيضاء"
    ],
    ctaLabel: "تواصل مع المبيعات"
  }
];

function state(
  key: string,
  preset: string,
  contentEn: PublicHomeBatch1WidgetState["contentEn"],
  contentAr: PublicHomeBatch1WidgetState["contentAr"] = {}
): PublicHomeBatch1WidgetState {
  return {
    config: { presentation: { preset, widgetKey: key } },
    contentAr,
    contentEn,
    key
  };
}

describe("migratePublicHomeBatch1V1", () => {
  it("adds approved media to recognized legacy Decision sections only", () => {
    const clarity = migratePublicHomeBatch1V1(
      state(
        "benefits",
        "mediaSplit",
        {
          title: "Turn Daily Work Into Visible Results",
          visual: clarityVisualEn
        },
        {
          title: "حوّل العمل اليومي إلى نتائج واضحة",
          visual: clarityVisualAr
        }
      ),
      mediaIds
    );
    const makers = migratePublicHomeBatch1V1(
      state(
        "benefits",
        "editorialFeature",
        {
          impactMetrics: makersMetricsEn,
          title: "Designed for Decision Makers",
          visual: makersVisualEn
        },
        {
          impactMetrics: makersMetricsAr,
          title: "مصمم لصنّاع القرار",
          visual: makersVisualAr
        }
      ),
      mediaIds
    );
    const customized = migratePublicHomeBatch1V1(
      state(
        "benefits",
        "mediaSplit",
        {
          title: "Turn Daily Work Into Visible Results",
          visual: { ...clarityVisualEn, range: "Custom range" }
        },
        { title: "حوّل العمل اليومي إلى نتائج واضحة", visual: clarityVisualAr }
      ),
      mediaIds
    );

    expect(clarity.changed).toBe(true);
    expect(clarity.config.mediaId).toBe("clarity-media");
    expect(clarity.contentEn).not.toHaveProperty("visual");
    expect(makers.config.mediaId).toBe("makers-media");
    expect(makers.contentEn).not.toHaveProperty("visual");
    expect(makers.contentEn).not.toHaveProperty("impactMetrics");
    expect(customized.changed).toBe(true);
    expect(customized.config).not.toHaveProperty("mediaId");
    expect(customized.contentEn.visual).toMatchObject({ range: "Custom range" });
    expect(customized.config.seedMigrations).toMatchObject({
      [publicHomeBatch1MigrationKey]: true
    });
  });

  it("enriches legacy capabilities and Use Cases without replacing localized copy", () => {
    const capabilities = migratePublicHomeBatch1V1(
      state(
        "feature_listing",
        "capabilityColumns",
        {
          featureHighlights: [
            { title: "Task Management", description: "Keep this copy" },
            { title: "Meeting Intelligence" },
            { title: "Performance Reports" },
            { title: "Accountability Engine" }
          ]
        },
        {
          featureHighlights: [
            { title: "إدارة المهام", description: "احتفظ بهذا النص" },
            { title: "ذكاء الاجتماعات" },
            { title: "تقارير الأداء" },
            { title: "محرك المساءلة" }
          ]
        }
      ),
      mediaIds
    );
    const useCases = migratePublicHomeBatch1V1(
      state(
        "feature_listing",
        "useCasesSlider",
        {
          featureHighlights: [
            { title: "Task Management" },
            { title: "Meeting Minutes" },
            { title: "Dashboards & Reports" },
            { title: "Time Tracking" },
            { title: "Knowledge Base" },
            { title: "Approvals" }
          ]
        },
        {
          featureHighlights: [
            { title: "إدارة المهام" },
            { title: "محاضر الاجتماعات" },
            { title: "اللوحات والتقارير" },
            { title: "تتبع الوقت" },
            { title: "قاعدة المعرفة" },
            { title: "الموافقات" }
          ]
        }
      ),
      mediaIds
    );

    expect(capabilities.changed).toBe(true);
    expect(capabilities.contentEn.featureHighlights).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          description: "Keep this copy",
          id: "capability-task-management",
          mediaId: "capabilities-media",
          tone: "purple"
        })
      ])
    );
    expect(capabilities.contentAr.featureHighlights).toEqual(
      expect.arrayContaining([expect.objectContaining({ description: "احتفظ بهذا النص" })])
    );
    expect(useCases.config).toMatchObject({
      autoplay: true,
      autoplayIntervalMs: 3500,
      loop: true
    });
    expect(useCases.contentEn.featureHighlights).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ mediaId: "use-cases-media", tone: "teal" }),
        expect.objectContaining({ tone: "pink" }),
        expect.objectContaining({ tone: "orange" }),
        expect.objectContaining({ tone: "lavender" })
      ])
    );
  });

  it("removes only recognized local pricing placeholders and is idempotent", () => {
    const legacy = state(
      "pricing_teaser",
      "default",
      {
        billing: { monthlyLabel: "Monthly", savingsLabel: "Save 20%", yearlyLabel: "Yearly" },
        plans: pricingPlansEn,
        title: "Simple, Transparent Pricing"
      },
      {
        billing: { monthlyLabel: "شهري", savingsLabel: "وفّر 20%", yearlyLabel: "سنوي" },
        plans: pricingPlansAr
      }
    );
    const first = migratePublicHomeBatch1V1(legacy, mediaIds);
    const second = migratePublicHomeBatch1V1(first, mediaIds);

    expect(first.changed).toBe(true);
    expect(first.contentEn).not.toHaveProperty("plans");
    expect(first.contentAr).not.toHaveProperty("plans");
    expect(first.contentEn.billing).toEqual({ monthlyLabel: "Monthly", yearlyLabel: "Yearly" });
    expect(first.contentEn).toMatchObject({ missingPriceLabel: "Price pending approval" });
    expect(first.config.seedMigrations).toMatchObject({ [publicHomeBatch1MigrationKey]: true });
    expect(second.changed).toBe(false);
  });

  it("preserves customized same-name pricing and intentionally cleared media on repeated seeds", () => {
    const customPlans = structuredClone(pricingPlansEn);
    if (!Array.isArray(customPlans)) throw new Error("Expected legacy pricing plans fixture.");
    const professional = customPlans[1];
    if (typeof professional !== "object" || professional === null || Array.isArray(professional)) {
      throw new Error("Expected the Professional legacy pricing plan fixture.");
    }
    professional.price = "$99";
    const customized = migratePublicHomeBatch1V1(
      state(
        "pricing_teaser",
        "default",
        {
          billing: { monthlyLabel: "Monthly", savingsLabel: "Save 20%", yearlyLabel: "Yearly" },
          plans: customPlans,
          title: "Simple, Transparent Pricing"
        },
        {
          billing: { monthlyLabel: "شهري", savingsLabel: "وفّر 20%", yearlyLabel: "سنوي" },
          plans: pricingPlansAr
        }
      ),
      mediaIds
    );
    const migratedClarity = migratePublicHomeBatch1V1(
      state(
        "benefits",
        "mediaSplit",
        { title: "Turn Daily Work Into Visible Results", visual: clarityVisualEn },
        { title: "حوّل العمل اليومي إلى نتائج واضحة", visual: clarityVisualAr }
      ),
      mediaIds
    );
    const cleared = structuredClone(migratedClarity);
    delete cleared.config.mediaId;
    const repeated = migratePublicHomeBatch1V1(cleared, mediaIds);

    expect(customized.contentEn.plans).toEqual(customPlans);
    expect(customized.contentEn.billing).toMatchObject({ savingsLabel: "Save 20%" });
    expect(repeated.changed).toBe(false);
    expect(repeated.config).not.toHaveProperty("mediaId");
  });
});
