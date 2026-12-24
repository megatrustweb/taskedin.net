import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { defaultMaintenanceBlock, defaultPublicTheme } from "@taskedin/shared-types-validation";
import { afterEach, describe, expect, it, vi } from "vitest";

const apiMocks = vi.hoisted(() => ({
  getPublicCollections: vi.fn(),
  getPublicPageByPath: vi.fn()
}));

vi.mock("../lib/api-client", () => ({
  getPublicCollections: apiMocks.getPublicCollections,
  getPublicPageByPath: apiMocks.getPublicPageByPath,
  getPublicRedirect: vi.fn()
}));

vi.mock("next/headers", () => ({
  headers: vi.fn().mockResolvedValue(new Headers([["x-nonce", "0123456789abcdef0123456789abcdef"]]))
}));

import PublicRoutePage, {
  blogListingConfig,
  generateMetadata,
  requestPath
} from "./public-route-page";

function emptyCollections() {
  return {
    blogPosts: [],
    faqs: [],
    featureCategories: [],
    features: [],
    media: [],
    onboarding: { categories: [], items: [], media: [] },
    pricing: { comparisonRows: [], media: [], modules: [], plans: [] },
    requestTypes: []
  };
}

function publicResponse(page: Record<string, unknown>) {
  return {
    branding: null,
    defaultLanguage: "en",
    externalLinks: [],
    footer: [],
    header: {},
    language: "en",
    media: [],
    navigation: [],
    page,
    popup: null,
    routeCatalogue: [],
    siteSettings: null,
    theme: {},
    validationIssues: []
  };
}

describe("public route path resolution", () => {
  it("decodes internationalized catch-all segments before requesting the CMS", () => {
    expect(requestPath(["%D8%A7%D8%AE%D8%AA%D8%A8%D8%A7%D8%B1"])).toBe("/اختبار");
    expect(requestPath(["en", "test"])).toBe("/en/test");
  });

  it("passes the validated popup sidecar to exactly one shell island", () => {
    const source = readFileSync(new URL("./public-route-page.tsx", import.meta.url), "utf8");
    expect(source.match(/popups=\{response\.popups\}/g)).toHaveLength(1);
  });

  it("places the request nonce on JSON-LD and passes it to the public shell", () => {
    const source = readFileSync(new URL("./public-route-page.tsx", import.meta.url), "utf8");

    expect(source).toContain('headerList.get("x-nonce")');
    expect(source).toMatch(/<PublicShell[\s\S]*nonce=\{documentNonce\}/u);
    expect(source).toMatch(/<script[\s\S]*nonce=\{documentNonce\}[\s\S]*application\/ld\+json/u);
  });
});

describe("Home Blog collection request config", () => {
  it("returns three unique safe selected post IDs in Admin order", () => {
    const ids = [
      "10000000-0000-4000-8000-000000000003",
      "10000000-0000-4000-8000-000000000001",
      "10000000-0000-4000-8000-000000000002"
    ];
    const page = {
      widgets: [
        {
          config: {
            selectedBlogPostIds: [ids[0], ids[1], ids[0], "unsafe", ids[2]]
          },
          widgetDefinition: { key: "blog_listing" }
        }
      ]
    };

    expect(blogListingConfig(page as never).selectedBlogPostIds).toEqual(ids);
  });
});

