import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { createAdminTranslator } from "../../i18n/translator";
import {
  blankPricingPlanForm,
  pricingPlanPayload,
  pricingPlanValidationKey
} from "./pricing-plans-manager";

describe("PricingPlansManager CTA", () => {
  it("saves only the selected managed External Link key", () => {
    const form = blankPricingPlanForm(0);
    form.key = "starter";
    form.name = { ar: "المبتدئة", en: "Starter" };
    form.pricingType = "FIXED";
    form.ctaExternalLinkKey = "subscription";

    expect(pricingPlanPayload(form)).toMatchObject({
      ctaExternalLinkKey: "subscription"
    });
    form.ctaExternalLinkKey = "";
    expect(pricingPlanPayload(form).ctaExternalLinkKey).toBeNull();
  });

  it("uses the managed destination picker restricted to External Links", () => {
    const source = readFileSync(new URL("./pricing-plan-editor.tsx", import.meta.url), "utf8");
    expect(source).toContain("<CmsDestinationPicker");
    expect(source).toMatch(/allowedKinds=\{\["external"\]\}/);
    expect(source).not.toContain('label="External link key"');
  });

  it("validates stable identity and numeric pricing without changing payload contracts", () => {
    const form = blankPricingPlanForm(0);
    expect(pricingPlanValidationKey(form)).toBe("pricing.validation.identity");

    form.key = "starter";
    form.name = { ar: "البداية", en: "Starter" };
    form.pricingType = "FIXED";
    form.monthlyPrice = "19.50";
    form.currency = "egp";
    expect(pricingPlanValidationKey(form)).toBeNull();
    expect(pricingPlanPayload(form)).toMatchObject({
      key: "starter",
      monthlyPrice: "19.50",
      currency: "EGP"
    });

    form.monthlyPrice = "-1";
    expect(pricingPlanValidationKey(form)).toBe("pricing.validation.numeric");
    form.monthlyPrice = "not-a-price";
    expect(pricingPlanValidationKey(form)).toBe("pricing.validation.numeric");
  });

  it("provides professional Arabic plan, billing, discount, module, and feedback copy", () => {
    const arabic = createAdminTranslator("ar");

    expect(arabic.t("pricing.plans.title" as never)).toBe("باقات الأسعار");
    expect(arabic.t("pricing.plans.fields.monthlyPrice" as never)).toBe("السعر الشهري");
    expect(arabic.t("pricing.plans.fields.yearlyBeforeDiscount" as never)).toBe(
      "السعر السنوي قبل الخصم"
    );
    expect(arabic.t("pricing.plans.fields.modules" as never)).toBe("الوحدات المشمولة");
    expect(arabic.t("pricing.plans.feedback.updated" as never)).toBe("تم تحديث باقة الأسعار.");
  });

  it("keeps stable keys, currency, and editable numeric values LTR", () => {
    const source = readFileSync(new URL("./pricing-plan-editor.tsx", import.meta.url), "utf8");
    expect(source).toContain('dir="ltr"');
    expect(source).not.toContain('option value="ARCHIVED">Archived</option>');
  });
});
