type JsonPrimitive = boolean | number | string | null;
type JsonValue = JsonPrimitive | JsonObject | JsonValue[];
type JsonObject = { [key: string]: JsonValue };

export type PublicHomeBatch1WidgetState = {
  config: JsonObject;
  contentAr: JsonObject;
  contentEn: JsonObject;
  key: string;
};

type PublicHomeBatch1MigrationResult = PublicHomeBatch1WidgetState & { changed: boolean };

const capabilityTitles = [
  "Task Management",
  "Meeting Intelligence",
  "Performance Reports",
  "Accountability Engine"
];
const capabilityIds = [
  "capability-task-management",
  "capability-meeting-intelligence",
  "capability-performance-reports",
  "capability-accountability-engine"
];
const capabilityTones = ["purple", "teal", "orange", "green"];
const capabilityTitlesAr = ["إدارة المهام", "ذكاء الاجتماعات", "تقارير الأداء", "محرك المساءلة"];

const useCaseTitles = [
  "Task Management",
  "Meeting Minutes",
  "Dashboards & Reports",
  "Time Tracking",
  "Knowledge Base",
  "Approvals"
];
const useCaseIds = [
  "use-case-task-management",
  "use-case-meeting-minutes",
  "use-case-dashboards-reports",
  "use-case-time-tracking",
  "use-case-knowledge-base",
  "use-case-approvals"
];
const useCaseTones = ["teal", "pink", "orange", "lavender", "teal", "pink"];
const useCaseTitlesAr = [
  "إدارة المهام",
  "محاضر الاجتماعات",
  "اللوحات والتقارير",
  "تتبع الوقت",
  "قاعدة المعرفة",
  "الموافقات"
];

export const publicHomeBatch1MigrationKey = "publicHomeBatch1V1";

const allowedTones = new Set(["teal", "purple", "orange", "green", "pink", "lavender"]);

function objectValue(value: JsonValue | undefined): JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value : {};
}

function arrayValue(value: JsonValue | undefined): JsonObject[] {
  return Array.isArray(value) ? value.map(objectValue) : [];
}

function stringValue(value: JsonValue | undefined) {
  return typeof value === "string" ? value.trim() : "";
}

function sameStrings(actual: readonly string[], expected: readonly string[]) {
  return (
    actual.length === expected.length && actual.every((value, index) => value === expected[index])
  );
}

function presentationPreset(config: JsonObject) {
  return stringValue(objectValue(config.presentation).preset);
}

function hasCompletedMigration(config: JsonObject) {
  return objectValue(config.seedMigrations)[publicHomeBatch1MigrationKey] === true;
}

function targetMigrationWidget(key: string, preset: string) {
  return (
    (key === "benefits" && (preset === "mediaSplit" || preset === "editorialFeature")) ||
    (key === "feature_listing" &&
      (preset === "capabilityColumns" || preset === "useCasesSlider")) ||
    (key === "pricing_teaser" && preset === "default")
  );
}

function completeMigration(config: JsonObject) {
  const migrations = objectValue(config.seedMigrations);
  config.seedMigrations = { ...migrations, [publicHomeBatch1MigrationKey]: true };
}

function sameJson(actual: JsonValue | undefined, expected: JsonValue): boolean {
  if (Array.isArray(expected)) {
    return (
      Array.isArray(actual) &&
      actual.length === expected.length &&
      expected.every((value, index) => sameJson(actual[index], value))
    );
  }
  if (typeof expected === "object" && expected !== null) {
    if (typeof actual !== "object" || actual === null || Array.isArray(actual)) return false;
    const actualKeys = Object.keys(actual);
    const expectedKeys = Object.keys(expected);
    return (
      sameStrings(actualKeys.sort(), expectedKeys.sort()) &&
      expectedKeys.every((key) => sameJson(actual[key], expected[key]!))
    );
  }
  return actual === expected;
}

