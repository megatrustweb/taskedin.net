import type { PublicHomeBatch1WidgetState } from "./public-home-batch-1-migration.ts";

type JsonPrimitive = boolean | number | string | null;
type JsonValue = JsonPrimitive | JsonObject | JsonValue[];
type JsonObject = { [key: string]: JsonValue };

type MigrationResult = PublicHomeBatch1WidgetState & { changed: boolean };

export const publicHomeVisibilityRefinementMigrationKey = "publicHomeVisibilityRefinementV1";

const benefitTitlesEn = [
  "Real-Time Dashboards",
  "Meeting Accountability",
  "Progress Reports",
  "Goal Alignment"
];
const benefitTitlesAr = ["لوحات لحظية", "مساءلة الاجتماعات", "تقارير التقدم", "مواءمة الأهداف"];
const benefitIds = [
  "visibility-real-time-dashboards",
  "visibility-meeting-accountability",
  "visibility-progress-reports",
  "visibility-goal-alignment"
];

export const visibilityDescriptionEn =
  "Bring task progress, meeting decisions, reporting, and goals into one shared view so every team knows what needs attention.";
export const visibilityDescriptionAr =
  "اجمع تقدم المهام وقرارات الاجتماعات والتقارير والأهداف في رؤية مشتركة تساعد كل فريق على معرفة ما يحتاج إلى الانتباه.";

function objectValue(value: JsonValue | undefined): JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value : {};
}

function stringValue(value: JsonValue | undefined) {
  return typeof value === "string" ? value.trim() : "";
}

function itemArray(value: JsonValue | undefined) {
  return Array.isArray(value) ? value.map(objectValue) : [];
}

function sameTitles(items: JsonObject[], expected: readonly string[]) {
  return (
    items.length === expected.length &&
    items.every((item, index) => stringValue(item.title) === expected[index])
  );
}

function preset(config: JsonObject) {
  return stringValue(objectValue(config.presentation).preset);
}

export function migratePublicHomeVisibilityRefinementV1(
  current: PublicHomeBatch1WidgetState
): MigrationResult {
  const config = structuredClone(current.config);
  const contentAr = structuredClone(current.contentAr);
  const contentEn = structuredClone(current.contentEn);
  const migrations = objectValue(config.seedMigrations);

  if (
    current.key !== "benefits" ||
    preset(config) !== "mediaSplit" ||
    migrations[publicHomeVisibilityRefinementMigrationKey] === true
  ) {
    return { changed: false, config, contentAr, contentEn, key: current.key };
  }

  const recognizedSection =
    stringValue(contentEn.title) === "Turn Daily Work Into Visible Results" &&
    stringValue(contentAr.title) === "حوّل العمل اليومي إلى نتائج واضحة";
  if (recognizedSection) {
    if (!stringValue(contentEn.description)) contentEn.description = visibilityDescriptionEn;
    if (!stringValue(contentAr.description)) contentAr.description = visibilityDescriptionAr;

    const benefitsEn = itemArray(contentEn.benefits);
    const benefitsAr = itemArray(contentAr.benefits);
    if (sameTitles(benefitsEn, benefitTitlesEn) && sameTitles(benefitsAr, benefitTitlesAr)) {
      contentEn.benefits = benefitsEn.map((item, index) => ({
        ...item,
        id: stringValue(item.id) || benefitIds[index]!
      }));
      contentAr.benefits = benefitsAr.map((item, index) => ({
        ...item,
        id: stringValue(item.id) || benefitIds[index]!
      }));
    }
  }

  config.seedMigrations = {
    ...migrations,
    [publicHomeVisibilityRefinementMigrationKey]: true
  };
  return { changed: true, config, contentAr, contentEn, key: current.key };
}
