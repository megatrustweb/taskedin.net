import { describe, expect, it } from "vitest";

import { migratePublicPricingContentV2 } from "./public-pricing-content-migration.ts";

describe("public Pricing content migration", () => {
  it("upgrades the untouched Home pricing copy and enables annual savings", () => {
    const result = migratePublicPricingContentV2(
      "HOME",
      {
        key: "pricing_teaser",
        contentEn: {
          eyebrow: "OUR PRICING",
          title: "Simple, Transparent Pricing",
          missingPriceLabel: "Price pending approval"
        },
        contentAr: {
          eyebrow: "الأسعار",
          title: "أسعار بسيطة وواضحة",
          missingPriceLabel: "السعر بانتظار الاعتماد"
        },
        config: {
          primaryCtaLink: "/pricing",
          presentation: { preset: "default", widgetKey: "pricing_teaser" }
        }
      },
      {
        key: "pricing_teaser",
        contentEn: {
          eyebrow: "TASKEDIN PRICING",
          title: "Choose the plan that moves work forward",
          missingPriceLabel: "Contact us"
        },
        contentAr: {
          eyebrow: "باقات TASKEDIN",
          title: "اختر الباقة التي تدفع العمل إلى الأمام",
          missingPriceLabel: "تواصل معنا"
        },
        config: {
          defaultBillingPeriod: "yearly",
          pricingDisplayMode: "annualSavings",
          primaryCtaLink: "/pricing",
          presentation: { preset: "default", widgetKey: "pricing_teaser" }
        }
      }
    );

    expect(result.changed).toBe(true);
    expect(result.contentEn).toMatchObject({
      title: "Choose the plan that moves work forward",
      missingPriceLabel: "Contact us"
    });
    expect(result.config).toMatchObject({
      defaultBillingPeriod: "yearly",
      pricingDisplayMode: "annualSavings"
    });
  });

  it("preserves customized fields while adding missing presentation controls", () => {
    const result = migratePublicPricingContentV2(
      "PRICING",
      {
        key: "pricing_plans",
        contentEn: { title: "Our custom title", missingPriceLabel: "Price pending approval" },
        contentAr: { title: "عنوان مخصص", missingPriceLabel: "السعر بانتظار الاعتماد" },
        config: {
          defaultBillingPeriod: "monthly",
          localPlaceholder: true,
          presentation: { preset: "pricingPlans", widgetKey: "pricing_plans" }
        }
      },
      {
        key: "pricing_plans",
        contentEn: { title: "New seed title", missingPriceLabel: "Contact us", saveLabel: "Save" },
        contentAr: { title: "عنوان البذرة", missingPriceLabel: "تواصل معنا", saveLabel: "وفر" },
        config: {
          defaultBillingPeriod: "yearly",
          showBillingToggle: true,
          presentation: { preset: "pricingPlans", widgetKey: "pricing_plans" }
        }
      }
    );

    expect(result.contentEn.title).toBe("Our custom title");
    expect(result.contentEn.missingPriceLabel).toBe("Contact us");
    expect(result.contentEn.saveLabel).toBe("Save");
    expect(result.config).toMatchObject({
      defaultBillingPeriod: "yearly",
      showBillingToggle: true
    });
    expect(result.config).not.toHaveProperty("localPlaceholder");
  });
});
