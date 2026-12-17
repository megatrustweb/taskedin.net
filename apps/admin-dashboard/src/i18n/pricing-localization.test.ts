import { describe, expect, it } from "vitest";

import { createAdminTranslator } from "./translator";
import { pricingModuleConfig } from "../lib/collection-configs";

describe("Admin Pricing localization", () => {
  const english = createAdminTranslator("en");
  const arabic = createAdminTranslator("ar");

  it("covers loading, empty, failure, success, archive, and reset states", () => {
    expect(arabic.t("pricing.plans.loading" as never)).toBe("جارٍ تحميل باقات الأسعار…");
    expect(arabic.t("pricing.plans.empty.title" as never)).toBe("لا توجد باقات أسعار");
    expect(arabic.t("pricing.errors.loadPlans" as never)).toContain("تعذر تحميل");
    expect(arabic.t("pricing.plans.feedback.created" as never)).toBe("تم إنشاء باقة الأسعار.");
    expect(arabic.t("pricing.status.archived" as never)).toBe("مؤرشفة");
    expect(arabic.t("pricing.actions.reset" as never)).toBe("إعادة ضبط النموذج");
  });

  it("gives the Pricing Modules collection stable bilingual message keys", () => {
    expect(pricingModuleConfig.endpoint).toBe("pricing-modules");
    expect(pricingModuleConfig.titleKey).toBe("pricing.modules.title");
    expect(pricingModuleConfig.formFields.every((field) => field.labelKey)).toBe(true);
    expect(arabic.t(pricingModuleConfig.titleKey!)).toBe("وحدات الأسعار");
    expect(english.t(pricingModuleConfig.descriptionKey!)).toContain("pricing plan cards");
  });
});
