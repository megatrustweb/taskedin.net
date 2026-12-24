import { describe, expect, it } from "vitest";
import { isSectionMediaText, articleMediaLimit } from "./public-media-values.ts";
import { publicActionBannerContentSchema } from "./public-home-widget-contracts.ts";

describe("section editorial data", () => {
  it("admits unique localized media copies and excludes source changes and markup", () => {
    const entry = {
      id: "a",
      altTextAr: "وصف",
      altTextEn: "Alt",
      captionAr: "",
      captionEn: "Caption"
    };
    expect(isSectionMediaText([entry])).toBe(true);
    for (const invalid of [
      [entry, entry],
      [{ ...entry, url: "file" }],
      [{ ...entry, altTextAr: "<b>" }],
      [{ ...entry, captionEn: "x".repeat(1001) }],
      [{ ...entry, altTextEn: "x".repeat(501) }],
      Array.from({ length: articleMediaLimit + 1 }, (_, id) => ({ ...entry, id: String(id) }))
    ]) {
      expect(isSectionMediaText(invalid)).toBe(false);
    }
  });
  it("limits the benefits below both banner styles to three", () => {
    const banner = {
      supportNote: "Try it",
      benefits: [{ label: "One" }, { label: "Two" }, { label: "Three" }]
    };
    expect(publicActionBannerContentSchema.safeParse({}).success).toBe(true);
    expect(publicActionBannerContentSchema.safeParse(banner).success).toBe(true);
    expect(
      publicActionBannerContentSchema.safeParse({
        ...banner,
        benefits: [...banner.benefits, { label: "Four" }]
      }).success
    ).toBe(false);
    expect(
      publicActionBannerContentSchema.safeParse({ supportNote: "x".repeat(241) }).success
    ).toBe(false);
  });
});
