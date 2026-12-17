import { describe, expect, it } from "vitest";
import { resolvePublicWidgetConfig } from "../../../shared-types-validation/src/index.ts";
import { templateCatalog } from "./cms/templates.ts";
import {
  buildPublicBlogsIndexSeed,
  isLegacyBlogsIndexComposition,
  publicBlogAdditionalPageSeeds,
  publicBlogCategorySeeds,
  publicBlogCtaLabels,
  publicBlogTagSeeds,
  publicBlogsDefaultWidgetKeys,
  publicBlogsWidgetKeys
} from "./public-blogs.ts";

describe("public Blogs seed", () => {
  it("seeds independently editable featured and grid sections before the CTA", () => {
    const widgets = buildPublicBlogsIndexSeed();
    expect(widgets.map((widget) => widget.key)).toEqual(publicBlogsDefaultWidgetKeys);
    expect(templateCatalog.find(({ key }) => key === "blog_index_template")).toMatchObject({
      requiredRendererKeys: publicBlogsWidgetKeys,
      defaultRendererKeys: publicBlogsDefaultWidgetKeys
    });
    expect([...new Set(widgets.map((widget) => widget.key))]).toEqual(publicBlogsWidgetKeys);
    expect(widgets.map((widget) => widget.ordering)).toEqual([0, 1, 2, 3]);
    expect(widgets[1]).toMatchObject({
      config: { featuredLimit: 3, presentation: { preset: "blogsFeatured" } },
      contentAr: { featuredLabel: "مقال مميز", readMoreLabel: publicBlogCtaLabels.ar },
      contentEn: { featuredLabel: "Featured Article", readMoreLabel: publicBlogCtaLabels.en }
    });
    expect(widgets[1]?.config).not.toHaveProperty("pageSize");
    expect(widgets[2]?.config).toMatchObject({
      pageSize: 6,
      presentation: { preset: "blogsIndex" }
    });
    expect(widgets[2]?.config).not.toHaveProperty("featuredLimit");
    expect(widgets[2]?.contentEn).not.toHaveProperty("featuredLabel");
    expect(widgets[2]?.contentAr).not.toHaveProperty("featuredLabel");
    for (const widget of widgets) {
      expect(resolvePublicWidgetConfig(widget.key, widget.config).data.presentation).toBeDefined();
    }
  });

  it("seeds stable bilingual taxonomy and three additional routable posts", () => {
    expect(publicBlogCategorySeeds).toHaveLength(7);
    expect(publicBlogTagSeeds).toHaveLength(4);
    expect(publicBlogAdditionalPageSeeds).toHaveLength(3);
    expect(new Set(publicBlogCategorySeeds.map((category) => category.key)).size).toBe(7);
    expect(
      publicBlogAdditionalPageSeeds.every(
        (post) => post.titleAr && post.titleEn && post.excerptAr && post.excerptEn
      )
    ).toBe(true);
  });

  it("defines the bilingual per-record CTA labels from the current shared listing label", () => {
    expect(publicBlogCtaLabels).toEqual({ ar: "اقرأ المقال", en: "Read article" });
  });

  it("only replaces the exact marked two-widget legacy placeholder", () => {
    expect(
      isLegacyBlogsIndexComposition([
        { key: "inner_hero", config: { localPlaceholder: true } },
        { key: "blog_listing", config: { localPlaceholder: true } }
      ])
    ).toBe(true);
    expect(isLegacyBlogsIndexComposition(buildPublicBlogsIndexSeed())).toBe(false);
    expect(
      isLegacyBlogsIndexComposition([
        { key: "inner_hero", config: { localPlaceholder: false } },
        { key: "blog_listing", config: { localPlaceholder: false } }
      ])
    ).toBe(false);
  });
});
