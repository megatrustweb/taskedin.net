import { describe, expect, it } from "vitest";
import {
  languageDirection,
  localizedCataloguePath,
  localizedInternalPath,
  localizedString,
  pagePath,
  pagePathById
} from "./i18n";

const routes = [
  { id: "features", parentId: null, slugAr: "features", slugEn: "features" },
  { id: "reports", parentId: "features", slugAr: "التقارير", slugEn: "reports" }
];

describe("public i18n helpers", () => {
  it("resolves localized values with fallback", () => {
    expect(localizedString("ar", { ar: "", en: "English" })).toBe("English");
    expect(localizedString("en", { ar: "Arabic", en: "English" })).toBe("English");
  });

  it("resolves text direction", () => {
    expect(languageDirection("ar")).toBe("rtl");
    expect(languageDirection("en")).toBe("ltr");
  });

  it("omits default language prefixes", () => {
    expect(pagePath({ purpose: "HOME", slugAr: "بداية", slugEn: "start" }, "ar", "ar")).toBe("/");
    expect(pagePath({ slugAr: "المميزات", slugEn: "features" }, "en", "ar")).toBe("/en/features");
  });

  it("prefixes locale-neutral CMS paths only for the secondary language", () => {
    expect(localizedInternalPath("/pricing", "ar", "ar")).toBe("/pricing");
    expect(localizedInternalPath("/pricing?cycle=annual#plans", "en", "ar")).toBe(
      "/en/pricing?cycle=annual#plans"
    );
    expect(localizedInternalPath("/", "en", "ar")).toBe("/en");
    expect(localizedInternalPath("/ar/pricing", "en", "ar")).toBe("/ar/pricing");
    expect(localizedInternalPath("/en/pricing", "en", "ar")).toBe("/en/pricing");
  });

  it("builds nested Page-ID routes for Arabic and English default-language models", () => {
    expect(pagePathById("reports", routes, "ar", "ar")).toBe("/features/التقارير");
    expect(pagePathById("reports", routes, "en", "ar")).toBe("/en/features/reports");
    expect(pagePathById("reports", routes, "en", "en")).toBe("/features/reports");
    expect(pagePathById("reports", routes, "ar", "en")).toBe("/ar/features/التقارير");
  });

  it("localizes legacy links after migrating both Arabic slugs", () => {
    const current = routes.map((row) =>
      row.id === "features" ? { ...row, slugAr: "المميزات" } : row
    );
    expect(localizedCataloguePath("/features/reports?q=one#top", current, "ar", "ar")).toBe(
      "/المميزات/التقارير?q=one#top"
    );
    expect(localizedCataloguePath("/features/reports", current, "en", "ar")).toBe(
      "/en/features/reports"
    );
  });

  it("localizes only matching legacy CMS paths and preserves the query and anchor", () => {
    expect(localizedCataloguePath("/features/reports?q=one#top", routes, "ar", "en")).toBe(
      "/ar/features/التقارير?q=one#top"
    );
    expect(localizedCataloguePath("/features/التقارير", routes, "en", "ar")).toBe(
      "/en/features/reports"
    );
    expect(localizedCataloguePath("/", routes, "en", "ar")).toBe("/en");
    for (const path of ["/features/missing", "/uploads/file.pdf", "/ar/features", "/en/features"]) {
      expect(localizedCataloguePath(path, routes, "en", "ar")).toBe(path);
    }
  });

  it("fails closed when a Page-ID route is missing, orphaned, or cyclic", () => {
    const unsafeRoutes = [
      ...routes,
      { id: "orphan", parentId: "missing", slugAr: "يتيم", slugEn: "orphan" },
      { id: "cyclic-a", parentId: "cyclic-b", slugAr: "أ", slugEn: "a" },
      { id: "cyclic-b", parentId: "cyclic-a", slugAr: "ب", slugEn: "b" }
    ];

    expect(pagePathById("missing", unsafeRoutes, "en", "ar")).toBeNull();
    expect(pagePathById("orphan", unsafeRoutes, "en", "ar")).toBeNull();
    expect(pagePathById("cyclic-a", unsafeRoutes, "en", "ar")).toBeNull();
  });
});
