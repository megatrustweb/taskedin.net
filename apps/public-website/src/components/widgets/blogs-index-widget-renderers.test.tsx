import { defaultPublicHeaderConfig, defaultPublicTheme } from "@taskedin/shared-types-validation";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it, vi } from "vitest";
vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));
import type {
  JsonObject,
  PublicBlogPost,
  PublicBootstrap,
  PublicCollections,
  PublicPage,
  PublicPageWidget,
  SupportedLanguage
} from "../../lib/types";
import { enabledBlogQuery, blogListingConfig } from "../../lib/blog-listing-config";
import { PublicPageRenderer } from "../public-page-renderer";
import { LivePublicPageRenderer } from "../live-public-page-renderer";
import { blogPaginationItems, blogQueryHref } from "./blogs-index-widgets";
import { preloadCardCarousel } from "../interaction/collection-islands.client";

beforeAll(preloadCardCarousel);

const bootstrap: PublicBootstrap = {
  defaultLanguage: "en",
  externalLinks: [
    {
      id: "free-trial",
      key: "free_trial",
      labelAr: "التجربة المجانية",
      labelEn: "Free trial",
      openInNewTab: true,
      url: "https://example.test/free-trial",
      visibleInAr: true,
      visibleInEn: true
    }
  ],
  footer: [],
  header: defaultPublicHeaderConfig,
  media: [],
  navigation: [],
  routeCatalogue: [],
  theme: defaultPublicTheme,
  validationIssues: []
};

const parent: PublicPage = {
  id: "blogs-page",
  slugAr: "blogs",
  slugEn: "blogs",
  titleAr: "المدونة",
  titleEn: "Blogs"
};

const posts: PublicBlogPost[] = Array.from({ length: 6 }, (_, index) => ({
  authorNameAr: "المؤلف قيد التحديد",
  authorNameEn: "Author TBD",
  category: {
    id: index % 2 ? "meetings" : "work",
    nameAr: index % 2 ? "الاجتماعات" : "إدارة العمل",
    nameEn: index % 2 ? "Meetings" : "Work Management",
    slugAr: index % 2 ? "meetings" : "work-management",
    slugEn: index % 2 ? "meetings" : "work-management"
  },
  excerptAr: `مقتطف عربي ${index + 1}`,
  excerptEn: `English excerpt ${index + 1}`,
  id: `post-${index + 1}`,
  isFeatured: index < 3,
  page: {
    id: `post-page-${index + 1}`,
    parent,
    slugAr: `article-${index + 1}`,
    slugEn: `article-${index + 1}`,
    titleAr: `مقال ${index + 1}`,
    titleEn: `Article ${index + 1}`
  },
  pageId: `post-page-${index + 1}`,
  publishedAt: "2026-01-10T00:00:00.000Z",
  readingTimeMinutesAr: 6,
  readingTimeMinutesEn: 5,
  slugAr: `article-${index + 1}`,
  slugEn: `article-${index + 1}`,
  titleAr: `مقال ${index + 1}`,
  titleEn: `Article ${index + 1}`
}));

const collections: PublicCollections = {
  blogListing: {
    categories: [posts[0]!.category!, posts[1]!.category!],
    featuredItems: posts.slice(0, 3),
    items: posts,
    media: [],
    pagination: { page: 2, pageSize: 6, totalItems: 14, totalPages: 3 },
    query: { category: "work-management", q: "clarity", tag: "operations" },
    tags: [
      {
        id: "operations",
        nameAr: "العمليات",
        nameEn: "Operations",
        slugAr: "operations",
        slugEn: "operations"
      }
    ]
  },
  blogPosts: posts,
  faqs: [],
  featureCategories: [],
  features: [],
  media: [],
  onboarding: { categories: [], items: [], media: [] },
  pricing: { comparisonRows: [], media: [], modules: [], plans: [] },
  requestTypes: []
};

function widget(
  key: "inner_hero" | "blog_listing" | "cta_banner",
  preset: string,
  ordering: number,
  contentEn: JsonObject,
  contentAr: JsonObject,
  config: JsonObject = {}
): PublicPageWidget {
  return {
    config: { ...config, presentation: { preset, widgetKey: key } },
    contentAr,
    contentEn,
    id: `blogs-widget-${ordering}`,
    ordering,
    widgetDefinition: { id: `definition-${key}`, key, nameAr: "قسم", nameEn: "Section" }
  };
}

