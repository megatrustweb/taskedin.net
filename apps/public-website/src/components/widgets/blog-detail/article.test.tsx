import { defaultPublicHeaderConfig, defaultPublicTheme } from "@taskedin/shared-types-validation";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type {
  JsonObject,
  PublicBlogPost,
  PublicPage,
  PublicPageWidget,
  SupportedLanguage
} from "../../../lib/types";
import { PublicPageRenderer } from "../../public-page-renderer";
import { isLeadingPublicWidget } from "../../ui/public-image-preload";
import { publicStyleFamilies } from "../../public-family-styles";
import { preloadPolicyTableOfContentsIsland } from "../../interaction/policy-toc-island.client";
import { preloadArticleMotion, preloadCopyArticleLink } from "./article-islands.client";

beforeAll(async () => {
  await Promise.all([
    preloadArticleMotion(),
    preloadCopyArticleLink(),
    preloadPolicyTableOfContentsIsland()
  ]);
});

const facet = { id: "work", nameAr: "عمل", nameEn: "Work", slugAr: "work-ar", slugEn: "work" };
const post: PublicBlogPost = {
  id: "post",
  pageId: "story",
  slugAr: "story",
  slugEn: "story",
  titleAr: "خبر",
  titleEn: "News",
  excerptAr: "ملخص",
  excerptEn: "Summary",
  category: facet,
  tags: [{ tag: facet }],
  publishedAt: "2026-08-27T00:00:00Z",
  readingTimeMinutesAr: 6,
  readingTimeMinutesEn: 4,
  coverMediaId: "cover",
  authorNameAr: "المؤلف قيد التحديد",
  authorNameEn: "Writer"
};
const media = (id: string) => ({
  id,
  url: "/uploads/" + id + ".webp",
  mimeType: "image/webp" as const,
  width: 800,
  height: 600,
  altTextAr: "صورة",
  altTextEn: "Image",
  variants: []
});
function section(
  key: string,
  contentAr: JsonObject,
  contentEn: JsonObject,
  config: JsonObject = {}
): PublicPageWidget {
  return {
    id: key,
    ordering: key === "inner_hero" ? 0 : 1,
    widgetDefinition: { key, id: key, nameAr: "قسم", nameEn: "Section" },
    contentAr,
    contentEn,
    config
  };
}
const hero = section("inner_hero", { title: "قديم" }, { title: "Old" });
const body = section(
  "blog_post_content",
  { html: "<h2>قسم</h2><p>نص</p>" },
  {
    html: '<h2>One</h2><p>Start</p><img src="/not-managed"><script>unsafe()</script>',
    figures: [
      { mediaId: "figure", alt: "Example", caption: "Caption", html: "<h3>Two</h3><p>After</p>" }
    ]
  }
);
const page: PublicPage = {
  id: "story",
  purpose: "BLOG_POST",
  titleAr: "خبر",
  titleEn: "News",
  slugAr: "story",
  slugEn: "story",
  parent: {
    id: "list",
    purpose: "BLOG_INDEX",
    titleAr: "المدونة",
    titleEn: "Blogs",
    slugAr: "blogs",
    slugEn: "stories"
  },
  widgets: [hero, body]
};
function render(
  language: SupportedLanguage,
  overrides: Partial<PublicPage> = {},
  preview = false,
  posts = [post]
) {
  return renderToStaticMarkup(
    <PublicPageRenderer
      bootstrap={{
        defaultLanguage: "ar",
        externalLinks: [],
        header: defaultPublicHeaderConfig,
        theme: defaultPublicTheme,
        media: [],
        navigation: [],
        footer: [],
        routeCatalogue: [],
        validationIssues: []
      }}
      page={{ ...page, ...overrides }}
      language={language}
      preview={preview ? { kind: "thumbnail" } : undefined}
      collections={{
        blogPosts: posts,
        faqs: [],
        features: [],
        featureCategories: [],
        media: [
          media("cover"),
          media("figure"),
          { ...media("clip"), mimeType: "video/mp4", url: "/uploads/clip.mp4" }
        ],
        requestTypes: [],
        onboarding: { categories: [], items: [], media: [] },
        pricing: { comparisonRows: [], media: [], modules: [], plans: [] }
      }}
    />
  );
}

