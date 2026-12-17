import { describe, expect, it } from "vitest";
import { createAdminTranslator } from "../i18n/translator";
import {
  mostPopularWarning,
  pricingPlanCountWarning,
  pricingReadinessIssues
} from "./pricing-helpers";

describe("pricing helpers", () => {
  it("warns when active plans are not exactly three", () => {
    expect(pricingPlanCountWarning([{ id: "1", status: "PUBLISHED" }])).toContain("exactly 3");
    expect(
      pricingPlanCountWarning([
        { id: "1", status: "PUBLISHED" },
        { id: "2", status: "PUBLISHED" },
        { id: "3", status: "PUBLISHED" }
      ])
    ).toBeNull();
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

  it("renders exactly-three and one-popular readiness diagnostics in professional Arabic", () => {
    const arabic = createAdminTranslator("ar");
    const plans = [{ id: "starter", status: "PUBLISHED" }];

    expect(pricingPlanCountWarning(plans, arabic)).toContain("ثلاث باقات منشورة");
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
