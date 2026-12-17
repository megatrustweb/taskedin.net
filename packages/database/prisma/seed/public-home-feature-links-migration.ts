import type { PublicHomeBatch1WidgetState } from "./public-home-batch-1-migration.ts";

type JsonValue = boolean | number | string | null | JsonObject | JsonValue[];
type JsonObject = { [key: string]: JsonValue };
type MigrationResult = PublicHomeBatch1WidgetState & { changed: boolean };

export const publicHomeFeatureLinksV1MigrationKey = "publicHomeFeatureLinksV1";

const replacements = new Map<string, ReadonlyMap<string, string>>([
  [
    "capability-task-management",
    new Map([["/features/task-execution-tracking", "/features/project-task-management"]])
  ],
  [
    "capability-meeting-intelligence",
    new Map([["/features/meeting-minutes", "/features/meetings-decisions"]])
  ],
  [
    "capability-performance-reports",
    new Map([["/features/smart-dashboards", "/features/detailed-reports"]])
  ],
  [
    "capability-accountability-engine",
    new Map([["/features/approvals", "/features/goals-responsibilities"]])
  ],
  [
    "use-case-task-management",
    new Map([["/features/task-execution-tracking", "/features/project-task-management"]])
  ],
  [
    "use-case-meeting-minutes",
    new Map([["/features/meeting-minutes", "/features/meetings-decisions"]])
  ],
  [
    "use-case-dashboards-reports",
    new Map([["/features/smart-dashboards", "/features/detailed-reports"]])
  ],
  [
    "use-case-knowledge-base",
    new Map([["/features/knowledge-base", "/features/comments-files-updates"]])
  ],
  ["use-case-approvals", new Map([["/features/approvals", "/features/goals-responsibilities"]])]
]);

function objectValue(value: JsonValue | undefined): JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value : {};
}

function stringValue(value: JsonValue | undefined) {
  return typeof value === "string" ? value : "";
}

function isTarget(current: PublicHomeBatch1WidgetState) {
  const presentation = objectValue(current.config.presentation);
  return (
    current.key === "feature_listing" &&
    presentation.widgetKey === "feature_listing" &&
    (presentation.preset === "capabilityColumns" || presentation.preset === "useCasesSlider")
  );
}

function migrateHighlights(content: JsonObject) {
  if (!Array.isArray(content.featureHighlights)) return { changed: false, content };
  let changed = false;
  const featureHighlights = content.featureHighlights.map((candidate) => {
    const item = objectValue(candidate);
    const replacement = replacements.get(stringValue(item.id))?.get(stringValue(item.actionLink));
    if (!replacement) return candidate;
    changed = true;
    return { ...item, actionLink: replacement };
  });
  return changed ? { changed, content: { ...content, featureHighlights } } : { changed, content };
}

export function migratePublicHomeFeatureLinksV1(
  current: PublicHomeBatch1WidgetState
): MigrationResult {
  const migrations = objectValue(current.config.seedMigrations);
  if (!isTarget(current) || migrations[publicHomeFeatureLinksV1MigrationKey] === true) {
    return { ...current, changed: false };
  }

  const contentAr = migrateHighlights(current.contentAr);
  const contentEn = migrateHighlights(current.contentEn);
  if (!contentAr.changed && !contentEn.changed) return { ...current, changed: false };

  return {
    ...current,
    changed: true,
    config: {
      ...current.config,
      seedMigrations: { ...migrations, [publicHomeFeatureLinksV1MigrationKey]: true }
    },
    contentAr: contentAr.content,
    contentEn: contentEn.content
  };
}
