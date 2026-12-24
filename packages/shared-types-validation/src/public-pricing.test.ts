import { describe, expect, it } from "vitest";

import {
  pricingComparisonValuesV1Schema,
  pricingPlanDetailsV1Schema,
  publicPricingTeaserConfigSchema,
  publicPricingResponseSchema,
  resolveActivePricingDisplayMode,
  resolvePricingComparisonValues,
  resolvePricingPlanDetails
} from "./public-pricing.ts";

const details = {
  version: 1 as const,
  features: [{ ar: "إدارة المهام", en: "Task management" }],
  limits: [{ ar: "عدد المستخدمين يحدد من الإدارة", en: "User limit is CMS-managed" }]
};

const comparison = {
  version: 1 as const,
  group: {
    key: "task-management",
    labelAr: "إدارة المهام",
    labelEn: "Task Management",
    ordering: 0
  },
  tooltipAr: "قيمة محلية تجريبية",
  tooltipEn: "Local development value",
  cells: {
    starter: { kind: "included" as const },
    growth: { kind: "number" as const, value: 10, suffixAr: "مستخدمين", suffixEn: "users" },
    enterprise: { kind: "text" as const, ar: "مخصص", en: "Custom" }
  }
};

describe("Pricing managed-content contracts", () => {
  it("validates scheduled Home pricing presentations and resolves their active window", () => {
    const config = {
      pricingDisplayMode: "seasonalOffer",
      offerStartsAt: "2026-11-01T00:00:00.000Z",
      offerEndsAt: "2026-12-01T00:00:00.000Z"
    };

    expect(publicPricingTeaserConfigSchema.safeParse(config).success).toBe(true);
    expect(resolveActivePricingDisplayMode(config, new Date("2026-11-15T12:00:00.000Z"))).toBe(
      "seasonalOffer"
    );
    expect(resolveActivePricingDisplayMode(config, new Date("2026-12-01T00:00:00.000Z"))).toBe(
      "annualSavings"
    );
    expect(
      publicPricingTeaserConfigSchema.safeParse({
        ...config,
        offerEndsAt: "2026-10-01T00:00:00.000Z"
      }).success
    ).toBe(false);
  });

  it("accepts independently authored localized plan details", () => {
    expect(pricingPlanDetailsV1Schema.parse(details)).toEqual(details);
    expect(resolvePricingPlanDetails(details)).toEqual({ data: details, issues: [] });
  });

  it("accepts structured feature artwork and a managed secondary link while rejecting arbitrary URLs and icon names", () => {
    const plan = {
      ...details,
      trialExternalLinkKey: "other_trial",
      features: [{ ar: "مهام", en: "Tasks", iconKey: "badge-check", iconMediaId: "badge" }]
    };
    expect(pricingPlanDetailsV1Schema.parse(plan)).toEqual(plan);
    for (const value of [
      { trialExternalLinkKey: "https://example.test" },
      { features: [{ ...plan.features[0], iconMediaId: "/image.png" }] },
      { features: [{ ...plan.features[0], iconKey: "unknown" }] }
    ]) {
      expect(pricingPlanDetailsV1Schema.safeParse({ ...plan, ...value }).success).toBe(false);
    }
  });

  it("resolves optional Contact routing and plain trial text without copying between languages", () => {
    const trialLabel = { ar: "جرّب مجانًا", en: "" };
    const input = { ...details, trialLabel, ctaContactPage: true };
    expect(resolvePricingPlanDetails(input)).toEqual({ data: input, issues: [] });
    for (const invalid of [
      { trialLabel: { ar: " ", en: "" } },
      { trialLabel: { ...trialLabel, en: "<b>Try</b>" } },
      { trialLabel: { ...trialLabel, en: "x".repeat(1001) } },
      { trialLabel: { ...trialLabel, url: "https://example.org" } },
      { ctaContactPage: "true" },
      { ctaContactPage: false }
    ]) {
      expect(resolvePricingPlanDetails({ ...details, ...invalid }).data).toBeNull();
    }
  });

  it("accepts typed comparison cells keyed by immutable plan keys", () => {
    expect(pricingComparisonValuesV1Schema.parse(comparison)).toEqual(comparison);
    expect(resolvePricingComparisonValues(comparison)).toEqual({ data: comparison, issues: [] });
  });

  it("rejects arbitrary markup, unknown cell kinds, and unversioned JSON", () => {
    expect(
      pricingPlanDetailsV1Schema.safeParse({
        version: 1,
        features: [{ ar: "<script>alert(1)</script>", en: "Unsafe" }]
      }).success
    ).toBe(false);
    expect(
      pricingComparisonValuesV1Schema.safeParse({
        ...comparison,
        cells: { starter: { kind: "html", value: "<b>yes</b>" } }
      }).success
    ).toBe(false);
    expect(resolvePricingPlanDetails({ features: ["legacy"] }).data).toBeNull();
  });

  it("validates the complete least-data public response", () => {
    const module = {
      id: "module-1",
      nameAr: "المهام",
      nameEn: "Tasks",
      iconMediaId: null,
      tooltipAr: null,
      tooltipEn: null,
      ordering: 0
    };
    const response = {
      plans: [
        {
          id: "plan-1",
          pricingType: "FIXED",
          key: "starter",
          nameAr: "الباقة الأولى",
          nameEn: "TBD Plan A",
          descriptionAr: null,
          descriptionEn: null,
          monthlyPrice: null,
          yearlyPrice: "0",
          monthlyPriceBeforeDiscount: null,
          yearlyPriceBeforeDiscount: null,
          currency: null,
          isMostPopular: false,
          ordering: 0,
          ctaLabelAr: null,
          ctaLabelEn: null,
          ctaExternalLinkKey: null,
          details,
          modules: [module]
        }
      ],
      modules: [module],
      comparisonRows: [
        { id: "row-1", labelAr: "المهام", labelEn: "Tasks", ordering: 0, values: comparison }
      ],
      media: []
    };

    expect(publicPricingResponseSchema.safeParse(response).success).toBe(true);
    const plans = ["free", "team", "business", "pro", "enterprise"].map((key, ordering) => ({
      ...response.plans[0],
      id: key,
      key,
      ordering
    }));
    expect(publicPricingResponseSchema.safeParse({ ...response, plans }).success).toBe(true);
    expect(
      publicPricingResponseSchema.safeParse({
        ...response,
        plans: [...plans, { ...plans[0], id: "extra", key: "extra", ordering: 5 }]
      }).success
    ).toBe(false);
    expect(
      publicPricingResponseSchema.safeParse({
        ...response,
        plans: [{ ...response.plans[0], pricingType: undefined }]
      }).success
    ).toBe(false);
    const quote = { ...response.plans[0], pricingType: "REQUEST_QUOTE", yearlyPrice: null };
    const trial = { ...details, trialLabel: { ar: "جرّب", en: "Try" } };
    const contact = { ...details, ctaContactPage: true };
    const fixed = response.plans[0];
    for (const invalid of [
      { ...fixed, showTrialButton: false, details: trial },
      { ...fixed, ctaExternalLinkKey: "subscribe", details: contact },
      { ...quote, details: contact },
      { ...quote, showTrialButton: true, details: trial }
    ]) {
      expect(publicPricingResponseSchema.safeParse({ ...response, plans: [invalid] }).success).toBe(
        false
      );
    }
    expect(publicPricingResponseSchema.safeParse({ ...response, plans: [quote] }).success).toBe(
      true
    );
    for (const field of [
      "monthlyPrice",
      "yearlyPrice",
      "monthlyPriceBeforeDiscount",
      "yearlyPriceBeforeDiscount",
      "currency"
    ]) {
      expect(
        publicPricingResponseSchema.safeParse({
          ...response,
          plans: [{ ...quote, [field]: field === "currency" ? "USD" : "0" }]
        }).success
      ).toBe(false);
    }
    expect(
      publicPricingResponseSchema.safeParse({ ...response, internalSecret: "no" }).success
    ).toBe(false);
    expect(
      publicPricingResponseSchema.safeParse({
        ...response,
        plans: [{ ...response.plans[0], currency: "TBD" }]
      }).success
    ).toBe(false);
  });
});
