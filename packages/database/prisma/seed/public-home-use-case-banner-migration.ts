import type { PublicHomeBatch1WidgetState } from "./public-home-batch-1-migration.ts";

type JsonPrimitive = boolean | number | string | null;
type JsonValue = JsonPrimitive | JsonObject | JsonValue[];
type JsonObject = { [key: string]: JsonValue };

type MigrationResult = PublicHomeBatch1WidgetState & { changed: boolean };

export const publicHomeUseCaseBannerMigrationKey = "publicHomeUseCaseBannersV4";

export const legacyPublicHomeUseCaseBannerStorageKeys = [
  "public-design/5507fee0ccd0e15ffe9f5133764135189519572b5bfd395014e13e62dd95740b.png",
  "public-design/a4bf6898aa0accd2a495bf1b14d96570156ef0342cbb751e2fe7381ffe89a921.png",
  "public-design/f09cf33d893686b759698887da30c9e93e7b0a36ce2b1e7e13ab73ecaedcb312.png",
  "public-design/7b8af069fef0df7651c238575763869fbc197e5b998c00bebcc4c5063b7545c5.png",
  "public-design/e37eb7af416cbe8d470f9df48ee5ba1f5dc2fd3633a83576aa5fb695dcaeb654.png",
  "public-design/a0461632a999061e626605abe24a1f0a1cd063a9dae5265145fafa08687977ea.png",
  "public-design/e6d265e77b6591163e4f984e81929fb1ae67defac4cb9b2bd8076a67ff099de0.png"
] as const;

const mediaRoleByUseCaseId = new Map([
  ["use-case-task-management", "home-use-case-card-1"],
  ["use-case-meeting-minutes", "home-use-case-card-2"],
  ["use-case-knowledge-base", "home-use-case-card-3"],
  ["use-case-time-tracking", "home-use-case-card-4"],
  ["use-case-dashboards-reports", "home-use-case-card-5"],
  ["use-case-approvals", "home-use-case-card-6"]
]);

function objectValue(value: JsonValue | undefined): JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value : {};
}

function stringValue(value: JsonValue | undefined) {
  return typeof value === "string" ? value.trim() : "";
}

function presentationPreset(config: JsonObject) {
  return stringValue(objectValue(config.presentation).preset);
}

function migrateContent(
  content: JsonObject,
  mediaIds: Readonly<Record<string, string>>,
  legacyMediaIds: ReadonlySet<string>
) {
  if (!Array.isArray(content.featureHighlights)) return content;
  return {
    ...content,
    featureHighlights: content.featureHighlights.map((candidate) => {
      const card = objectValue(candidate);
      const role = mediaRoleByUseCaseId.get(stringValue(card.id));
      const nextMediaId = role ? mediaIds[role]?.trim() : "";
      const currentMediaId = stringValue(card.mediaId);
      if (!nextMediaId || !currentMediaId || !legacyMediaIds.has(currentMediaId)) return card;
      return { ...card, mediaId: nextMediaId };
    })
  };
}

export function migratePublicHomeUseCaseBannersV4(
  current: PublicHomeBatch1WidgetState,
  mediaIds: Readonly<Record<string, string>>,
  legacyMediaIds: ReadonlySet<string>
): MigrationResult {
  const config = structuredClone(current.config);
  const contentAr = structuredClone(current.contentAr);
  const contentEn = structuredClone(current.contentEn);
  const migrations = objectValue(config.seedMigrations);
  const target =
    current.key === "feature_listing" && presentationPreset(config) === "useCasesSlider";

  if (!target || migrations[publicHomeUseCaseBannerMigrationKey] === true) {
    return { changed: false, config, contentAr, contentEn, key: current.key };
  }
  if ([...mediaRoleByUseCaseId.values()].some((role) => !mediaIds[role]?.trim())) {
    return { changed: false, config, contentAr, contentEn, key: current.key };
  }

  config.seedMigrations = {
    ...migrations,
    [publicHomeUseCaseBannerMigrationKey]: true
  };
  return {
    changed: true,
    config,
    contentAr: migrateContent(contentAr, mediaIds, legacyMediaIds),
    contentEn: migrateContent(contentEn, mediaIds, legacyMediaIds),
    key: current.key
  };
}