const clarityVisualEn: JsonObject = {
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

const clarityVisualAr: JsonObject = {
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

const makersVisualEn: JsonObject = {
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

const makersVisualAr: JsonObject = {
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

const makersMetricsEn: JsonValue = [
  { value: "94%", label: "OKR Visibility" },
  { value: "2×", label: "Faster Decisions" },
  { value: "100%", label: "Accountability" }
];

const makersMetricsAr: JsonValue = [
  { value: "94%", label: "وضوح الأهداف" },
  { value: "2×", label: "قرارات أسرع" },
  { value: "100%", label: "المساءلة" }
];

const pricingPlansEn: JsonValue = [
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

const pricingPlansAr: JsonValue = [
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

function isUntouchedHighlightSet(content: JsonObject, expectedTitles: readonly string[]) {
  const highlights = arrayValue(content.featureHighlights);
  return (
    sameStrings(
      highlights.map((item) => stringValue(item.title)),
      expectedTitles
    ) &&
    highlights.every(
      (item) => item.id === undefined && item.mediaId === undefined && item.tone === undefined
    )
  );
}

function assignIfMissing(target: JsonObject, key: string, value: JsonValue) {
  if (target[key] !== undefined) return false;
  target[key] = value;
  return true;
}

function removeKeys(target: JsonObject, keys: readonly string[]) {
  let changed = false;
  for (const key of keys) {
    if (target[key] === undefined) continue;
    delete target[key];
    changed = true;
  }
  return changed;
}

function enrichHighlights(
  content: JsonObject,
  ids: readonly string[],
  tones: readonly string[],
  mediaId: string
) {
  const highlights = arrayValue(content.featureHighlights);
  if (highlights.length !== ids.length) return false;
  let changed = false;
  content.featureHighlights = highlights.map((item, index) => {
    const next = { ...item };
    changed =
      assignIfMissing(next, "id", ids[index] ?? `feature-highlight-${index + 1}`) || changed;
    changed = assignIfMissing(next, "mediaId", mediaId) || changed;
    if (!allowedTones.has(stringValue(next.tone))) {
      next.tone = tones[index] ?? "teal";
      changed = true;
    }
    return next;
  });
  return changed;
}

function removeLegacyPricingPlans(content: JsonObject, expectedPlans: JsonValue) {
  if (!sameJson(content.plans, expectedPlans)) return false;
  delete content.plans;
  return true;
}

function removeLegacySavingsLabel(content: JsonObject, expected: string) {
  const billing = objectValue(content.billing);
  if (stringValue(billing.savingsLabel) !== expected) return false;
  const nextBilling = { ...billing };
  delete nextBilling.savingsLabel;
  content.billing = nextBilling;
  return true;
}

function addPricingLabels(content: JsonObject, language: "ar" | "en") {
  const labels =
    language === "ar"
      ? {
          beforePriceLabel: "السعر السابق",
          currentPriceLabel: "السعر الحالي",
          featuresLabel: "المميزات المشمولة",
          missingPriceLabel: "السعر بانتظار الاعتماد",
          popularLabel: "الأكثر شيوعًا"
        }
      : {
          beforePriceLabel: "Previous price",
          currentPriceLabel: "Current price",
          featuresLabel: "Included features",
          missingPriceLabel: "Price pending approval",
          popularLabel: "Most popular"
        };
  return Object.entries(labels).reduce(
    (changed, [key, value]) => assignIfMissing(content, key, value) || changed,
    false
  );
}

export function migratePublicHomeBatch1V1(
  current: PublicHomeBatch1WidgetState,
  mediaIds: Readonly<Record<string, string>>
): PublicHomeBatch1MigrationResult {
  const config = structuredClone(current.config);
  const contentAr = structuredClone(current.contentAr);
  const contentEn = structuredClone(current.contentEn);
  const preset = presentationPreset(config);
  if (!targetMigrationWidget(current.key, preset) || hasCompletedMigration(config)) {
    return { changed: false, config, contentAr, contentEn, key: current.key };
  }

  if (
    current.key === "benefits" &&
    preset === "mediaSplit" &&
    stringValue(contentEn.title) === "Turn Daily Work Into Visible Results" &&
    stringValue(contentAr.title) === "حوّل العمل اليومي إلى نتائج واضحة" &&
    sameJson(contentEn.visual, clarityVisualEn) &&
    sameJson(contentAr.visual, clarityVisualAr)
  ) {
    if (!stringValue(config.mediaId)) {
      config.mediaId = mediaIds["home-decision-clarity"] ?? "";
    }
    removeKeys(contentEn, ["visual"]);
    removeKeys(contentAr, ["visual"]);
  }

  if (
    current.key === "benefits" &&
    preset === "editorialFeature" &&
    stringValue(contentEn.title) === "Designed for Decision Makers" &&
    stringValue(contentAr.title) === "مصمم لصنّاع القرار" &&
    sameJson(contentEn.visual, makersVisualEn) &&
    sameJson(contentAr.visual, makersVisualAr) &&
    sameJson(contentEn.impactMetrics, makersMetricsEn) &&
    sameJson(contentAr.impactMetrics, makersMetricsAr)
  ) {
    if (!stringValue(config.mediaId)) {
      config.mediaId = mediaIds["home-decision-makers"] ?? "";
    }
    removeKeys(contentEn, ["impactMetrics", "visual"]);
    removeKeys(contentAr, ["impactMetrics", "visual"]);
  }

  if (current.key === "feature_listing" && preset === "capabilityColumns") {
    if (
      isUntouchedHighlightSet(contentEn, capabilityTitles) &&
      isUntouchedHighlightSet(contentAr, capabilityTitlesAr)
    ) {
      const mediaId = mediaIds["home-platform-capabilities"] ?? "";
      if (mediaId) {
        enrichHighlights(contentEn, capabilityIds, capabilityTones, mediaId);
        enrichHighlights(contentAr, capabilityIds, capabilityTones, mediaId);
      }
    }
  }

  if (current.key === "feature_listing" && preset === "useCasesSlider") {
    if (
      isUntouchedHighlightSet(contentEn, useCaseTitles) &&
      isUntouchedHighlightSet(contentAr, useCaseTitlesAr)
    ) {
      const mediaId = mediaIds["home-use-cases"] ?? "";
      if (mediaId) {
        enrichHighlights(contentEn, useCaseIds, useCaseTones, mediaId);
        if (arrayValue(contentAr.featureHighlights).length === useCaseIds.length) {
          enrichHighlights(contentAr, useCaseIds, useCaseTones, mediaId);
        }
      }
      assignIfMissing(config, "autoplay", true);
      assignIfMissing(config, "autoplayIntervalMs", 3500);
      assignIfMissing(config, "loop", true);
    }
  }

  if (
    current.key === "pricing_teaser" &&
    preset === "default" &&
    stringValue(contentEn.title) === "Simple, Transparent Pricing"
  ) {
    if (sameJson(contentEn.plans, pricingPlansEn) && sameJson(contentAr.plans, pricingPlansAr)) {
      removeLegacyPricingPlans(contentEn, pricingPlansEn);
      removeLegacyPricingPlans(contentAr, pricingPlansAr);
      removeLegacySavingsLabel(contentEn, "Save 20%");
      removeLegacySavingsLabel(contentAr, "وفّر 20%");
      addPricingLabels(contentEn, "en");
      addPricingLabels(contentAr, "ar");
    }
  }

  completeMigration(config);

  return { changed: true, config, contentAr, contentEn, key: current.key };
}