const widgets = [
  widget(
    "inner_hero",
    "blogsIndexHero",
    0,
    {
      eyebrow: "Blog",
      title: "Practical Guidance",
      description: "English description",
      primaryCtaLabel: "Explore Features"
    },
    {
      eyebrow: "المدونة",
      title: "إرشادات عملية",
      description: "وصف عربي",
      primaryCtaLabel: "استكشف المميزات"
    },
    { primaryCtaLink: "/features" }
  ),
  widget(
    "blog_listing",
    "blogsIndex",
    1,
    {
      featuredLabel: "Featured Article",
      searchPlaceholder: "Search articles...",
      readMoreLabel: "Read article",
      previousLabel: "Previous",
      nextLabel: "Next",
      pageLabel: "Page"
    },
    {
      featuredLabel: "مقال مميز",
      searchPlaceholder: "ابحث في المقالات...",
      readMoreLabel: "اقرأ المقال",
      previousLabel: "السابق",
      nextLabel: "التالي",
      pageLabel: "صفحة"
    },
    { searchEnabled: true, tagFilterEnabled: true }
  ),
  widget(
    "cta_banner",
    "blogsIndexCta",
    2,
    {
      title: "Ready to Bring Clarity?",
      primaryCtaLabel: "Start Free Trial",
      secondaryCtaLabel: "Explore Features"
    },
    {
      title: "هل أنت مستعد لإضافة الوضوح؟",
      primaryCtaLabel: "ابدأ التجربة المجانية",
      secondaryCtaLabel: "استكشف المميزات"
    },
    { primaryCtaExternalLinkKey: "free_trial", secondaryCtaLink: "/features" }
  )
];

function renderBlogs(
  language: SupportedLanguage,
  sourceCollections: PublicCollections = collections,
  sourceWidgets: PublicPageWidget[] = widgets,
  preview = false
) {
  return renderToStaticMarkup(
    <PublicPageRenderer
      bootstrap={bootstrap}
      collections={sourceCollections}
      language={language}
      page={{ ...parent, widgets: sourceWidgets }}
      preview={preview ? { kind: "thumbnail" } : undefined}
    />
  );
}

