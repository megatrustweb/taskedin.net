import type { PublicHomeBatch1WidgetState } from "./public-home-batch-1-migration.ts";

type JsonValue = boolean | number | string | null | JsonObject | JsonValue[];
type JsonObject = { [key: string]: JsonValue };
type MigrationResult = PublicHomeBatch1WidgetState & { changed: boolean };

export const publicHomeBlogListingV1MigrationKey = "publicHomeBlogListingV1";

function objectValue(value: JsonValue | undefined): JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value : {};
}

function stringValue(value: JsonValue | undefined) {
  return typeof value === "string" ? value.trim() : "";
}

function upgradedContent(content: JsonObject, language: "ar" | "en") {
  const labels =
    language === "ar"
      ? { readMoreLabel: "اقرأ المقال", readingTimeLabel: "{minutes} دقائق قراءة" }
      : { readMoreLabel: "Read article", readingTimeLabel: "{minutes} min read" };
  return {
    ...content,
    ...(language === "en" && content.eyebrow === "FAQs" ? { eyebrow: "BLOG" } : {}),
    ...(stringValue(content.readMoreLabel) ? {} : { readMoreLabel: labels.readMoreLabel }),
    ...(stringValue(content.readingTimeLabel) ? {} : { readingTimeLabel: labels.readingTimeLabel })
  };
}

export function migratePublicHomeBlogListingV1(
  current: PublicHomeBatch1WidgetState,
  selectedBlogPostIds: readonly string[]
): MigrationResult {
  const presentation = objectValue(current.config.presentation);
  const migrations = objectValue(current.config.seedMigrations);
  const target = current.key === "blog_listing" && presentation.preset === "default";
  if (!target || migrations[publicHomeBlogListingV1MigrationKey] === true) {
    return { ...current, changed: false };
  }
  const existingSelection = current.config.selectedBlogPostIds;

  return {
    ...current,
    changed: true,
    config: {
      ...current.config,
      ...(!Array.isArray(existingSelection)
        ? { selectedBlogPostIds: [...new Set(selectedBlogPostIds)].slice(0, 3) }
        : {}),
      seedMigrations: { ...migrations, [publicHomeBlogListingV1MigrationKey]: true }
    },
    contentAr: upgradedContent(current.contentAr, "ar"),
    contentEn: upgradedContent(current.contentEn, "en")
  };
}
