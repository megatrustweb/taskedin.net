import { describe, expect, it } from "vitest";
import { isLocalizedImages, resolveLocalizedImages } from "./localized-images.ts";

describe("localized section images", () => {
  it("accepts strictly scoped image references with bounded unique paths", () => {
    const hero = { path: ["desktopMediaId"], mediaIdEn: "image_1" };
    expect(isLocalizedImages([hero])).toBe(true);
    expect(isLocalizedImages([hero, hero])).toBe(false);
    expect(isLocalizedImages([{ ...hero, extra: true }])).toBe(false);
    expect(isLocalizedImages([{ ...hero, mediaIdAr: "javascript:invalid" }])).toBe(false);
    for (const path of [
      ["title"],
      ["pdfMediaId"],
      ["badges", "one", "mediaId"],
      ["__proto__"],
      ["constructor", "id", "mediaId"],
      ["solutions", "tab", "slides", "a/1", "mediaId"],
      ["cards_grid", "card", "title"]
    ]) {
      expect(isLocalizedImages([{ ...hero, path }])).toBe(false);
    }
    const oversized = Array.from({ length: 257 }, (_, i) => ({
      path: ["logos", "row-" + i, "mediaId"]
    }));
    expect(isLocalizedImages(oversized)).toBe(false);
  });

  it("applies image fields to the requested items and slides without altering either source", () => {
    const config = {
      featureDetail: { mediaId: "shared-hero" },
      localizedImages: [
        { path: ["featureDetail", "mediaId"], mediaIdAr: "hero-ar" },
        { path: ["badges", "one", "iconMediaId"], mediaIdEn: "badge-en" },
        { path: ["cards_grid", "second", "iconMediaId"], mediaIdAr: "icon-ar" },
        { path: ["cards_grid", "second", "imageMediaId"], mediaIdEn: "photo-en" },
        { path: ["solutions", "two", "slides", "a", "mediaId"], mediaIdAr: "slide-ar" }
      ]
    };
    const slide = { id: "a", mediaId: "shared-slide" };
    const content = {
      badges: [{ id: "one", iconMediaId: "badge" }],
      cards_grid: [{ id: "second", iconMediaId: "icon", imageMediaId: "photo" }, { id: "first" }],
      solutions: [
        { id: "one", slides: [slide] },
        { id: "two", slides: [slide] }
      ]
    };
    const before = structuredClone({ config, content });
    const ar = resolveLocalizedImages<Record<string, unknown>>(config, content, "ar");
    const en = resolveLocalizedImages<Record<string, unknown>>(config, content, "en");
    expect(ar.config).toEqual({ featureDetail: { mediaId: "hero-ar" } });
    expect(en.config).toEqual({ featureDetail: { mediaId: "shared-hero" } });
    expect(ar.content.badges).toEqual(content.badges);
    expect(en.content.badges).toEqual([{ id: "one", iconMediaId: "badge-en" }]);
    expect(ar.content.cards_grid).toEqual([
      { id: "second", iconMediaId: "icon-ar", imageMediaId: "photo" },
      { id: "first" }
    ]);
    expect(en.content.cards_grid).toEqual([
      { id: "second", iconMediaId: "icon", imageMediaId: "photo-en" },
      { id: "first" }
    ]);
    expect(ar.content.solutions).toEqual([
      { id: "one", slides: [slide] },
      { id: "two", slides: [{ ...slide, mediaId: "slide-ar" }] }
    ]);
    expect(en.content.solutions).toEqual(content.solutions);
    expect({ config, content }).toEqual(before);
  });
});
