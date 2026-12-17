import { describe, expect, it } from "vitest";
import { buildRoutePreviews } from "./route-preview";

describe("buildRoutePreviews", () => {
  it("keeps Arabic prefixless when Arabic is default", () => {
    const previews = buildRoutePreviews({
      defaultLanguage: "ar",
      slugAr: "about",
      slugEn: "about"
    });
    expect(previews[0]).toMatchObject({ ar: "/", en: "/en" });
    expect(previews[1]).toMatchObject({ ar: "/about", en: "/en/about" });
  });

  it("keeps English prefixless when English is default", () => {
    const previews = buildRoutePreviews({
      defaultLanguage: "en",
      slugAr: "about",
      slugEn: "about"
    });
    expect(previews[0]).toMatchObject({ ar: "/ar", en: "/" });
    expect(previews[1]).toMatchObject({ ar: "/ar/about", en: "/about" });
  });
});
