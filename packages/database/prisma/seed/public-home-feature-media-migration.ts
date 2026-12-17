import type { PublicHomeBatch1WidgetState } from "./public-home-batch-1-migration.ts";

type JsonPrimitive = boolean | number | string | null;
type JsonValue = JsonPrimitive | JsonObject | JsonValue[];
type JsonObject = { [key: string]: JsonValue };

type MigrationResult = PublicHomeBatch1WidgetState & { changed: boolean };

export const publicHomeFeatureMediaMigrationKey = "publicHomeFeatureMediaV1";

const featureMediaRoles = [
  ["showcase-ai-assistance", "home-showcase-card-1"],
  ["showcase-workflow-automation", "home-showcase-card-2"],
  ["showcase-task-management", "home-showcase-card-3"],
  ["showcase-meeting-decisions", "home-showcase-card-4"],
  ["showcase-smart-dashboards", "home-showcase-card-5"],
  ["showcase-performance-reports", "home-showcase-card-6"],
  ["showcase-time-tracking", "home-showcase-card-7"],
  ["showcase-approvals", "home-showcase-card-8"]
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

function migrateContent(content: JsonObject, mediaByFeatureId: ReadonlyMap<string, string>) {
  const field = Array.isArray(content.cards_grid)
    ? "cards_grid"
    : Array.isArray(content.cards)
      ? "cards"
      : null;
  if (!field) return content;
  const cards = content[field] as JsonValue[];
  return {
    ...content,
    [field]: cards.map((candidate) => {
      const card = objectValue(candidate);
      const mediaId = mediaByFeatureId.get(stringValue(card.id));
      if (!mediaId || stringValue(card.imageMediaId)) return card;
      return { ...card, imageMediaId: mediaId };
    })
  };
}

export function migratePublicHomeFeatureMediaV1(
  current: PublicHomeBatch1WidgetState,
  mediaIds: Readonly<Record<string, string>>
): MigrationResult {
  const config = structuredClone(current.config);
  const contentAr = structuredClone(current.contentAr);
  const contentEn = structuredClone(current.contentEn);
  const migrations = objectValue(config.seedMigrations);
  const preset = presentationPreset(config);
  const target =
    current.key === "cards_grid" && (preset === "showcaseSlider" || preset === "featuresWheelV2");

  if (!target || migrations[publicHomeFeatureMediaMigrationKey] === true) {
    return { changed: false, config, contentAr, contentEn, key: current.key };
  }

  const mediaByFeatureId = new Map<string, string>();
  for (const [featureId, role] of featureMediaRoles) {
    const mediaId = mediaIds[role]?.trim();
    if (!mediaId) return { changed: false, config, contentAr, contentEn, key: current.key };
    mediaByFeatureId.set(featureId, mediaId);
  }

  const migratedAr = migrateContent(contentAr, mediaByFeatureId);
  const migratedEn = migrateContent(contentEn, mediaByFeatureId);
  config.seedMigrations = { ...migrations, [publicHomeFeatureMediaMigrationKey]: true };

  return {
    changed: true,
    config,
    contentAr: migratedAr,
    contentEn: migratedEn,
    key: current.key
  };
}
