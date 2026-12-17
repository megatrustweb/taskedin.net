import type { PublicHomeBatch1WidgetState } from "./public-home-batch-1-migration.ts";

type JsonPrimitive = boolean | number | string | null;
type JsonValue = JsonPrimitive | JsonObject | JsonValue[];
type JsonObject = { [key: string]: JsonValue };
type MigrationResult = PublicHomeBatch1WidgetState & { changed: boolean };

export const useCasesMotionCarouselMigrationKey = "useCasesMotionCarouselV1";
export const useCasesFullBleedMigrationKey = "useCasesFullBleedV2";

const useCases = {
  en: {
    carouselLabel: "Taskedin use cases",
    nextLabel: "Next use case",
    previousLabel: "Previous use case",
    slideLabel: "Use case",
    actionLabel: "Learn more →",
    cards: [
      ["use-case-task-management", "Task Management", "/features/task-execution-tracking"],
      ["use-case-meeting-minutes", "Meeting Minutes", "/features/meeting-minutes"],
      ["use-case-dashboards-reports", "Dashboards & Reports", "/features/smart-dashboards"],
      ["use-case-time-tracking", "Time Tracking", "/features/time-tracking"],
      ["use-case-knowledge-base", "Knowledge Base", "/features/knowledge-base"],
      ["use-case-approvals", "Approvals", "/features/approvals"]
    ]
  },
  ar: {
    carouselLabel: "حالات استخدام Taskedin",
    nextLabel: "حالة الاستخدام التالية",
    previousLabel: "حالة الاستخدام السابقة",
    slideLabel: "حالة",
    actionLabel: "اعرف المزيد ←",
    cards: [
      ["use-case-task-management", "إدارة المهام", "/features/task-execution-tracking"],
      ["use-case-meeting-minutes", "محاضر الاجتماعات", "/features/meeting-minutes"],
      ["use-case-dashboards-reports", "اللوحات والتقارير", "/features/smart-dashboards"],
      ["use-case-time-tracking", "تتبع الوقت", "/features/time-tracking"],
      ["use-case-knowledge-base", "قاعدة المعرفة", "/features/knowledge-base"],
      ["use-case-approvals", "الموافقات", "/features/approvals"]
    ]
  }
} as const;

const fullBleedCopy = {
  en: {
    actionLabel: "Get started →",
    legacyActionLabel: "Learn more →",
    primaryCtaLabel: "See all →"
  },
  ar: {
    actionLabel: "ابدأ الآن ←",
    legacyActionLabel: "اعرف المزيد ←",
    primaryCtaLabel: "عرض الكل ←"
  }
} as const;

function objectValue(value: JsonValue | undefined): JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value : {};
}

function arrayValue(value: JsonValue | undefined): JsonObject[] {
  return Array.isArray(value) ? value.map(objectValue) : [];
}

function stringValue(value: JsonValue | undefined) {
  return typeof value === "string" ? value.trim() : "";
}

function isUseCasesPreset(config: JsonObject) {
  return stringValue(objectValue(config.presentation).preset) === "useCasesSlider";
}

function hasSeededCards(content: JsonObject, language: keyof typeof useCases) {
  const cards = arrayValue(content.featureHighlights);
  const expected = useCases[language].cards;
  return (
    cards.length === expected.length &&
    expected.every(
      ([id, title], index) =>
        stringValue(cards[index]?.id) === id && stringValue(cards[index]?.title) === title
    )
  );
}

function upgradeContent(content: JsonObject, language: keyof typeof useCases) {
  const copy = useCases[language];
  const cards = arrayValue(content.featureHighlights);

  for (const [index, card] of cards.entries()) {
    const expected = copy.cards[index];
    if (!expected) continue;
    if (!stringValue(card.actionLabel)) card.actionLabel = copy.actionLabel;
    if (
      !stringValue(card.actionPageId) &&
      !stringValue(card.actionLink) &&
      !stringValue(card.actionExternalLinkKey)
    ) {
      card.actionLink = expected[2];
    }
  }

  content.featureHighlights = cards;
  if (!stringValue(content.carouselLabel)) content.carouselLabel = copy.carouselLabel;
  if (!stringValue(content.nextLabel)) content.nextLabel = copy.nextLabel;
  if (!stringValue(content.previousLabel)) content.previousLabel = copy.previousLabel;
  if (!stringValue(content.slideLabel)) content.slideLabel = copy.slideLabel;
}

export function migrateUseCasesMotionCarouselV1(
  current: PublicHomeBatch1WidgetState
): MigrationResult {
  const config = structuredClone(current.config);
  const contentAr = structuredClone(current.contentAr);
  const contentEn = structuredClone(current.contentEn);
  const migrations = objectValue(config.seedMigrations);

  if (
    current.key !== "feature_listing" ||
    !isUseCasesPreset(config) ||
    migrations[useCasesMotionCarouselMigrationKey] === true
  ) {
    return { changed: false, config, contentAr, contentEn, key: current.key };
  }

  if (config.autoplayIntervalMs === 3500 || config.autoplayIntervalMs === undefined) {
    config.autoplayIntervalMs = 3000;
  }

  if (hasSeededCards(contentEn, "en") && hasSeededCards(contentAr, "ar")) {
    upgradeContent(contentEn, "en");
    upgradeContent(contentAr, "ar");
  }

  config.seedMigrations = { ...migrations, [useCasesMotionCarouselMigrationKey]: true };
  return { changed: true, config, contentAr, contentEn, key: current.key };
}

function upgradeFullBleedContent(content: JsonObject, language: keyof typeof fullBleedCopy) {
  const copy = fullBleedCopy[language];
  const cards = arrayValue(content.featureHighlights);
  for (const card of cards) {
    const actionLabel = stringValue(card.actionLabel);
    if (!actionLabel || actionLabel === copy.legacyActionLabel) {
      card.actionLabel = copy.actionLabel;
    }
  }
  content.featureHighlights = cards;
  if (!stringValue(content.primaryCtaLabel)) content.primaryCtaLabel = copy.primaryCtaLabel;
}

export function migrateUseCasesFullBleedV2(current: PublicHomeBatch1WidgetState): MigrationResult {
  const config = structuredClone(current.config);
  const contentAr = structuredClone(current.contentAr);
  const contentEn = structuredClone(current.contentEn);
  const migrations = objectValue(config.seedMigrations);

  if (
    current.key !== "feature_listing" ||
    !isUseCasesPreset(config) ||
    migrations[useCasesFullBleedMigrationKey] === true
  ) {
    return { changed: false, config, contentAr, contentEn, key: current.key };
  }

  if (hasSeededCards(contentEn, "en") && hasSeededCards(contentAr, "ar")) {
    upgradeFullBleedContent(contentEn, "en");
    upgradeFullBleedContent(contentAr, "ar");
    if (
      !stringValue(config.primaryCtaPageId) &&
      !stringValue(config.primaryCtaLink) &&
      !stringValue(config.primaryCtaExternalLinkKey)
    ) {
      config.primaryCtaLink = "/features";
    }
  }

  config.seedMigrations = { ...migrations, [useCasesFullBleedMigrationKey]: true };
  return { changed: true, config, contentAr, contentEn, key: current.key };
}