describe("standalone feature guides", () => {
  it.each(["feature_guide", "blog_post_content"])(
    "renders contiguous and separated %s rows without hiding text or leaking missing files",
    (key) => {
      const flow: JsonObject = {
        html: "<p>Intro</p>",
        figures: [
          {
            mediaId: "clip",
            alt: "Walkthrough",
            caption: "Demo",
            companions: [
              { mediaId: "figure", caption: "Detail" },
              { mediaId: "cover" },
              { mediaId: "clip" }
            ]
          },
          {
            mediaId: "missing",
            companions: [{ mediaId: "figure" }],
            caption: "Orphan",
            html: "<p>Between</p>"
          },
          {
            mediaId: "figure",
            companions: [{ mediaId: "clip", caption: "Closing clip" }],
            html: "<p>After</p>"
          }
        ]
      };
      const html = render("en", {
        purpose: key === "feature_guide" ? "FEATURE_DETAIL" : "BLOG_POST",
        widgets: [section(key, {}, flow)]
      });
      expect(html.match(/class="article-media-row"/g)).toHaveLength(3);
      expect(html.match(/data-columns="[124]"/g)).toEqual([
        'data-columns="4"',
        'data-columns="1"',
        'data-columns="2"'
      ]);
      expect(html.match(/<video /g)).toHaveLength(3);
      expect(html).toContain('aria-label="Walkthrough"');
      expect(html).toContain('preload="none"');
      expect(html).toContain('controls=""');
      expect(html).not.toContain("Orphan");
      expect(html.indexOf("Between")).toBeLessThan(html.indexOf("Closing clip"));
      expect(html.indexOf("Closing clip")).toBeLessThan(html.indexOf("After"));
    }
  );
  it.each(["ar", "en"] as const)(
    "renders a managed %s reading flow without post data",
    (language) => {
      const guide = {
        ...section("feature_guide", {}, {}, { showToc: true, showCopyLink: true }),
        contentAr: body.contentAr,
        contentEn: body.contentEn
      };
      const markup = render(language, { purpose: "FEATURE_DETAIL", widgets: [guide] }, false, []);
      expect(markup).toContain("feature-guide");
      expect(markup).toContain('data-layer="halo"');
      const custom = {
        ...guide,
        config: {
          sectionBackground: { fill: { type: "solid", color: "#f2ecfa" }, decorations: [] }
        }
      };
      const withoutArt = render(
        language,
        { purpose: "FEATURE_DETAIL", widgets: [custom] },
        false,
        []
      );
      expect(withoutArt).toContain('data-section-decorations="none"');
      expect(withoutArt).toContain("#f2ecfa");
      expect(withoutArt).not.toContain('data-layer="halo"');
      expect(markup).toContain("article-toc");
      expect(markup).toContain(language === "ar" ? "قسم" : "Caption");
      expect(markup).not.toMatch(/article-tags|article-hero|unsafe\(|not-managed/);
      if (language === "en")
        expect(markup.indexOf("Caption")).toBeLessThan(markup.indexOf("After"));
    }
  );
});

describe("blog post V2", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("uses the localized fallback from the article body when no explicit cover is set", () => {
    const fallback = {
      blogPost: { ...post, coverMediaId: null },
      widgets: [
        hero,
        {
          ...body,
          config: {
            coverMediaId: "cover",
            localizedImages: [{ path: ["coverMediaId"], mediaIdAr: "figure" }]
          }
        }
      ]
    };
    expect(render("ar", fallback, true)).toContain('data-media-id="figure"');
    expect(render("en", fallback, true)).toContain('data-media-id="cover"');
  });

  it("hints only the first visible public section's cover", () => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "/api/v1");
    const duplicate = { ...hero, id: "second-hero", config: { mediaId: "figure" } };
    const hidden = { ...duplicate, id: "hidden-hero", status: "DRAFT" as const };
    const html = render("en", { widgets: [hidden, hero, duplicate, body] });
    const hints = html.match(/<link\b[^>]*\bas="image"[^>]*>/gu);
    expect(hints).toHaveLength(1);
    expect(hints?.[0]).toContain("/uploads/cover.webp");
    expect(render("en", { widgets: [body, hero] })).not.toContain('as="image"');
    expect(render("en", {}, true)).not.toContain('as="image"');
    expect(isLeadingPublicWidget({ page, widget: hero, privatePreview: true })).toBe(false);
  });

  it.each(["ar", "en"] as const)(
    "previews each isolated %s article block with its own data",
    (language) => {
      const isolated = {
        id: "block-preview",
        blogPost: {
          ...post,
          pageId: "block-preview",
          authorNameEn: null,
          authorNameAr: null,
          excerptEn: null,
          excerptAr: null,
          coverMediaId: null
        }
      };
      const cover = render(
        language,
        {
          ...isolated,
          widgets: [
            {
              ...hero,
              contentEn: { titleOverride: "Edited cover" },
              contentAr: { titleOverride: "غلاف مخصص" },
              config: { mediaId: "figure" }
            }
          ]
        },
        true
      );
      expect(cover).toContain("article-hero");
      expect(cover).toContain(language === "ar" ? "غلاف مخصص" : "Edited cover");
      expect(cover).toContain('data-media-id="figure"');
      expect(cover).not.toMatch(/Writer|Summary|ملخص|article-reading/);
      const text = render(language, { ...isolated, widgets: [body] }, true);
      expect(text).toContain("article-reading");
      expect(text).toContain("article-toc");
      expect(text).toContain("article-tags");
      expect(text).not.toContain("article-hero");
    }
  );

  it("renders the page, localized metadata and index links in both directions", () => {
    const en = render("en");
    expect(en).toContain("Summary");
    expect(en).toContain("Writer");
    expect(en).toContain("4 min read");
    expect(en).toContain('href="/en/stories?category=work"');
    expect(en).toContain('href="/en/stories?tag=work"');
    expect(en).toContain('data-media-id="cover"');
    expect(en).not.toContain("Old");
    const ar = render("ar");
    expect(ar).toContain("ملخص");
    expect(ar).toContain("دقائق قراءة");
    expect(ar).toContain('href="/blogs?tag=work-ar"');
    expect(ar).not.toContain("المؤلف قيد التحديد");
    expect(ar).not.toContain("Caption");
  });
  it("renders safe anchored headings around library figures in source order", () => {
    const html = render("en");
    expect(html).toMatch(
      /Start<\/p>.*alt="Example".*<figcaption>Caption<\/figcaption>.*After<\/p>/s
    );
    expect(html).not.toContain("not-managed");
    expect(html).not.toContain("unsafe()");
    for (const n of [0, 1]) {
      const id = "article-" + n + "-blog_post_content-section-1";
      expect(html).toContain('href="#' + id + '"');
      expect(html).toContain('id="' + id + '"');
    }
  });
  it("does not lose following prose or borrow another post when data is missing", () => {
    const html = render(
      "en",
      {
        widgets: [
          hero,
          {
            ...body,
            contentEn: {
              figures: [{ mediaId: "missing", caption: "Orphan", html: "<p>Still present</p>" }]
            }
          }
        ]
      },
      false,
      [{ ...post, pageId: "unrelated" }]
    );
    expect(html).toContain("Still present");
    expect(html).not.toMatch(
      /Summary|Orphan|article-toc|article-reading__rail|article-hero__cover/
    );
  });
  it("applies saved section overrides and independent visibility switches", () => {
    const html = render("en", {
      widgets: [
        {
          ...hero,
          contentEn: { titleOverride: "Headline", descriptionOverride: "Intro" },
          config: { showBreadcrumbs: false, mediaId: "figure" }
        },
        { ...body, config: { showToc: false, showCopyLink: false, showTags: false } }
      ]
    });
    expect(html).toContain("Headline");
    expect(html).toContain("Intro");
    expect(html).not.toMatch(
      /Summary|article-toc|article-reading__rail|article-tags|Breadcrumb|data-media-id="cover"/
    );
  });
  it("reads draft metadata only in a preview and selects CSS by purpose", () => {
    const draft = { blogPost: { ...post, excerptEn: "Draft" } };
    expect(render("en", draft, true)).toContain("Draft");
    expect(render("en", draft)).not.toContain("Draft");
    expect(publicStyleFamilies({ language: "ar", purpose: "BLOG_POST", widgets: [hero] })).toEqual([
      "blog-detail"
    ]);
    expect(publicStyleFamilies({ language: "ar", widgets: [hero] })).toEqual([]);
    expect(render("en", { purpose: "BLOG_INDEX", widgets: [hero] })).not.toContain("article-hero");
  });
});
