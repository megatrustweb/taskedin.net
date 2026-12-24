import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  blankPricingPlanForm,
  changeTrialVisibility,
  pricingPlanFormFromPlan,
  pricingPlanPayload,
  pricingPlanValidationKey
} from "../../components/admin/pricing-plan-form";
import { AdminI18nTestProvider } from "../../i18n/test-utils";
import { createAdminTranslator } from "../../i18n/translator";
import { AdminApiClient } from "../../lib/api-client";
import { pricingReadinessIssues } from "../../lib/pricing-helpers";
import type { PricingPlan, PricingModule } from "../../lib/types";
import { pricingColumns } from "./pricing-columns";
import { PricingModeFields } from "./pricing-mode-fields";
import { pricingFeatureChoice } from "./pricing-plan-list-editor";
import { PlanPreview } from "./pricing-plan-preview";
import { PricingTable } from "./pricing-table";
import { emptyFilters, pricingRows, visiblePricingRows } from "./pricing-table-state";
import type { PricingData } from "./use-pricing-data";

const version = { createdAt: "2025-01-20T12:10:00.000Z", updatedAt: "2025-02-03T10:11:12.000Z" };
const moduleItem: PricingModule = {
  ...version,
  id: "m1",
  nameAr: "التقارير",
  nameEn: "Reports",
  ordering: 1,
  iconMediaId: "media1"
};
const plan: PricingPlan = {
  ...version,
  id: "p1",
  key: "sample",
  nameAr: "باقة",
  nameEn: "Sample",
  pricingType: "REQUEST_QUOTE",
  status: "PUBLISHED",
  ordering: 1,
  monthlyPrice: "812",
  yearlyPrice: "9000",
  monthlyPriceBeforeDiscount: "910",
  yearlyPriceBeforeDiscount: "9950",
  currency: "EGP",
  showTrialButton: false,
  modules: [{ pricingModule: moduleItem }],
  isMostPopular: true,
  featuresJson: { version: 1, features: [{ ar: "مزايا", en: "Benefits" }], limits: [] }
};
const data: PricingData = {
  plans: [
    plan,
    {
      ...plan,
      id: "p2",
      key: "other",
      nameAr: "إضافية",
      nameEn: "Other",
      pricingType: "FIXED",
      ordering: 2,
      modules: [],
      isMostPopular: false,
      status: "DRAFT"
    }
  ],
  modules: [
    moduleItem,
    { ...moduleItem, id: "m2", nameAr: "المهام", nameEn: "Tasks", ordering: 2 }
  ],
  requestTypes: [],
  media: []
};

