type JsonObject = Record<string, unknown>;

export const useCasesSectionMigrationKey = "useCasesSectionV1";

const legacyEyebrows = {
  ar: "مميزاتنا",
  en: "OUR FEATURES"
} as const;

const useCasesEyebrows = {
  ar: "حالات الاستخدام",
  en: "USE CASES"
} as const;

function objectValue(value: unknown): JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as JsonObject)
    : {};
}

function migrateEyebrow(content: JsonObject, language: keyof typeof useCasesEyebrows) {
  const eyebrow = typeof content.eyebrow === "string" ? content.eyebrow.trim() : "";
  if (eyebrow && eyebrow !== legacyEyebrows[language]) return content;

  return { ...content, eyebrow: useCasesEyebrows[language] };
}

export function migrateUseCasesSectionV1(input: {
  config: JsonObject;
  contentAr: JsonObject;
  contentEn: JsonObject;
}) {
  const migrations = objectValue(input.config.seedMigrations);
  if (migrations[useCasesSectionMigrationKey] === true) {
    return { changed: false, ...input };
  }

  const presentation = objectValue(input.config.presentation);

  return {
    changed: true,
    config: {
      ...input.config,
      presentation: { ...presentation, preset: "useCasesSlider" },
      seedMigrations: { ...migrations, [useCasesSectionMigrationKey]: true }
    },
    contentAr: migrateEyebrow(input.contentAr, "ar"),
    contentEn: migrateEyebrow(input.contentEn, "en")
  };
}
