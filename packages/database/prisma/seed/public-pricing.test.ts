import { describe, expect, it } from "vitest";
import {
  pricingComparisonValuesV1Schema,
  pricingPlanDetailsV1Schema,
  resolvePublicWidgetConfig
} from "../../../shared-types-validation/src/index.ts";

import {
  buildPublicPricingSeed,
  isLegacyPricingComposition,
  pricingComparisonSeeds,
  pricingFaqSeeds,
  pricingModuleSeeds,
  pricingPlanSeeds,
  publicPricingSeo,
  publicPricingWidgetKeys
} from "./public-pricing.ts";

describe("public Pricing seed", () => {
  it("creates the complete ordered six-section composition", () => {
    const widgets = buildPublicPricingSeed();
    expect(widgets.map((widget) => widget.key)).toEqual(publicPricingWidgetKeys);
    expect(widgets.map((widget) => widget.ordering)).toEqual([0, 1, 2, 3, 4, 5]);
    for (const widget of widgets) {
      expect(resolvePublicWidgetConfig(widget.key, widget.config).data.presentation).toBeDefined();
    }
  });

  it("provides bilingual Pricing metadata without placeholder copy", () => {
    expect(publicPricingSeo.metaTitleEn).toBe("Taskedin Plans and Pricing");
    expect(JSON.stringify(publicPricingSeo)).not.toMatch(/placeholder|testing|pending/i);
    expect(JSON.stringify(publicPricingSeo)).not.toMatch(/تجريب|بانتظار/i);
  });

  it("uses exactly three stable CMS-managed plans with one popular plan", () => {
    expect(pricingPlanSeeds).toHaveLength(3);
    expect(new Set(pricingPlanSeeds.map((plan) => plan.key)).size).toBe(3);
    expect(pricingPlanSeeds.filter((plan) => plan.isMostPopular)).toHaveLength(1);
    for (const plan of pricingPlanSeeds) {
      expect(pricingPlanDetailsV1Schema.safeParse(plan.details).success).toBe(true);
      expect(plan.currency).toBe("EGP");
      expect(Number(plan.monthlyPrice)).toBeGreaterThan(0);
      expect(Number(plan.yearlyPrice)).toBeGreaterThan(0);
      expect(plan.moduleKeys.length).toBeGreaterThan(0);
      expect(plan.showTrialButton).toBe(true);
      expect(plan.ctaLabelEn).toBe("Try free for 14 days");
      expect(plan.ctaLabelAr).toBe("جرّب مجانًا لمدة 14 يومًا");
    }
    expect(pricingPlanSeeds.map((plan) => plan.nameEn)).toEqual(["Starter", "Pro", "Business"]);
    expect(pricingPlanSeeds.map((plan) => plan.descriptionEn)).toEqual([
      "For small teams organizing daily work.",
      "For growing teams automating work every week.",
      "For organizations that need governance and scale."
    ]);
  });

  it("seeds strict typed comparison cells keyed by every stable plan", () => {
    expect(pricingComparisonSeeds).toHaveLength(12);
    for (const row of pricingComparisonSeeds) {
      expect(pricingComparisonValuesV1Schema.safeParse(row.values).success).toBe(true);
      expect(Object.keys(row.values.cells).sort()).toEqual(["enterprise", "growth", "starter"]);
    }
  });

  it("keeps all canonical public Pricing data production-ready", () => {
    const publicData = JSON.stringify({
      widgets: buildPublicPricingSeed(),
      plans: pricingPlanSeeds,
      modules: pricingModuleSeeds,
      comparison: pricingComparisonSeeds,
      faqs: pricingFaqSeeds
    });

    expect(publicData).not.toMatch(/pending approval|pending content-owner|placeholder|testing/i);
    expect(publicData).not.toMatch(/بانتظار الاعتماد|تجريب/i);
  });

  it("only migrates the exact three-widget legacy Pricing composition", () => {
    expect(
      isLegacyPricingComposition([
        { key: "inner_hero" },
        { key: "pricing_plans" },
        { key: "comparison_table" }
      ])
    ).toBe(true);
    expect(isLegacyPricingComposition(buildPublicPricingSeed())).toBe(false);
    expect(isLegacyPricingComposition([{ key: "inner_hero" }])).toBe(false);
  });
});
