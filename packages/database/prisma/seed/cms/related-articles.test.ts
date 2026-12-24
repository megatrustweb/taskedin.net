import { describe, expect, it, vi } from "vitest";
import { publicWidgetPresentationSchema } from "../../../../shared-types-validation/src/public-widget-presentation.ts";
import { blockCatalog } from "./block-catalog.ts";
import { initialBlockSeedSources } from "./composition-seed.ts";
import {
  ensureRelatedArticlesBlock,
  relatedArticlesDefaults,
  relatedArticlesKey
} from "./related-articles.ts";

describe("Related Articles registration", () => {
  it("ends the Blog Post catalogue with the independent bilingual Block", () => {
    expect(
      blockCatalog.filter(({ purpose }) => purpose === "BLOG_POST").map(({ key }) => key)
    ).toEqual([
      "blog_post.inner_hero.default",
      "blog_post.blog_post_content.default",
      relatedArticlesKey
    ]);
    expect(initialBlockSeedSources().get(relatedArticlesKey)).toEqual(relatedArticlesDefaults);
    expect(
      publicWidgetPresentationSchema.parse(relatedArticlesDefaults.config.presentation)
    ).toMatchObject({
      preset: "blogsRelated",
      widgetKey: "blog_listing"
    });
  });

  it("registers only the missing Block and never reactivates or overwrites staff defaults", async () => {
    const existing = {
      status: "ACTIVE",
      styleKey: "blogsRelated",
      widgetDefinitionId: "listing",
      defaultContentEn: { title: "From our team" }
    };
    const upsert = vi.fn().mockResolvedValue(existing);
    const db = {
      widgetDefinition: { findUniqueOrThrow: vi.fn().mockResolvedValue({ id: "listing" }) },
      blockDefinition: { upsert }
    };
    await expect(ensureRelatedArticlesBlock(db as never)).resolves.toEqual(existing);
    expect(upsert).toHaveBeenCalledTimes(1);
    expect(upsert.mock.calls[0]?.[0]).toMatchObject({
      where: { key: relatedArticlesKey },
      create: {
        widgetDefinitionId: "listing",
        defaultConfig: relatedArticlesDefaults.config,
        defaultContentAr: relatedArticlesDefaults.contentAr,
        defaultContentEn: relatedArticlesDefaults.contentEn
      }
    });
    expect(upsert.mock.calls[0]?.[0].update).toEqual({});
    upsert.mockResolvedValue({ ...existing, status: "ARCHIVED" });
    await expect(ensureRelatedArticlesBlock(db as never)).rejects.toThrow("archived");
  });
});