describe("Pricing authoring", () => {
  it("defaults to quotes, sends no amounts or hidden actions, and preserves authored content", () => {
    const defaults = pricingPlanPayload(blankPricingPlanForm(0));
    expect(defaults).toMatchObject({
      pricingType: "REQUEST_QUOTE",
      quoteRequestTypeId: null,
      showTrialButton: true,
      ctaExternalLinkKey: "free_trial"
    });
    const form = pricingPlanFormFromPlan(plan);
    form.quoteButton = { ar: "راسلنا", en: "Get in touch" };
    form.quoteRequestTypeId = "active";
    const payload = pricingPlanPayload(form);
    expect(payload).toMatchObject({
      featuresJson: plan.featuresJson,
      showTrialButton: false,
      moduleIds: ["m1"],
      quoteButtonAr: "راسلنا",
      quoteButtonEn: "Get in touch",
      quoteRequestTypeId: "active"
    });
    for (const key of [
      "monthlyPrice",
      "yearlyPrice",
      "monthlyPriceBeforeDiscount",
      "yearlyPriceBeforeDiscount",
      "currency",
      "ctaExternalLinkKey"
    ])
      expect(payload).not.toHaveProperty(key);
    form.pricingType = "STARTING_FROM";
    expect(pricingPlanPayload(form)).toMatchObject({
      monthlyPrice: "812",
      yearlyPrice: "9000",
      currency: "EGP"
    });
    expect(pricingPlanPayload(form)).not.toHaveProperty("quoteRequestTypeId");
  });

  it("requires managed trial destinations and validates content in both languages", () => {
    const form = changeTrialVisibility(pricingPlanFormFromPlan(plan), true);
    expect(form.ctaExternalLinkKey).toBe("free_trial");
    form.ctaExternalLinkKey = "";
    expect(pricingPlanValidationKey(form)).toBe("pricing.validation.trial");
    expect(pricingPlanValidationKey({ ...form, status: "DRAFT" })).toBe("pricing.validation.trial");
    form.ctaExternalLinkKey = "free_trial";
    expect(pricingPlanValidationKey(form)).toBeNull();
    form.quoteDescription.ar = "<p>";
    expect(pricingPlanValidationKey(form)).toBe("pricing.validation.malformed");
    form.quoteDescription.ar = "";
    form.features[0]!.en = "x".repeat(1001);
    expect(pricingPlanValidationKey(form)).toBe("pricing.validation.details");
  });

  it.each(["FIXED", "STARTING_FROM"] as const)(
    "validates published %s prices without assuming a mandatory discount",
    (pricingType) => {
      const form = pricingPlanFormFromPlan({ ...plan, pricingType });
      form.monthlyPrice = "0";
      form.monthlyPriceBeforeDiscount = "";
      form.yearlyPriceBeforeDiscount = "";
      expect(pricingPlanValidationKey(form)).toBeNull();
      expect(pricingPlanPayload(form)).toMatchObject({
        monthlyPrice: "0",
        monthlyPriceBeforeDiscount: null,
        yearlyPriceBeforeDiscount: null
      });
      form.yearlyPriceBeforeDiscount = "10";
      expect(pricingPlanValidationKey(form)).toBe("pricing.validation.discount");
      form.yearlyPrice = "";
      expect(pricingPlanValidationKey(form)).toBe("pricing.validation.prices");
    }
  );

  it("excludes historical amounts from readiness checks on a full quote catalog", () => {
    const plans = [0, 1, 2, 3, 4].map((index) => ({
      ...plan,
      id: String(index),
      key: "key-" + index,
      isMostPopular: index === 0,
      monthlyPrice: null,
      yearlyPrice: null,
      currency: null
    }));
    expect(pricingReadinessIssues(plans)).toEqual([]);
  });

  it("copies bilingual features, allows independent manual edits and stores text only", () => {
    const item = pricingFeatureChoice({
      id: "f1",
      iconKey: "clock",
      iconMediaId: "feature-icon",
      nameAr: " تقارير ",
      nameEn: " ",
      page: { titleAr: "العنوان", titleEn: "Reports" }
    });
    expect(item).toEqual({
      id: "f1",
      ar: "تقارير",
      en: "Reports",
      iconKey: "clock",
      iconMediaId: "feature-icon"
    });
    const form = blankPricingPlanForm(0);
    form.features = [
      { ...item, en: "Custom reports" },
      { id: "manual", ar: "يدوي", en: "Manual" }
    ];
    expect(pricingPlanPayload(form).featuresJson.features).toEqual([
      { ar: "تقارير", en: "Custom reports", iconKey: "clock", iconMediaId: "feature-icon" },
      { ar: "يدوي", en: "Manual" }
    ]);
  });

  it("combines Arabic search and type/status filters, then orders links by current usage", () => {
    const plans = pricingRows("plans", data);
    const sort = { columnId: "usage", direction: "descending" } as const;
    expect(
      visiblePricingRows(
        plans,
        { ...emptyFilters, query: "باقة", pricingType: "REQUEST_QUOTE", status: "PUBLISHED" },
        sort,
        "en"
      ).map((row) => row.id)
    ).toEqual(["p1"]);
    const modules = pricingRows("modules", data).reverse();
    expect(visiblePricingRows(modules, emptyFilters, sort, "ar")[0]?.usage).toEqual([plan]);
    expect(
      visiblePricingRows(modules, { ...emptyFilters, usage: "unused" }, sort, "en").map(
        (row) => row.id
      )
    ).toEqual(["m2"]);
  });

  it("sends the expected resource version on deletion", async () => {
    const api = new AdminApiClient();
    const remove = vi.spyOn(api, "delete").mockResolvedValue({ deleted: true, id: "m1" });
    await api.deletePricingItem("pricing-plans", "p1", version.updatedAt);
    expect(remove).toHaveBeenCalledWith(
      "/content/pricing-plans/p1?updatedAt=2025-02-03T10%3A11%3A12.000Z"
    );
    await api.deletePricingItem("pricing-modules", "m1", version.updatedAt, "usage-v3");
    expect(remove).toHaveBeenCalledWith(
      "/content/pricing-modules/m1?updatedAt=2025-02-03T10%3A11%3A12.000Z&usageVersion=usage-v3"
    );
  });
});