describe("public route collection demand", () => {
  it("shows only the maintenance block and noindex metadata before requesting collections", async () => {
    apiMocks.getPublicPageByPath.mockResolvedValue({
      ...publicResponse({ id: "home", purpose: "HOME", widgets: [] }),
      theme: defaultPublicTheme,
      siteSettings: {
        visitorNotice: "maintenance",
        maintenanceBlock: { ...defaultMaintenanceBlock, titleEn: "Planned release" }
      }
    });
    const props = { params: Promise.resolve({ segments: [] }) };
    expect(await generateMetadata(props)).toMatchObject({
      robots: { index: false, follow: false }
    });
    const html = renderToStaticMarkup(await PublicRoutePage(props));
    expect(html).toContain("Planned release");
    expect(html).not.toContain("application/ld+json");
    expect(apiMocks.getPublicCollections).not.toHaveBeenCalled();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it.each([
    [["blogsFeatured", "blogsIndex"], 5, 8],
    [["blogsIndex", "blogsFeatured"], 5, 8],
    [["blogsIndex"], 0, 8],
    [["blogsFeatured"], 5, 6]
  ] as const)(
    "reads featured and grid limits by preset for %j",
    async (presets, featuredLimit, pageSize) => {
      apiMocks.getPublicCollections.mockResolvedValue(emptyCollections());
      apiMocks.getPublicPageByPath.mockResolvedValue(
        publicResponse({
          id: "index",
          purpose: "BLOG_INDEX",
          slugAr: "blogs",
          slugEn: "blogs",
          titleAr: "المدونة",
          titleEn: "Blogs",
          widgets: presets.map((preset, ordering) => ({
            config: {
              presentation: { preset, widgetKey: "blog_listing" },
              ...(preset === "blogsIndex" ? { pageSize: 8 } : { featuredLimit: 5 })
            },
            contentAr: {},
            contentEn: {},
            id: preset,
            ordering,
            widgetDefinition: { key: "blog_listing" }
          }))
        })
      );
      await PublicRoutePage({
        params: Promise.resolve({ segments: ["blogs"] }),
        searchParams: Promise.resolve({ q: "planning", page: "2" })
      });
      expect(apiMocks.getPublicCollections).toHaveBeenCalledTimes(1);
      expect(apiMocks.getPublicCollections.mock.calls[0][1]).toMatchObject({
        blog: { featuredLimit, pageSize, q: "planning", page: 2 }
      });
    }
  );

  it("passes only visible widget requirements and omits Blog options when Blog is hidden", async () => {
    apiMocks.getPublicCollections.mockResolvedValue(emptyCollections());
    apiMocks.getPublicPageByPath.mockResolvedValue(
      publicResponse({
        id: "home",
        purpose: "HOME",
        slugAr: "",
        slugEn: "",
        titleAr: "الرئيسية",
        titleEn: "Home",
        widgets: [
          {
            config: { presentation: { preset: "default", widgetKey: "pricing_teaser" } },
            contentAr: {},
            contentEn: {},
            id: "pricing",
            ordering: 0,
            status: "ACTIVE",
            widgetDefinition: {
              id: "pricing-definition",
              key: "pricing_teaser",
              nameAr: "الأسعار",
              nameEn: "Pricing"
            }
          },
          {
            config: { presentation: { preset: "default", widgetKey: "blog_listing" } },
            contentAr: {},
            contentEn: {},
            id: "blog",
            ordering: 1,
            status: "DRAFT",
            widgetDefinition: {
              id: "blog-definition",
              key: "blog_listing",
              nameAr: "المدونة",
              nameEn: "Blog"
            }
          }
        ]
      })
    );

    await PublicRoutePage({ params: Promise.resolve({ segments: [] }) });

    expect([...apiMocks.getPublicCollections.mock.calls[0][0]]).toEqual(["pricing"]);
    expect(apiMocks.getPublicCollections.mock.calls[0][1]).toBeUndefined();
  });

  it.each([undefined, "DRAFT", "ACTIVE"])(
    "keeps the current post lookup with related section %s",
    async (status) => {
      apiMocks.getPublicCollections.mockResolvedValue(emptyCollections());
      apiMocks.getPublicPageByPath.mockResolvedValue(
        publicResponse({
          id: "post-page",
          purpose: "BLOG_POST",
          slugAr: "post",
          slugEn: "post",
          titleAr: "مقال",
          titleEn: "Post",
          widgets: [
            {
              config: {},
              contentAr: {},
              contentEn: {},
              id: "post-content",
              ordering: 0,
              status: "ACTIVE",
              widgetDefinition: {
                id: "post-content-definition",
                key: "blog_post_content",
                nameAr: "المقال",
                nameEn: "Post content"
              }
            },
            ...(status
              ? [
                  {
                    status,
                    id: "related",
                    ordering: 1,
                    widgetDefinition: { key: "blog_listing" },
                    config: { presentation: { widgetKey: "blog_listing", preset: "blogsRelated" } }
                  }
                ]
              : [])
          ]
        })
      );

      await PublicRoutePage({
        params: Promise.resolve({ segments: ["blogs", "post"] }),
        searchParams: Promise.resolve({ q: "ignore", relatedLimit: "24" })
      });

      expect(apiMocks.getPublicCollections).toHaveBeenCalledTimes(1);
      expect([...apiMocks.getPublicCollections.mock.calls[0][0]]).toEqual(["blog"]);
      expect(apiMocks.getPublicCollections.mock.calls[0][1]).toEqual({
        blog: {
          featuredLimit: 0,
          language: "en",
          pageId: "post-page",
          pageSize: 1,
          ...(status === "ACTIVE" ? { relatedLimit: 3 } : {})
        }
      });
    }
  );
});

describe("public route metadata media", () => {
  afterEach(() => {
    vi.clearAllMocks();
    vi.unstubAllEnvs();
  });

  it("keeps favicon and social metadata URLs free of the internal API address", async () => {
    vi.stubEnv("API_INTERNAL_BASE_URL", "http://api:4000/api/v1");
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "/api/v1");
    apiMocks.getPublicPageByPath.mockResolvedValue({
      branding: {
        brandNameAr: "تاسكدين",
        brandNameEn: "Taskedin",
        defaultOgImageMediaId: "social",
        faviconMediaId: "favicon"
      },
      defaultLanguage: "ar",
      language: "en",
      media: [
        {
          altTextAr: "أيقونة",
          altTextEn: "Icon",
          height: 96,
          id: "favicon",
          mimeType: "image/png",
          url: "/uploads/favicon.png",
          variants: [],
          width: 100
        },
        {
          altTextAr: "مشاركة",
          altTextEn: "Social",
          height: 630,
          id: "social",
          mimeType: "image/png",
          url: "/uploads/social.png",
          variants: [],
          width: 1200
        }
      ],
      page: {
        id: "home",
        indexable: true,
        purpose: "HOME",
        slugAr: "",
        slugEn: "",
        titleAr: "الرئيسية",
        titleEn: "Home"
      },
      siteSettings: { siteUrl: "https://taskedin.example" }
    });

    const metadata = await generateMetadata({ params: Promise.resolve({ segments: [] }) });
    const serialized = JSON.stringify(metadata);

    expect(serialized).toContain("/uploads/favicon.png");
    expect(serialized).toContain("/uploads/social.png");
    expect(serialized).not.toContain("http://api:4000");
  });
});