describe("Blogs index widget renderers", () => {
  const featured = widget(
    "blog_listing",
    "blogsFeatured",
    3,
    { featuredLabel: "In the spotlight", readMoreLabel: "Read featured" },
    { featuredLabel: "مقالات مختارة", readMoreLabel: "اقرأ المختار" },
    { featuredLimit: 2 }
  );
  const grid = widget(
    "blog_listing",
    "blogsIndex",
    4,
    { searchPlaceholder: "Browse all posts", readMoreLabel: "Read grid" },
    { searchPlaceholder: "تصفح كل المقالات", readMoreLabel: "اقرأ من الشبكة" },
    { pageSize: 6 }
  );

  it.each(["ar", "en"] as const)(
    "loads separate featured and grid sections in %s in both renderers",
    async (language) => {
      const ordered = [widgets[0]!, featured, grid, widgets[2]!];
      const live = await LivePublicPageRenderer({
        bootstrap,
        collections,
        language,
        page: { ...parent, widgets: ordered }
      });
      for (const markup of [
        renderBlogs(language, collections, ordered),
        renderToStaticMarkup(live)
      ]) {
        expect(markup.match(/class="section-shell blogs-index-section/g)).toHaveLength(4);
        expect(markup.match(/class="blogs-index-featured-card"/g)).toHaveLength(2);
        expect(markup.match(/class="blogs-index-card"/g)).toHaveLength(6);
        expect(markup).toContain(language === "ar" ? "مقالات مختارة" : "In the spotlight");
        expect(markup).toContain(language === "ar" ? "اقرأ المختار" : "Read featured");
        expect(markup).toContain(language === "ar" ? "اقرأ من الشبكة" : "Read grid");
        expect(markup.indexOf('data-widget-preset="blogsFeatured"')).toBeLessThan(
          markup.indexOf('data-widget-preset="blogsIndex"')
        );
      }
    }
  );

  it("defaults to a 3.5 second looping rail and respects explicit controls", () => {
    const markup = renderBlogs("en", collections, [featured]);
    expect(markup).toContain('data-autoplay="true"');
    expect(markup).toContain('data-autoplay-interval="3500"');
    expect(markup).toContain('data-loop="true"');
    const manual = {
      ...featured,
      config: {
        ...(featured.config as JsonObject),
        autoplay: false,
        loop: false,
        autoplayIntervalMs: 5000
      }
    };
    const configured = renderBlogs("ar", collections, [manual]);
    expect(configured).toContain('data-autoplay="false"');
    expect(configured).toContain('data-autoplay-interval="5000"');
    expect(configured).toContain('data-loop="false"');
  });

  it("prevents stale URL filters when grid controls are disabled", () => {
    const disabled = {
      ...grid,
      config: { ...(grid.config as JsonObject), categoriesEnabled: false, tagFilterEnabled: false }
    };
    const markup = renderBlogs("en", collections, [disabled]);
    expect(markup).not.toContain("blogs-index-categories");
    expect(markup).not.toContain("blogs-index-tag-filter");
    expect(markup).toContain("blogs-index-search");
    const query = { category: "projects", tag: "work", q: "task", page: 2 };
    expect(enabledBlogQuery(query, blogListingConfig({ ...parent, widgets: [disabled] }))).toEqual({
      ...query,
      category: "",
      tag: ""
    });
    expect(enabledBlogQuery(query, blogListingConfig({ ...parent, widgets: [grid] }))).toEqual(
      query
    );
  });

  it("supports hiding, removing and moving either section independently", () => {
    const gridAlone = renderBlogs("en", collections, [grid]);
    expect(gridAlone).not.toContain("blogs-index-featured");
    expect(gridAlone.match(/class="blogs-index-card"/g)).toHaveLength(6);
    const featuredAlone = renderBlogs("en", collections, [featured, { ...grid, status: "DRAFT" }]);
    expect(featuredAlone).toContain("In the spotlight");
    expect(featuredAlone).not.toContain("blogs-index-filters");
    expect(featuredAlone).not.toContain("blogs-index-grid");
    const mixed = renderBlogs("en", collections, [widgets[1]!, featured]);
    expect(mixed.match(/class="blogs-index-featured"/g)).toHaveLength(1);
    expect(mixed.indexOf("blogs-index-filters")).toBeLessThan(mixed.indexOf("In the spotlight"));
    expect(mixed).not.toContain("Featured Article");
    expect(
      renderBlogs("en", collections, [widgets[1]!, { ...featured, status: "DRAFT" }])
    ).not.toContain("blogs-index-featured");
  });

  it("omits a disabled or empty carousel without adding an empty section", () => {
    const disabled = {
      ...featured,
      config: { ...(featured.config as JsonObject), featuredLimit: 0 }
    };
    expect(renderBlogs("en", collections, [disabled])).not.toContain("blogs-index-section");
    expect(renderBlogs("en", collections, [disabled], true)).toContain("above zero");
    const empty = {
      ...collections,
      blogListing: { ...collections.blogListing!, featuredItems: [] }
    };
    expect(renderBlogs("ar", empty, [featured, grid])).not.toContain("blogs-index-featured");
    expect(renderBlogs("ar", empty, [featured], true)).toContain("اختر مقالًا منشورًا");
  });

  it("preserves the legacy combined three-section composition", () => {
    const markup = renderBlogs("en");
    expect(markup.match(/class="section-shell blogs-index-section/g)).toHaveLength(3);
    expect(markup.match(/<h1/g)).toHaveLength(1);
    expect(markup.match(/class="blogs-index-featured-card"/g)).toHaveLength(3);
    expect(markup.match(/class="blogs-index-card"/g)).toHaveLength(6);
    expect(markup).toContain("Featured Article");
    expect(markup).toContain("Ready to Bring Clarity?");
  });

  it("keeps Arabic independent and generates localized RTL-safe routes", () => {
    const markup = renderBlogs("ar");
    expect(markup).toContain("إرشادات عملية");
    expect(markup).toContain("مقال مميز");
    expect(markup).toContain('href="/ar/blogs/article-1"');
    expect(markup).not.toContain("Practical Guidance");
  });

  it("prefers record CTA labels, falls back to the widget label, and omits incomplete actions", () => {
    const labelledPosts = posts.map((post, index) => ({
      ...post,
      ctaLabelEn: index === 0 ? "Open insight" : null
    }));
    const labelledCollections: PublicCollections = {
      ...collections,
      blogPosts: labelledPosts,
      blogListing: {
        ...collections.blogListing!,
        featuredItems: labelledPosts.slice(0, 3),
        items: labelledPosts
      }
    };
    const overridden = renderBlogs("en", labelledCollections);
    expect(overridden).toContain("Open insight");
    expect(overridden).toContain("Read article");

    const noSharedLabel = widgets.map((widget) =>
      widget.widgetDefinition?.key === "blog_listing"
        ? {
            ...widget,
            contentAr: { ...(widget.contentAr as JsonObject), readMoreLabel: "" },
            contentEn: { ...(widget.contentEn as JsonObject), readMoreLabel: "" }
          }
        : widget
    );
    const unlabelledPosts = labelledPosts.map((post) => ({
      ...post,
      ctaLabelAr: null,
      ctaLabelEn: null
    }));
    const omitted = renderBlogs(
      "en",
      {
        ...collections,
        blogPosts: unlabelledPosts,
        blogListing: {
          ...collections.blogListing!,
          featuredItems: unlabelledPosts.slice(0, 3),
          items: unlabelledPosts
        }
      },
      noSharedLabel
    );
    expect(omitted).not.toContain('class="blogs-index-card__link"');
    expect(omitted.match(/class="blogs-index-card__title"/g)).toHaveLength(6);

    const missingPagePosts = labelledPosts.map((post, index) =>
      index === 0 ? { ...post, page: null } : post
    );
    const missingPage = renderBlogs("en", {
      ...collections,
      blogPosts: missingPagePosts,
      blogListing: {
        ...collections.blogListing!,
        featuredItems: missingPagePosts.slice(0, 3),
        items: missingPagePosts
      }
    });
    expect(missingPage.match(/class="blogs-index-card__link"/g)).toHaveLength(7);
    expect(missingPage.match(/class="blogs-index-card__title"/g)).toHaveLength(5);
  });

  it("preserves filters in canonical pagination links", () => {
    expect(blogQueryHref("/blogs", { q: "clarity", category: "work", tag: "ops", page: 3 })).toBe(
      "/blogs?q=clarity&category=work&tag=ops&page=3"
    );
    expect(blogPaginationItems(5, 10)).toEqual([1, "ellipsis", 4, 5, 6, "ellipsis", 10]);
  });

  it("defines one/two/three-column breakpoints and compact stacking", () => {
    const css = readFileSync(new URL("../../styles/blogs-index.css", import.meta.url), "utf8");
    expect(css).toContain("grid-template-columns: repeat(3");
    expect(css).toContain("@media (max-width: 1199px)");
    expect(css).toContain("@media (max-width: 599px)");
    expect(css).toContain("grid-template-columns: minmax(0, 1fr)");
  });

  it("uses adaptive hero, search, taxonomy, card, empty, focus, and pagination colors", () => {
    const css = ["blogs-index", "blogs-cards", "blogs-discovery"]
      .map((name) => readFileSync(new URL(`../../styles/${name}.css`, import.meta.url), "utf8"))
      .join("\n");
    expect(css).toContain("--blogs-muted-surface: var(--color-surface-soft)");
    expect(css).toContain("background: var(--color-surface-elevated)");
    expect(css).toContain("box-shadow: var(--shadow-card)");
    expect(css).toContain("color: var(--color-on-brand)");
    expect(css).toContain("outline: 3px solid var(--color-focus-ring)");
    expect(css).toContain('html[data-public-color-scheme="dark"] .blogs-index-section');
    expect(css).toContain('html[data-public-color-scheme="system"] .blogs-index-section');
  });
});
