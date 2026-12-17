import { describe, expect, it } from "vitest";

import {
  blockIdentityKey,
  compositionMatchesTemplate,
  fallbackBlockNames,
  legacyTemplatePurpose,
  presentationPreset
} from "./legacy-composition-mapping.ts";

describe("legacy composition mapping", () => {
  it.each([
    ["home_template", "HOME"],
    ["standard_page_template", "STANDARD"],
    ["about_template", "ABOUT"],
    ["features_index_template", "FEATURES_INDEX"],
    ["feature_detail_template", "FEATURE_DETAIL"],
    ["blog_index_template", "BLOG_INDEX"],
    ["blog_post_template", "BLOG_POST"],
    ["pricing_template", "PRICING"],
    ["contact_template", "CONTACT"],
    ["faq_template", "FAQ"],
    ["onboarding_template", "ONBOARDING"],
    ["policy_template", "POLICY"],
    ["not_found_template", "NOT_FOUND"],
    ["blank_page_template", "STANDARD"],
    ["custom_unknown_template", "STANDARD"]
  ] as const)("maps %s to %s", (templateKey, expectedPurpose) => {
    expect(legacyTemplatePurpose(templateKey)).toBe(expectedPurpose);
  });

  it("builds a stable identity without humanizing its inputs", () => {
    expect(blockIdentityKey({ purpose: "HOME", rendererKey: "hero", preset: "homeHeroV2" })).toBe(
      "home.hero.homeHeroV2"
    );
  });

  it("reads only a string presentation preset and otherwise uses default", () => {
    expect(
      presentationPreset({
        presentation: { widgetKey: "cards_grid", preset: "featuresWheelV2" }
      })
    ).toBe("featuresWheelV2");
    expect(presentationPreset({ presentation: { preset: 3 } })).toBe("default");
    expect(presentationPreset({ preset: "outside-presentation" })).toBe("default");
    expect(presentationPreset(null)).toBe("default");
  });

  it("provides bilingual fallback names for known renderer variants", () => {
    expect(fallbackBlockNames("cards_grid", "customCards")).toEqual({
      nameAr: "شبكة بطاقات — customCards",
      nameEn: "Cards Grid — customCards"
    });
    expect(fallbackBlockNames("hero", "default")).toEqual({
      nameAr: "واجهة رئيسية",
      nameEn: "Hero"
    });
    expect(() => fallbackBlockNames("unknown_renderer", "default")).toThrow(
      "Unknown renderer key: unknown_renderer"
    );
  });

  it("matches only identical ordered block-identity sequences", () => {
    expect(compositionMatchesTemplate(["a", "b"], ["a", "b"])).toBe(true);
    expect(compositionMatchesTemplate(["b", "a"], ["a", "b"])).toBe(false);
    expect(compositionMatchesTemplate(["a"], ["a", "b"])).toBe(false);
  });
});
