import { describe, expect, it } from "vitest";
import {
  alternateLanguage,
  buildBreadcrumbs,
  buildHreflangUrls,
  buildLocalizedRoutes,
  findMissingContentIssues,
  resolvePublicRoute,
  resolveRequestedLanguageFromPath
} from "./index.js";

describe("resolvePublicRoute", () => {
  it("omits prefix for Arabic when default language is Arabic", () => {
    expect(
      resolvePublicRoute({
        defaultLanguage: "ar",
        targetLanguage: "ar",
        page: { slugAr: "about-us", slugEn: "about-us" }
      }).path
    ).toBe("/about-us");
  });

  it("uses /en prefix for English when default language is Arabic", () => {
    expect(
      resolvePublicRoute({
        defaultLanguage: "ar",
        targetLanguage: "en",
        page: { slugAr: "about-us", slugEn: "about-us" }
      }).path
    ).toBe("/en/about-us");
  });

  it("uses /ar prefix for Arabic when default language is English", () => {
    expect(
      resolvePublicRoute({
        defaultLanguage: "en",
        targetLanguage: "ar",
        page: { slugAr: "features", slugEn: "features" }
      }).path
    ).toBe("/ar/features");
  });

  it("resolves feature child pages through parent hierarchy", () => {
    expect(
      resolvePublicRoute({
        defaultLanguage: "en",
        targetLanguage: "en",
        parents: [{ slugAr: "features", slugEn: "features" }],
        page: { slugAr: "dashboards", slugEn: "dashboards" }
      }).path
    ).toBe("/features/dashboards");
  });

  it("resolves blog child pages through parent hierarchy", () => {
    expect(
      resolvePublicRoute({
        defaultLanguage: "ar",
        targetLanguage: "en",
        parents: [{ slugAr: "blogs", slugEn: "blogs" }],
        page: { slugAr: "sample-post", slugEn: "sample-post" }
      }).path
    ).toBe("/en/blogs/sample-post");
  });

  it("flags missing localized slugs and uses fallback", () => {
    const route = resolvePublicRoute({
      defaultLanguage: "ar",
      targetLanguage: "en",
      page: { slugAr: "fallback-only", slugEn: "" }
    });
    expect(route).toEqual({
      path: "/en/fallback-only",
      usedFallbackSlug: true,
      missingSlugLanguage: "en"
    });
  });
});

describe("Phase 4B route helpers", () => {
  it("builds sitemap routes for both languages", () => {
    expect(
      buildLocalizedRoutes({
        defaultLanguage: "ar",
        page: { slugAr: "المميزات", slugEn: "features", updatedAt: "2026-01-01" }
      }).map((route) => route.path)
    ).toEqual(["/المميزات", "/en/features"]);
  });

  it("excludes noindex pages from sitemap routes", () => {
    expect(
      buildLocalizedRoutes({
        defaultLanguage: "ar",
        page: { slugAr: "خاص", slugEn: "private", indexable: false }
      })
    ).toEqual([]);
  });

  it("builds hreflang URLs", () => {
    expect(
      buildHreflangUrls({
        defaultLanguage: "en",
        page: { slugAr: "الأسعار", slugEn: "pricing" },
        siteUrl: "https://taskedin.example/"
      })
    ).toEqual({
      ar: "https://taskedin.example/ar/الأسعار",
      en: "https://taskedin.example/pricing"
    });
  });

  it("builds breadcrumbs from parent hierarchy", () => {
    expect(
      buildBreadcrumbs({
        defaultLanguage: "ar",
        language: "en",
        segments: [
          { title: { ar: "المميزات", en: "Features" }, slug: { ar: "المميزات", en: "features" } },
          {
            title: { ar: "التقارير", en: "Reports" },
            slug: { ar: "التقارير", en: "reports" }
          }
        ]
      })
    ).toEqual([
      { label: "Features", path: "/en/features" },
      { label: "Reports", path: "/en/features/reports" }
    ]);
  });

  it("finds missing content issues", () => {
    expect(
      findMissingContentIssues({
        id: "page_1",
        titleAr: "",
        titleEn: "Page",
        slugAr: null,
        slugEn: "page",
        widgets: [{ id: "widget_1", contentEn: {} }]
      })
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ field: "titleAr", severity: "error" }),
        expect.objectContaining({ field: "slugAr", severity: "error" }),
        expect.objectContaining({ field: "seoJson", severity: "warning" }),
        expect.objectContaining({ field: "contentAr", severity: "warning" })
      ])
    );
  });
});

describe("resolveRequestedLanguageFromPath", () => {
  it("uses the CMS default language for prefixless routes", () => {
    expect(resolveRequestedLanguageFromPath(["features"], "ar")).toEqual({
      language: "ar",
      pathSegments: ["features"]
    });
  });

  it("uses explicit language prefixes when present", () => {
    expect(resolveRequestedLanguageFromPath(["en", "features"], "ar")).toEqual({
      explicitLanguagePrefix: "en",
      language: "en",
      pathSegments: ["features"]
    });
  });

  it("keeps redundant default-language prefixes explicit for backend lookup", () => {
    expect(resolveRequestedLanguageFromPath(["ar", "missing-page"], "ar")).toEqual({
      explicitLanguagePrefix: "ar",
      language: "ar",
      pathSegments: ["missing-page"]
    });
    expect(resolveRequestedLanguageFromPath(["en", "missing-page"], "en")).toEqual({
      explicitLanguagePrefix: "en",
      language: "en",
      pathSegments: ["missing-page"]
    });
  });

  it("returns the alternate language", () => {
    expect(alternateLanguage("ar")).toBe("en");
    expect(alternateLanguage("en")).toBe("ar");
  });
});
