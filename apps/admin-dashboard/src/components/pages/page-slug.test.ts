import { describe, expect, it } from "vitest";

import { canonicalPageUrl, normalizePageSlug } from "./page-slug";

describe("Page slug helpers", () => {
  it("normalizes Unicode titles and replaces link-incompatible runs once", () => {
    expect(normalizePageSlug("  Smart New Page! 2026  ")).toBe("smart-new-page-2026");
    expect(normalizePageSlug("صفحة اختبار جديدة")).toBe("صفحة-اختبار-جديدة");
  });

  it("builds canonical routes from the configured default language", () => {
    expect(canonicalPageUrl("https://example.test", "ar", "تعريف", undefined, "ar")).toBe(
      "https://example.test/%D8%AA%D8%B9%D8%B1%D9%8A%D9%81"
    );
    expect(canonicalPageUrl("https://example.test", "en", "about", undefined, "ar")).toBe(
      "https://example.test/en/about"
    );
    expect(canonicalPageUrl("https://example.test", "en", "about", undefined, "en")).toBe(
      "https://example.test/about"
    );
  });
});
