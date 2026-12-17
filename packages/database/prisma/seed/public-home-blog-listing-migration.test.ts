import { describe, expect, it } from "vitest";

import type { PublicHomeBatch1WidgetState } from "./public-home-batch-1-migration.ts";
import {
  migratePublicHomeBlogListingV1,
  publicHomeBlogListingV1MigrationKey
} from "./public-home-blog-listing-migration.ts";

function blogState(): PublicHomeBatch1WidgetState {
  return {
    key: "blog_listing",
    config: { presentation: { preset: "default" } },
    contentAr: { eyebrow: "المدونة" },
    contentEn: { eyebrow: "FAQs" }
  };
}

describe("Home Blog listing seed migration", () => {
  it("selects three canonical posts and adds real metadata formats", () => {
    const result = migratePublicHomeBlogListingV1(blogState(), ["one", "two", "three", "four"]);

    expect(result.changed).toBe(true);
    expect(result.config).toMatchObject({
      selectedBlogPostIds: ["one", "two", "three"],
      seedMigrations: { [publicHomeBlogListingV1MigrationKey]: true }
    });
    expect(result.contentEn).toMatchObject({
      eyebrow: "BLOG",
      readMoreLabel: "Read article",
      readingTimeLabel: "{minutes} min read"
    });
    expect(result.contentAr).toMatchObject({
      readMoreLabel: "اقرأ المقال",
      readingTimeLabel: "{minutes} دقائق قراءة"
    });
  });

  it("preserves an explicit Admin selection and runs only once", () => {
    const current = blogState();
    current.config.selectedBlogPostIds = ["custom"];
    current.contentEn.readMoreLabel = "Open insight";
    const result = migratePublicHomeBlogListingV1(current, ["one", "two", "three"]);

    expect(result.config.selectedBlogPostIds).toEqual(["custom"]);
    expect(result.contentEn.readMoreLabel).toBe("Open insight");
    expect(migratePublicHomeBlogListingV1(result, ["other"]).changed).toBe(false);
  });

  it("ignores other renderer presets", () => {
    const current = blogState();
    current.config.presentation = { preset: "blogsIndex" };
    expect(migratePublicHomeBlogListingV1(current, ["one"])).toEqual({
      ...current,
      changed: false
    });
  });
});
