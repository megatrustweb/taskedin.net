import type { PublicHomeBatch1WidgetState } from "./public-home-batch-1-migration.ts";

type JsonValue = boolean | number | string | null | JsonObject | JsonValue[];
type JsonObject = { [key: string]: JsonValue };
type SupportedLanguage = "ar" | "en";
type MigrationResult = PublicHomeBatch1WidgetState & { changed: boolean };

export const publicHomeLogoMarqueeV2MigrationKey = "publicHomeLogoMarqueeV2";

const metrics = [
  {
    id: "sample-tasks",
    value: 12_000,
    suffix: "+",
    en: "Sample tasks organized",
    ar: "مهام نموذجية منظّمة"
  },
  {
    id: "sample-updates",
    value: 8_500,
    suffix: "+",
    en: "Sample activity updates",
    ar: "تحديثات نشاط نموذجية"
  },
  {
    id: "sample-reports",
    value: 3_200,
    suffix: "+",
    en: "Sample reports generated",
    ar: "تقارير نموذجية مُنشأة"
  }
] as const;

const legacyMetrics = {
  en: [
    { id: "core-capabilities", label: "Core capabilities", value: 15 },
    { id: "languages", label: "Interface languages", value: 2 },
    { id: "plans", label: "Flexible plans", value: 3 }
  ],
  ar: [
    { id: "core-capabilities", label: "قدرة أساسية", value: 15 },
    { id: "languages", label: "لغتا واجهة", value: 2 },
    { id: "plans", label: "باقات مرنة", value: 3 }
  ]
} as const;

export const logoShowcase = [
  { id: "veyra-labs", iconKey: "aperture", tone: "purple", en: "Veyra Labs", ar: "مختبرات فيرا" },
  { id: "noura-flow", iconKey: "waves", tone: "teal", en: "NouraFlow", ar: "نورا فلو" },
  { id: "qantara-works", iconKey: "hexagon", tone: "blue", en: "Qantara Works", ar: "قنطرة ووركس" },
  { id: "loomera", iconKey: "orbit", tone: "rose", en: "Loomera", ar: "لوميرا" },
  { id: "cedar-peak", iconKey: "mountain", tone: "green", en: "CedarPeak", ar: "سيدر بيك" },
  { id: "brio-nest", iconKey: "boxes", tone: "amber", en: "BrioNest", ar: "بريو نيست" },
  { id: "cirra-cloud", iconKey: "cloud", tone: "cyan", en: "Cirra Cloud", ar: "سيرا كلاود" },
  { id: "mint-arc", iconKey: "compass", tone: "navy", en: "MintArc", ar: "مينت آرك" },
  { id: "nova-grid", iconKey: "circle", tone: "coral", en: "NovaGrid", ar: "نوفا جريد" },
  { id: "sahl-studio", iconKey: "sparkles", tone: "violet", en: "Sahl Studio", ar: "سهل ستوديو" }
] as const;

function objectValue(value: JsonValue | undefined): JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value : {};
}

function stringValue(value: JsonValue | undefined) {
  return typeof value === "string" ? value.trim() : "";
}

function isTarget(state: PublicHomeBatch1WidgetState) {
  return (
    state.key === "logo_grid" &&
    stringValue(objectValue(state.config.presentation).preset) === "default"
  );
}

export function buildPublicHomeLogoMetrics(language: SupportedLanguage): JsonObject[] {
  return metrics.map((metric) => ({
    id: metric.id,
    label: metric[language],
    suffix: metric.suffix,
    value: metric.value
  }));
}

export function buildPublicHomeLogoShowcase(language: SupportedLanguage): JsonObject[] {
  return logoShowcase.map((logo) => ({
    iconKey: logo.iconKey,
    id: logo.id,
    label: logo[language],
    tone: logo.tone
  }));
}

function hasLegacyLogoPlaceholders(content: JsonObject, language: SupportedLanguage) {
  if (!Array.isArray(content.logos) || content.logos.length !== logoShowcase.length) return false;
  return content.logos.every((candidate, index) => {
    const label = stringValue(objectValue(candidate).label);
    return language === "ar" ? label === `علامة تجريبية ${index + 1}` : label === "BRAND co.";
  });
}

function hasLegacyMetrics(content: JsonObject, language: SupportedLanguage) {
  if (
    !Array.isArray(content.metrics) ||
    content.metrics.length !== legacyMetrics[language].length
  ) {
    return false;
  }
  return content.metrics.every((candidate, index) => {
    const value = objectValue(candidate);
    const expected = legacyMetrics[language][index];
    return (
      expected !== undefined &&
      stringValue(value.id) === expected.id &&
      stringValue(value.label) === expected.label &&
      value.value === expected.value
    );
  });
}

function addMetricDefaults(content: JsonObject, language: SupportedLanguage) {
  const legacyMetricsLabel =
    language === "ar" ? "Taskedin بالأرقام" : "Taskedin product at a glance";
  const metricsLabel =
    language === "ar"
      ? "مساحة Taskedin النموذجية بالأرقام"
      : "Taskedin sample workspace at a glance";
  return {
    ...content,
    ...(hasLegacyLogoPlaceholders(content, language)
      ? { logos: buildPublicHomeLogoShowcase(language) }
      : {}),
    ...(!Object.hasOwn(content, "metrics") || hasLegacyMetrics(content, language)
      ? { metrics: buildPublicHomeLogoMetrics(language) }
      : {}),
    ...(!Object.hasOwn(content, "metricsLabel") || content.metricsLabel === legacyMetricsLabel
      ? { metricsLabel }
      : {})
  };
}

export function migratePublicHomeLogoMarqueeV2(
  current: PublicHomeBatch1WidgetState
): MigrationResult {
  const migrations = objectValue(current.config.seedMigrations);
  if (!isTarget(current) || migrations[publicHomeLogoMarqueeV2MigrationKey] === true) {
    return { ...current, changed: false };
  }

  return {
    ...current,
    changed: true,
    config: {
      ...current.config,
      seedMigrations: { ...migrations, [publicHomeLogoMarqueeV2MigrationKey]: true }
    },
    contentAr: addMetricDefaults(current.contentAr, "ar"),
    contentEn: addMetricDefaults(current.contentEn, "en")
  };
}
