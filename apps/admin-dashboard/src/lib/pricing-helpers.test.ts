import { describe, expect, it } from "vitest";
import { createAdminTranslator } from "../i18n/translator";
import {
  canPublishPricingPlan,
  mostPopularWarning,
  pricingPlanCountWarning,
  pricingReadinessIssues
} from "./pricing-helpers";

describe("pricing helpers", () => {
  const published = ["1", "2", "3", "4", "5"].map((id) => ({ id, status: "PUBLISHED" }));
  const catalog = [...published, { id: "6", status: "DRAFT" }];

  it("supports one to five published plans and excludes drafts", () => {
    for (const count of [1, 2, 3, 4, 5]) {
      expect(pricingPlanCountWarning(published.slice(0, count))).toBeNull();
    }
    expect(pricingPlanCountWarning(catalog)).toBeNull();
    expect(pricingPlanCountWarning([])).toBeTruthy();
    expect(pricingPlanCountWarning([...published, { id: "6", status: "PUBLISHED" }])).toContain(
      "one to five plans"
    );
  });

  it("allows a fifth plan or an edit but prevents publishing a sixth", () => {
    const withTwoDrafts = catalog.map((plan) =>
      plan.id === "5" ? { ...plan, status: "DRAFT" } : plan
    );
    expect(canPublishPricingPlan(withTwoDrafts)).toBe(true);
    expect(canPublishPricingPlan(withTwoDrafts, "5")).toBe(true);
    expect(canPublishPricingPlan(catalog, "5")).toBe(true);
    expect(canPublishPricingPlan(catalog)).toBe(false);
    expect(canPublishPricingPlan(catalog, "6")).toBe(false);
    expect(canPublishPricingPlan([...catalog.slice(1), { id: "1", status: "ARCHIVED" }], "6")).toBe(
      true
    );
  });

  it("warns when multiple active plans are most popular", () => {
    expect(
      mostPopularWarning([
        { id: "1", status: "PUBLISHED", isMostPopular: true },
        { id: "2", status: "PUBLISHED", isMostPopular: true },
        { id: "3", status: "DRAFT", isMostPopular: true }
      ])
    ).toContain("Exactly one");
  });

  it("requires exactly one popular plan, including the zero-popular case", () => {
    expect(mostPopularWarning([{ id: "1", status: "PUBLISHED" }])).toContain("Exactly one");
  });

  it("reports missing commercial data and invalid discount pairs without inventing values", () => {
    expect(
      pricingReadinessIssues([
        {
          id: "1",
          key: "starter",
          nameAr: "البداية",
          nameEn: "Starter",
          status: "PUBLISHED",
          isMostPopular: true,
          monthlyPrice: "20",
          monthlyPriceBeforeDiscount: "10",
          currency: "USD"
        },
        { id: "2", key: "growth", status: "PUBLISHED" },
        { id: "3", key: "enterprise", status: "PUBLISHED" }
      ])
    ).toEqual(
      expect.arrayContaining([
        expect.stringContaining("monthly before-discount"),
        expect.stringContaining("needs both a monthly price and yearly total")
      ])
    );
  });

  it("renders one-to-five and one-popular readiness diagnostics in professional Arabic", () => {
    const arabic = createAdminTranslator("ar");
    const plans = [{ id: "starter", status: "PUBLISHED" }];

    expect(pricingPlanCountWarning([], arabic)).toContain("خمس باقات");
    expect(mostPopularWarning(plans, arabic)).toContain("باقة منشورة واحدة فقط");
  });

  it("localizes monthly and yearly discount issues while preserving plan identifiers", () => {
    const arabic = createAdminTranslator("ar");
    const issues = pricingReadinessIssues(
      [
        {
          id: "starter-id",
          key: "starter",
          nameAr: "البداية",
          nameEn: "Starter",
          status: "PUBLISHED",
          isMostPopular: true,
          monthlyPrice: "20",
          monthlyPriceBeforeDiscount: "10",
          yearlyPrice: "200",
          yearlyPriceBeforeDiscount: "100",
          currency: "USD"
        }
      ],
      arabic
    );

    expect(issues).toEqual(
      expect.arrayContaining([
        expect.stringContaining("السعر الشهري قبل الخصم"),
        expect.stringContaining("السعر السنوي قبل الخصم")
      ])
    );
    expect(issues.join(" ")).toContain("البداية");
  });
});
