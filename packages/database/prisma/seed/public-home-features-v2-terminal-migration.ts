import type { PublicHomeBatch1WidgetState } from "./public-home-batch-1-migration.ts";

type JsonPrimitive = boolean | number | string | null;
type JsonValue = JsonPrimitive | JsonObject | JsonValue[];
type JsonObject = { [key: string]: JsonValue };

type MigrationResult = PublicHomeBatch1WidgetState & { changed: boolean };

// Keep this persisted marker unchanged so environments migrated before the
// canonical V2 rename do not reapply terminal defaults.
export const publicHomeFeaturesV2TerminalMigrationKey = "publicHomeFeaturesV3TerminalV1";

export const publicHomeFeaturesV2TerminalEn = {
  ctaLabel: "See all features",
  link: "/features",
  title: "Explore all Taskedin features",
  wheelLabel: "See all features"
} as const;

export const publicHomeFeaturesV2TerminalAr = {
  ctaLabel: "عرض كل المميزات",
  link: "/features",
  title: "استكشف جميع مميزات Taskedin",
  wheelLabel: "عرض كل المميزات"
} as const;

function objectValue(value: JsonValue | undefined): JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value : {};
}

function stringValue(value: JsonValue | undefined) {
  return typeof value === "string" ? value.trim() : "";
}

function presetOf(config: JsonObject) {
  return stringValue(objectValue(config.presentation).preset);
}

function addTerminalDefaults(content: JsonObject, defaults: Record<string, string>) {
  const terminalCard = objectValue(content.terminalCard);
  const hasManagedDestination = [
    terminalCard.ctaPageId,
    terminalCard.externalLinkKey,
    terminalCard.link
  ].some((value) => Boolean(stringValue(value)));
  content.terminalCard = {
    ...terminalCard,
    ...Object.fromEntries(
      Object.entries(defaults).filter(
        ([key]) => !stringValue(terminalCard[key]) && !(key === "link" && hasManagedDestination)
      )
    )
  };
}

export function migratePublicHomeFeaturesV2TerminalV1(
  current: PublicHomeBatch1WidgetState
): MigrationResult {
  const config = structuredClone(current.config);
  const contentAr = structuredClone(current.contentAr);
  const contentEn = structuredClone(current.contentEn);
  const migrations = objectValue(config.seedMigrations);

  if (
    current.key !== "cards_grid" ||
    presetOf(config) !== "featuresWheelV2" ||
    migrations[publicHomeFeaturesV2TerminalMigrationKey] === true
  ) {
    return { changed: false, config, contentAr, contentEn, key: current.key };
  }

  addTerminalDefaults(contentEn, publicHomeFeaturesV2TerminalEn);
  addTerminalDefaults(contentAr, publicHomeFeaturesV2TerminalAr);
  if (typeof config.showTerminalCard !== "boolean") config.showTerminalCard = true;
  config.seedMigrations = {
    ...migrations,
    [publicHomeFeaturesV2TerminalMigrationKey]: true
  };

  return { changed: true, config, contentAr, contentEn, key: current.key };
}