describe.each(["ar", "en"] as const)("Pricing UI in %s", (locale) => {
  const i18n = createAdminTranslator(locale);
  it("shows custom quote fields, the dedicated request type, and a price-free preview", () => {
    const form = pricingPlanFormFromPlan(plan);
    const html = renderToStaticMarkup(
      <AdminI18nTestProvider locale={locale}>
        <PricingModeFields
          form={form}
          setForm={vi.fn()}
          requestTypes={[{ id: "r1", labelAr: "مبيعات", labelEn: "Sales" }]}
        />
        <PlanPreview form={form} modules={data.modules} />
      </AdminI18nTestProvider>
    );
    expect(html).toContain(i18n.t("pricing.preview.quoteTitle"));
    expect(html).not.toContain(i18n.t("pricing.mode.showTrial"));
    expect(html).toContain(i18n.t("pricing.mode.defaultRequest"));
    expect(html).toContain(locale === "ar" ? "مبيعات" : "Sales");
    expect(html).toContain(locale === "ar" ? "التقارير" : "Reports");
    expect(html).not.toContain(i18n.t("pricing.plans.fields.monthlyPrice"));
    expect(html).not.toMatch(/\b812\b|\b9000\b|\bEGP\b/);
  });
  it("shows monetary controls only for a priced mode", () => {
    const form = pricingPlanFormFromPlan({ ...plan, pricingType: "STARTING_FROM" });
    const html = renderToStaticMarkup(
      <AdminI18nTestProvider locale={locale}>
        <PricingModeFields form={form} setForm={vi.fn()} requestTypes={[]} />
        <PlanPreview form={form} modules={data.modules} />
      </AdminI18nTestProvider>
    );
    expect(html).toContain(i18n.t("pricing.plans.fields.monthlyPrice"));
    expect(html).not.toContain(i18n.t("pricing.mode.showTrial"));
    expect(html).toContain(i18n.t("pricing.mode.STARTING_FROM"));
    expect(html).toContain("EGP");
    expect(html).not.toContain(i18n.t("pricing.mode.defaultRequest"));
  });
  it("uses a gallery icon when media is missing, with no write actions for readers", () => {
    const byRole = pricingColumns("modules", data, i18n);
    expect(byRole.some((col) => col.id === "actions")).toBe(false);
    const html = renderToStaticMarkup(
      <AdminI18nTestProvider locale={locale}>
        <PricingTable
          kind="modules"
          columns={byRole}
          items={pricingRows("modules", {
            ...data,
            modules: [{ ...moduleItem, iconKey: "clock" }]
          })}
          isLoading={false}
        />
      </AdminI18nTestProvider>
    );
    expect(html).toContain('data-module-icon="clock"');
    expect(html).not.toContain("/pricing/modules/m1");
  });
  it("renders bilingual table labels and separate edit links, with a permanent delete action for writers", () => {
    const html = renderToStaticMarkup(
      <AdminI18nTestProvider locale={locale}>
        <PricingTable
          kind="plans"
          columns={pricingColumns("plans", data, i18n, vi.fn())}
          items={pricingRows("plans", data)}
          isLoading={false}
        />
      </AdminI18nTestProvider>
    );
    expect(html).toContain("/pricing/plans/p1");
    expect(html).toContain("Sample");
    expect(html).toContain("باقة");
    expect(html).toContain(
      i18n.t("content.taxonomy.deleteNamed", { name: locale === "ar" ? plan.nameAr : plan.nameEn })
    );
  });
});
