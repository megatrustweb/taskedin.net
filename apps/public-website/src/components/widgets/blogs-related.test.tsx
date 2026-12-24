import { defaultPublicHeaderConfig, defaultPublicTheme } from "@taskedin/shared-types-validation";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getPublicCollections } from "../../lib/api-client";
import { emptyPublicCollections } from "../../lib/empty-public-collections";
import type { PublicBlogPost, PublicPage, PublicPageWidget } from "../../lib/types";
import { LivePublicPageRenderer } from "../live-public-page-renderer";
import { publicStyleFamilies } from "../public-family-styles";
import { PublicPageRenderer } from "../public-page-renderer";

const related: PublicPageWidget = {
  id: "recommendations",
  widgetDefinition: { id: "listing", key: "blog_listing", nameAr: "مقالات", nameEn: "Articles" },
  contentAr: { title: "مقالات ذات صلة", readMoreLabel: "تابع القراءة" },
  contentEn: { title: "More <highlight>insights</highlight>", readMoreLabel: "Open article" },
  config: { presentation: { preset: "blogsRelated", widgetKey: "blog_listing" } },
  ordering: 2
};
const bootstrap = {
  defaultLanguage: "ar" as const,
  externalLinks: [],
  navigation: [],
  footer: [],
  header: defaultPublicHeaderConfig,
  theme: defaultPublicTheme,
  media: [],
  validationIssues: [],
  routeCatalogue: []
};

function post(id: string): PublicBlogPost {
  const page: PublicPage = {
    id: "page-" + id,
    purpose: "BLOG_POST",
    titleAr: "مقال " + id,
    titleEn: "Article " + id,
    slugAr: "مقال-" + id,
    slugEn: "article-" + id,
    parent: {
      id: "index",
      purpose: "BLOG_INDEX",
      titleAr: "مدونة",
      titleEn: "Blogs",
      slugAr: "مدونة",
      slugEn: "stories"
    }
  };
  return { ...page, page, pageId: page.id, id };
}

const current = post("current");
const page = { ...current.page!, widgets: [related] };
async function load(relatedItems: unknown) {
  const fetch = vi.fn().mockResolvedValue(
    Response.json({
      items: [current],
      relatedItems,
      featuredItems: [post("featured")],
      media: [],
      tags: [],
      categories: [],
      pagination: { page: 1, pageSize: 1, totalItems: 1, totalPages: 1 },
      query: { category: "", q: "", tag: "" }
    })
  );
  vi.stubGlobal("fetch", fetch);
  const collections = await getPublicCollections(new Set(["blog"]), {
    blog: { pageId: page.id, relatedLimit: 3 }
  });
  expect(fetch).toHaveBeenCalledWith(
    expect.stringContaining("/public/blog?pageId=page-current&relatedLimit=3"),
    expect.any(Object)
  );
  expect(collections.blogPosts).toEqual([current]);
  return collections;
}

afterEach(() => vi.unstubAllGlobals());

describe("Related Articles", () => {
  it.each(["ar", "en"] as const)(
    "renders the three ranked links in %s on first load",
    async (language) => {
      const collections = await load(["second", "first", "third"].map(post));
      const html = renderToStaticMarkup(
        await LivePublicPageRenderer({ page, collections, bootstrap, language })
      );
      expect(publicStyleFamilies({ widgets: [related], language })).toEqual(["blogs"]);
      expect(html).toContain('data-widget-preset="blogsRelated"');
      expect(html).toContain('aria-labelledby="recommendations-heading"');
      expect(html).toContain('<h2 id="recommendations-heading">');
      expect(html.match(/class="blogs-index-card"/g)).toHaveLength(3);
      expect(html).toContain(language === "ar" ? "مقالات ذات صلة" : "insights");
      expect(html).toContain(language === "ar" ? "تابع القراءة" : "Open article");
      const prefix = language === "ar" ? "/مدونة/مقال-" : "/en/stories/article-";
      expect(html).toContain('href="' + prefix + 'second"');
      expect(html.indexOf(prefix + "second")).toBeLessThan(html.indexOf(prefix + "first"));
      expect(html).not.toMatch(
        /article-current|مقال-current|featured|blogs-index-filters|<h1|<highlight>/
      );
    }
  );

  it.each([
    { input: [], count: 0 },
    { input: [current], count: 0 },
    { input: undefined, count: 0 },
    { input: [post("one")], count: 1 },
    { input: [post("one"), post("two")], count: 2 },
    { input: [post("one"), post("one"), current], count: 1 },
    { input: [null, { ...post("bad"), pageId: "mismatch" }, post("ok")], count: 1 },
    { input: ["one", "two", "three", "four"].map(post), count: 0 }
  ])(
    "renders $count recommendations without filling from the current or featured posts",
    async ({ input, count }) => {
      const collections = await load(input);
      const html = renderToStaticMarkup(
        <PublicPageRenderer
          page={page}
          collections={collections}
          bootstrap={bootstrap}
          language="en"
        />
      );
      expect(html.match(/class="blogs-index-card"/g) ?? []).toHaveLength(count);
      expect(html.includes("blogsRelated")).toBe(count > 0);
      expect(html).not.toMatch(/Article (current|bad|featured)/);
    }
  );

  it("drops an invalid route without hiding a safe sibling or exposing article bodies", async () => {
    const unsafe = post("unsafe");
    const collections = await load([
      { ...unsafe, page: { ...unsafe.page, slugEn: "/outside.test" } },
      { ...post("safe"), contentEn: "unused body" }
    ]);
    expect(collections.blogListing?.relatedItems?.map((item) => item.id)).toEqual(["safe"]);
    expect(collections.blogListing?.relatedItems?.[0]).not.toHaveProperty("contentEn");
  });

  it("uses only distinct, linked alternatives in the editor preview", () => {
    const collections = {
      ...emptyPublicCollections(),
      blogPosts: [
        current,
        { ...post("orphan"), page: null },
        post("one"),
        post("one"),
        post("two"),
        post("three"),
        post("extra")
      ]
    };
    const html = renderToStaticMarkup(
      <PublicPageRenderer
        page={page}
        collections={collections}
        bootstrap={bootstrap}
        language="en"
        preview={{ kind: "thumbnail" }}
      />
    );
    expect(html.match(/class="blogs-index-card"/g)).toHaveLength(3);
    expect(html).toContain("Article three");
    expect(html).not.toMatch(/Article (orphan|current|extra)/);
  });
});
