import { describe, expect, it } from "vitest";

import { resolvePublicWidgetConfig } from "../../../shared-types-validation/src/index.ts";
import {
  buildPublicOnboardingSeed,
  isLegacyOnboardingComposition,
  publicOnboardingCategorySeeds,
  publicOnboardingCtaLabels,
  publicOnboardingTutorialSeeds,
  publicOnboardingWidgetKeys
} from "./public-onboarding.ts";

describe("public onboarding seed", () => {
  it("creates the exact ordered four-widget composition", () => {
    const widgets = buildPublicOnboardingSeed();
    expect(widgets.map((widget) => widget.key)).toEqual(publicOnboardingWidgetKeys);
    expect(widgets.map((widget) => widget.ordering)).toEqual([0, 1, 2, 3]);
    for (const widget of widgets) {
      expect(resolvePublicWidgetConfig(widget.key, widget.config).data.presentation).toBeDefined();
    }
  });

  it("seeds seven bilingual categories, one featured tutorial, and eight regular tutorials", () => {
    expect(publicOnboardingCategorySeeds).toHaveLength(7);
    expect(publicOnboardingTutorialSeeds).toHaveLength(9);
    expect(publicOnboardingTutorialSeeds.filter((tutorial) => tutorial.isFeatured)).toHaveLength(1);
    expect(publicOnboardingTutorialSeeds.filter((tutorial) => !tutorial.isFeatured)).toHaveLength(
      8
    );
    expect(
      publicOnboardingTutorialSeeds.every(
        (tutorial) =>
          tutorial.titleAr && tutorial.titleEn && tutorial.descriptionAr && tutorial.descriptionEn
      )
    ).toBe(true);
  });

  it("defines the bilingual per-record CTA labels from the current shared tutorial label", () => {
    expect(publicOnboardingCtaLabels).toEqual({ ar: "شاهد الدرس", en: "Watch Tutorial" });
  });

  it("only replaces the exact marked legacy placeholder", () => {
    expect(
      isLegacyOnboardingComposition([
        { key: "inner_hero", config: { localPlaceholder: true } },
        { key: "onboarding_videos", config: { localPlaceholder: true } }
      ])
    ).toBe(true);
    expect(isLegacyOnboardingComposition(buildPublicOnboardingSeed())).toBe(false);
    expect(
      isLegacyOnboardingComposition([
        { key: "inner_hero", config: { localPlaceholder: false } },
        { key: "onboarding_videos", config: { localPlaceholder: true } }
      ])
    ).toBe(false);
  });
});
