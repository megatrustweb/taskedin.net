import { describe, expect, it } from "vitest";
import { publishedPath } from "./published-path.ts";
import { excludedByRule } from "./site-discovery.ts";

describe("localized site discovery", () => {
  it.each([
    ["/blogs/report", "/blogs", true],
    ["/blogs/report", "/blogs$", false],
    ["/blogs/report", "/*/report$", true],
    ["/blogs/report", "/blogs/*por*$", true],
    ["/blogs/report", "/blogs/*report/*", false],
    ["/المدونة/دليل", "/" + encodeURIComponent("المدونة") + "/*", true],
    ["/offers", "/offers*offers$", false]
  ] as const)("checks %s against %s", (path, rule, expected) =>
    expect(excludedByRule(path, rule)).toBe(expected)
  );
  it("rejects invalid, cyclic, missing and unavailable segments", () => {
    const page = {
      id: "blog",
      parentId: null,
      slugEn: "blog",
      slugAr: "المدونة",
      purpose: "STANDARD"
    };
    const child = { ...page, id: "child", parentId: "blog", slugEn: "guide", slugAr: "دليل" };
    const valid = new Map([[page.id, page]]);
    expect(publishedPath(child, valid, "ar", "en")).toBe("/ar/المدونة/دليل");
    expect(publishedPath(child, new Map(), "ar", "en")).toBeNull();
    expect(publishedPath(page, new Map(), "ar", "en")).toBe("/ar/المدونة");
    expect(
      publishedPath(child, new Map([[page.id, { ...page, parentId: "blog" }]]), "ar", "en")
    ).toBeNull();
    expect(
      publishedPath({ ...page, localeAvailability: { ar: false, en: true } }, valid, "ar", "ar")
    ).toBeNull();
    for (const slugEn of ["../other", "admin-preview", "ar", "/", "", "guide?redirect=other"]) {
      expect(publishedPath({ ...page, slugEn }, valid, "en", "ar")).toBeNull();
    }
  });
});
