import type { PublicHomeBatch1WidgetState } from "./public-home-batch-1-migration.ts";

type JsonPrimitive = boolean | number | string | null;
type JsonValue = JsonPrimitive | JsonObject | JsonValue[];
type JsonObject = { [key: string]: JsonValue };

type MigrationResult = PublicHomeBatch1WidgetState & { changed: boolean };

export const publicPricingContentMigrationKey = "publicPricingContentV2";

const legacyByIdentity: Record<string, { ar: JsonObject; en: JsonObject; config?: JsonObject }> = {
  "HOME:pricing_teaser:default": {
    en: {
      eyebrow: "OUR PRICING",
      title: "Simple, Transparent Pricing",
      description:
        "Choose the plan that fits your needs. No hidden fees, no long-term contracts. Scale up or down at any time.",
      billing: { monthlyLabel: "Monthly", yearlyLabel: "Yearly" },
      beforePriceLabel: "Previous price",
      currentPriceLabel: "Current price",
      featuresLabel: "Included features",
      missingPriceLabel: "Price pending approval",
      popularLabel: "Most popular",
      pricingNote: "Questions? Chat with our team or schedule a personalized demo.",
      primaryCtaLabel: "See all pricing features"
    },
    ar: {
      eyebrow: "الأسعار",
      title: "أسعار بسيطة وواضحة",
      description: "اختر الباقة المناسبة لاحتياجات فريقك ضمن بيانات محلية تجريبية قابلة للإدارة.",
      billing: { monthlyLabel: "شهري", yearlyLabel: "سنوي" },
      beforePriceLabel: "السعر السابق",
      currentPriceLabel: "السعر الحالي",
      featuresLabel: "المميزات المشمولة",
      missingPriceLabel: "السعر بانتظار الاعتماد",
      popularLabel: "الأكثر شيوعًا",
      pricingNote: "لديك أسئلة؟ تواصل مع الفريق أو احجز عرضًا مخصصًا.",
      primaryCtaLabel: "عرض كل مزايا الأسعار"
    },
    config: { primaryCtaLink: "/pricing" }
  },
  "PRICING:inner_hero:pricingHero": {
    en: {
      eyebrow: "Pricing",
      title: "Choose a plan that fits your team",
      description:
        "Compare the available plans and modules. Final commercial prices and terms remain pending content-owner approval."
    },
    ar: {
      eyebrow: "الأسعار",
      title: "اختر الباقة المناسبة لفريقك",
      description:
        "قارن بين الباقات والوحدات المتاحة. تظل الأسعار والشروط التجارية النهائية بانتظار اعتماد مسؤول المحتوى."
    }
  },
  "PRICING:pricing_plans:pricingPlans": {
    en: {
      eyebrow: "PLANS",
      title: "Plans for different ways of working",
      description: "Switch between monthly and yearly billing to compare the approved values.",
      monthlyLabel: "Monthly",
      yearlyLabel: "Yearly",
      popularLabel: "Most popular",
      currentPriceLabel: "Current price",
      beforePriceLabel: "Before discount",
      missingPriceLabel: "Price pending approval",
      monthlyPeriodLabel: "/ month",
      yearlyPeriodLabel: "/ year",
      featuresLabel: "Included features",
      modulesLabel: "Included modules"
    },
    ar: {
      eyebrow: "الباقات",
      title: "باقات تناسب طرق العمل المختلفة",
      description: "بدّل بين الفوترة الشهرية والسنوية لمقارنة القيم المعتمدة.",
      monthlyLabel: "شهريًا",
      yearlyLabel: "سنويًا",
      popularLabel: "الأكثر شيوعًا",
      currentPriceLabel: "السعر الحالي",
      beforePriceLabel: "قبل الخصم",
      missingPriceLabel: "السعر بانتظار الاعتماد",
      monthlyPeriodLabel: "/ شهر",
      yearlyPeriodLabel: "/ سنة",
      featuresLabel: "المميزات المشمولة",
      modulesLabel: "الوحدات المشمولة"
    },
    config: { defaultBillingPeriod: "monthly" }
  },
  "PRICING:comparison_table:pricingComparison": {
    en: { missingValueLabel: "Pending" },
    ar: { missingValueLabel: "بانتظار الاعتماد" }
  },
  "PRICING:faq_accordion:pricingFaq": {
    en: { description: "Commercial answers remain independently managed in Arabic and English." },
    ar: { description: "تُدار الإجابات التجارية بشكل مستقل بالعربية والإنجليزية." }
  },
  "PRICING:cta_banner:pricingCta": {
    en: {
      title: "Find the right next step for your team",
      description:
        "Start a trial through the managed external destination or contact the Taskedin team."
    },
    ar: {
      title: "اختر الخطوة التالية المناسبة لفريقك",
      description: "ابدأ تجربة عبر الوجهة الخارجية المُدارة أو تواصل مع فريق Taskedin."
    }
  }
};

