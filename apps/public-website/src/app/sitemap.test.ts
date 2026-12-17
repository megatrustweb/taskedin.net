import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const apiMocks = vi.hoisted(() => ({
  getPublicBootstrap: vi.fn(),
  getPublicPagesTree: vi.fn()
}));

vi.mock("../lib/api-client", () => apiMocks);

import sitemap from "./sitemap";

function page(
  id: string,
  parentId: string | null,
  slugAr: string,
  slugEn: string,
  overrides: Record<string, unknown> = {}
) {
  return {
    id,
    purpose: "STANDARD",
    titleAr: slugAr,
    titleEn: slugEn,
    slugAr,
    slugEn,
    parentId,
    indexable: true,
    updatedAt: "2026-08-02T00:00:00.000Z",
    localeAvailability: { ar: true, en: true },
    template: { key: "standard", nameAr: "صفحة", nameEn: "Page" },
    ...overrides
  };
}

describe("public sitemap", () => {
  beforeEach(() => {
    apiMocks.getPublicBootstrap.mockReset();
    apiMocks.getPublicPagesTree.mockReset();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each([
    [
      "ar",
      [
        "https://taskedin.example/features-ar/reports-ar/analytics-ar",
        "https://taskedin.example/en/features/reports/analytics",
        "https://taskedin.example/features-ar",
        "https://taskedin.example/en/features",
        "https://taskedin.example/features-ar/reports-ar",
        "https://taskedin.example/en/features/reports"
      ]
    ],
    [
      "en",
      [
        "https://taskedin.example/ar/features-ar/reports-ar/analytics-ar",
        "https://taskedin.example/features/reports/analytics",
        "https://taskedin.example/ar/features-ar",
        "https://taskedin.example/features",
        "https://taskedin.example/ar/features-ar/reports-ar",
        "https://taskedin.example/features/reports"
      ]
    ]
  ] as const)(
    "omits missing-parent branches without inventing root URLs when default language is %s",
    async (defaultLanguage, expectedUrls) => {
      apiMocks.getPublicBootstrap.mockResolvedValue({
        defaultLanguage,
        siteSettings: { siteUrl: "https://taskedin.example" }
      });
      apiMocks.getPublicPagesTree.mockResolvedValue([
        page("valid_grandchild", "valid_child", "analytics-ar", "analytics"),
        page("missing_orphan", "missing_parent", "orphan-ar", "orphan"),
        page("valid_root", null, "features-ar", "features"),
        page("valid_child", "valid_root", "reports-ar", "reports"),
        page("orphan_descendant", "missing_orphan", "child-ar", "child")
      ]);

      const entries = await sitemap();

      expect(entries.map((entry) => entry.url)).toEqual(expectedUrls);
      expect(entries.map((entry) => entry.url).join("\n")).not.toMatch(/orphan|child-ar/);
    }
  );

  it("omits self and multi-node cycles without losing valid entries or overflowing recursion", async () => {
    apiMocks.getPublicBootstrap.mockResolvedValue({
      defaultLanguage: "ar",
      siteSettings: { siteUrl: "https://taskedin.example" }
    });
    apiMocks.getPublicPagesTree.mockResolvedValue([
      page("valid_root", null, "features-ar", "features"),
      page("self_cycle", "self_cycle", "self-ar", "self"),
      page("cycle_a", "cycle_b", "cycle-a-ar", "cycle-a"),
      page("cycle_b", "cycle_a", "cycle-b-ar", "cycle-b"),
      page("cycle_descendant", "cycle_a", "cycle-child-ar", "cycle-child")
    ]);

    const entries = await sitemap();

    expect(entries.map((entry) => entry.url)).toEqual([
      "https://taskedin.example/features-ar",
      "https://taskedin.example/en/features"
    ]);
  });

  it("emits each locale independently and inherits unavailable ancestors", async () => {
    apiMocks.getPublicBootstrap.mockResolvedValue({
      defaultLanguage: "ar",
      siteSettings: { siteUrl: "https://taskedin.example" }
    });
    apiMocks.getPublicPagesTree.mockResolvedValue([
      page("root", null, "الجذر", "root", {
        localeAvailability: { ar: false, en: true }
      }),
      page("child", "root", "تفاصيل", "details", {
        localeAvailability: { ar: true, en: true }
      }),
      page("arabic_only", null, "عربي", "", {
        localeAvailability: { ar: true, en: false }
      })
    ]);

    const entries = await sitemap();

    expect(entries.map((entry) => entry.url)).toEqual([
      "https://taskedin.example/en/root",
      "https://taskedin.example/en/root/details",
      "https://taskedin.example/عربي"
    ]);
  });

  it("omits non-indexable pages without treating optional empty copy as route failure", async () => {
    apiMocks.getPublicBootstrap.mockResolvedValue({
      defaultLanguage: "en",
      siteSettings: { siteUrl: "https://taskedin.example" }
    });
    apiMocks.getPublicPagesTree.mockResolvedValue([
      page("hidden", null, "مخفي", "hidden", { indexable: false }),
      page("ready", null, "جاهز", "ready", { titleAr: "", titleEn: "" })
    ]);

    const entries = await sitemap();

    expect(entries.map((entry) => entry.url)).toEqual([
      "https://taskedin.example/ar/جاهز",
      "https://taskedin.example/ready"
    ]);
  });

  it("suppresses sitemap entries when disabled even if the page tree is unavailable", async () => {
    apiMocks.getPublicBootstrap.mockResolvedValue({ siteSettings: { sitemapEnabled: false } });
    apiMocks.getPublicPagesTree.mockClear();
    expect(await sitemap()).toEqual([]);
    expect(apiMocks.getPublicPagesTree).not.toHaveBeenCalled();
  });

  it("avoids publishing a fabricated sitemap when the backend is unavailable", async () => {
    apiMocks.getPublicBootstrap.mockRejectedValue(new Error("API unavailable"));
    vi.stubEnv("PUBLIC_SITE_URL", "https://fallback.taskedin.example/");

    await expect(sitemap()).rejects.toThrow("API unavailable");
  });
  it("excludes a redirected root and blocked translations and adds reciprocal x-default links", async () => {
    apiMocks.getPublicBootstrap.mockResolvedValue({
      defaultLanguage: "en",
      siteSettings: {
        siteUrl: "https://taskedin.example",
        landingPageId: "go",
        robotsTxt: "/ar/*$"
      }
    });
    const articles = page("go", null, "المقالات", "blogs");
    apiMocks.getPublicPagesTree.mockResolvedValue([
      page("main", null, "الرئيسية", "home", { purpose: "HOME" }),
      articles,
      articles
    ]);
    const entries = await sitemap();
    expect(entries).toHaveLength(1);
    const url = "https://taskedin.example/blogs";
    expect(entries[0]).toEqual({
      url,
      lastModified: new Date(articles.updatedAt),
      alternates: { languages: { en: url, "x-default": url } }
    });
  });
  it("omits the entire sitemap in maintenance mode", async () => {
    apiMocks.getPublicBootstrap.mockResolvedValue({
      siteSettings: { visitorNotice: "maintenance" }
    });
    expect(await sitemap()).toEqual([]);
    expect(apiMocks.getPublicPagesTree).not.toHaveBeenCalled();
  });
});