function objectValue(value: JsonValue | undefined): JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value : {};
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
    const actualObject = actual as JsonObject;
    const expectedObject = expected as JsonObject;
    return Object.keys(expectedObject).every((key) =>
      sameJson(actualObject[key], expectedObject[key]!)
    );
  }
  return actual === expected;
}

function migrateObject(
  current: JsonObject,
  legacy: JsonObject,
  desired: JsonObject,
  recognized: boolean
) {
  for (const [key, legacyValue] of Object.entries(legacy)) {
    const currentValue = current[key];
    const desiredValue = desired[key];
    if (desiredValue === undefined) continue;
    if (
      typeof legacyValue === "object" &&
      legacyValue !== null &&
      !Array.isArray(legacyValue) &&
      typeof currentValue === "object" &&
      currentValue !== null &&
      !Array.isArray(currentValue) &&
      typeof desiredValue === "object" &&
      desiredValue !== null &&
      !Array.isArray(desiredValue)
    ) {
      migrateObject(
        currentValue as JsonObject,
        legacyValue as JsonObject,
        desiredValue as JsonObject,
        recognized
      );
    } else if (sameJson(currentValue, legacyValue)) {
      current[key] = structuredClone(desiredValue);
    }
  }

  if (!recognized) return;
  for (const [key, desiredValue] of Object.entries(desired)) {
    if (!(key in current)) current[key] = structuredClone(desiredValue);
  }
}

function presentationPreset(config: JsonObject) {
  const presentation = objectValue(config.presentation);
  return typeof presentation.preset === "string" ? presentation.preset : "default";
}

function recognizedContent(current: JsonObject, legacy: JsonObject) {
  return ["title", "eyebrow", "description", "missingPriceLabel", "missingValueLabel"].some(
    (field) => legacy[field] !== undefined && sameJson(current[field], legacy[field]!)
  );
}

export function migratePublicPricingContentV2(
  purpose: "HOME" | "PRICING",
  current: PublicHomeBatch1WidgetState,
  desired: PublicHomeBatch1WidgetState
): MigrationResult {
  const config = structuredClone(current.config);
  const contentAr = structuredClone(current.contentAr);
  const contentEn = structuredClone(current.contentEn);
  const migrations = objectValue(config.seedMigrations);
  const identity = `${purpose}:${current.key}:${presentationPreset(config)}`;
  const legacy = legacyByIdentity[identity];

  if (!legacy || migrations[publicPricingContentMigrationKey] === true) {
    return { changed: false, config, contentAr, contentEn, key: current.key };
  }

  const recognizedEn = recognizedContent(contentEn, legacy.en);
  const recognizedAr = recognizedContent(contentAr, legacy.ar);
  migrateObject(contentEn, legacy.en, desired.contentEn, recognizedEn);
  migrateObject(contentAr, legacy.ar, desired.contentAr, recognizedAr);

  const recognizedConfig =
    config.localPlaceholder === true ||
    (legacy.config !== undefined && sameJson(config, legacy.config)) ||
    recognizedEn ||
    recognizedAr;
  if (legacy.config) migrateObject(config, legacy.config, desired.config, recognizedConfig);
  if (recognizedConfig) {
    for (const [key, value] of Object.entries(desired.config)) {
      if (key !== "presentation" && !(key in config)) config[key] = structuredClone(value);
    }
    if (config.localPlaceholder === true) delete config.localPlaceholder;
  }

  config.seedMigrations = { ...migrations, [publicPricingContentMigrationKey]: true };
  return { changed: true, config, contentAr, contentEn, key: current.key };
}
