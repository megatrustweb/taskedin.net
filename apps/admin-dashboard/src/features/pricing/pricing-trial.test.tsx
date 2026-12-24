import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { PricingPlanEditor } from "../../components/admin/pricing-plan-editor";
import {
  blankPricingPlanForm,
  changePricingType,
  changeTrialVisibility,
  pricingPlanFormFromPlan,
  pricingPlanPayload,
  pricingPlanValidationKey,
  type PricingPlanForm
} from "../../components/admin/pricing-plan-form";
import { AdminI18nTestProvider } from "../../i18n/test-utils";
import { createAdminTranslator } from "../../i18n/translator";
import { AuthProvider } from "../../lib/auth-context";
import { PlanPreview } from "./pricing-plan-preview";

const trial = { ar: "جرّب مجانًا لمدة 14 يومًا", en: "Try free for 14 days" };
const action = { ar: "اشترك الآن", en: "Subscribe now" };
const customTrial = { ar: "ابدأ التجربة", en: "Start trial" };

describe("Pricing trial authoring", () => {
  it("keeps separate trial and subscription drafts and submits only the active action", () => {
    const quote = blankPricingPlanForm(0);
    quote.ctaLabel = customTrial;
    quote.ctaExternalLinkKey = "other_trial";
    const fixed = changePricingType(quote, "FIXED");
    expect(pricingPlanPayload(fixed)).toMatchObject({
      showTrialButton: true,
      ctaLabelEn: null,
      ctaExternalLinkKey: null
    });
    fixed.ctaLabel = action;
    fixed.ctaExternalLinkKey = "subscription";
    const starting = changePricingType(fixed, "STARTING_FROM");
    const restored = changePricingType(starting, "REQUEST_QUOTE");
    expect(pricingPlanPayload(restored)).toMatchObject({
      ctaLabelAr: customTrial.ar,
      ctaLabelEn: customTrial.en,
      ctaExternalLinkKey: "other_trial"
    });
    const disabled = changeTrialVisibility(changePricingType(restored, "FIXED"), false);
    const payload = pricingPlanPayload(disabled);
    expect(payload).toMatchObject({
      showTrialButton: false,
      ctaLabelAr: action.ar,
      ctaLabelEn: action.en,
      ctaExternalLinkKey: "subscription"
    });
    expect(payload).not.toHaveProperty("otherModeAction");
    expect(changeTrialVisibility(disabled, true).ctaExternalLinkKey).toBe("subscription");
  });

  it("keeps a priced trial and the contact destination independent of the quote action", () => {
    const fixed = changePricingType(blankPricingPlanForm(0), "FIXED");
    fixed.ctaLabel = action;
    fixed.ctaExternalLinkKey = "subscription";
    fixed.ctaContactPage = true;
    fixed.trialLabel = { ar: "  ", en: "  Start trial  " };
    const payload = pricingPlanPayload(changeTrialVisibility(fixed, false));
    expect(payload).toMatchObject({
      showTrialButton: false,
      ctaLabelAr: action.ar,
      ctaExternalLinkKey: null,
      featuresJson: { ctaContactPage: true, trialLabel: { ar: "", en: "Start trial" } }
    });
    const quote = changePricingType(fixed, "REQUEST_QUOTE");
    quote.ctaLabel = customTrial;
    expect(pricingPlanPayload(quote)).toMatchObject({
      ctaLabelEn: customTrial.en,
      ctaExternalLinkKey: "free_trial"
    });
    expect(pricingPlanPayload(quote).featuresJson).not.toHaveProperty("trialLabel");
    expect(pricingPlanPayload(quote).featuresJson).not.toHaveProperty("ctaContactPage");
    const restored = changePricingType(quote, "STARTING_FROM");
    expect(restored.trialLabel).toEqual(fixed.trialLabel);
    expect(restored.ctaContactPage).toBe(true);
    const external = pricingPlanPayload({ ...restored, ctaContactPage: false });
    expect(external.ctaExternalLinkKey).toBe("subscription");
    expect(external.featuresJson).not.toHaveProperty("ctaContactPage");
  });

  it("round-trips priced actions and hidden trial text alongside features and limits", () => {
    const featuresJson = {
      version: 1,
      features: [{ ar: "مزايا", en: "Benefits" }],
      limits: [{ ar: "الحد", en: "Limit" }],
      trialLabel: customTrial,
      trialExternalLinkKey: "custom_trial",
      ctaContactPage: true
    };
    const form = pricingPlanFormFromPlan({
      id: "sample",
      key: "sample",
      nameAr: "تجربة",
      nameEn: "Sample",
      createdAt: "2026-01-15T00:00:00Z",
      updatedAt: "2026-01-15T00:00:00Z",
      status: "DRAFT",
      ordering: 0,
      isMostPopular: false,
      pricingType: "FIXED",
      showTrialButton: false,
      featuresJson
    });
    expect(form).toMatchObject({
      showTrialButton: false,
      trialLabel: customTrial,
      ctaContactPage: true
    });
    expect(pricingPlanPayload(form).featuresJson).toEqual(featuresJson);
    const enabled = changeTrialVisibility(form, true);
    expect(pricingPlanPayload(enabled).featuresJson).toEqual(featuresJson);
  });

  it("omits empty trial overrides and applies managed text validation", () => {
    const priced = changePricingType(blankPricingPlanForm(0), "FIXED");
    priced.key = "sample";
    priced.name = { ar: "تجربة", en: "Sample" };
    priced.trialLabel = { ar: " ", en: "" };
    expect(pricingPlanPayload(priced).featuresJson).not.toHaveProperty("trialLabel");
    expect(pricingPlanValidationKey(priced)).toBeNull();
    priced.trialLabel.ar = "<b>";
    expect(pricingPlanValidationKey(priced)).toBe("pricing.validation.malformed");
    priced.trialLabel = { ar: "", en: "x".repeat(1001) };
    expect(pricingPlanValidationKey(priced)).toBe("pricing.validation.malformed");
  });
});

describe.each(["ar", "en"] as const)("Trial preview in %s", (locale) => {
  const { t } = createAdminTranslator(locale);
  const editor = (form: PricingPlanForm) =>
    renderToStaticMarkup(
      <AdminI18nTestProvider locale={locale}>
        <AuthProvider>
          <PricingPlanEditor
            form={form}
            setForm={vi.fn()}
            destinationData={null}
            destinationLoading={false}
            destinationError={null}
            editingId={null}
            modules={[]}
            requestTypes={[]}
          />
        </AuthProvider>
      </AdminI18nTestProvider>
    );
  const preview = (form: PricingPlanForm) =>
    renderToStaticMarkup(
      <AdminI18nTestProvider locale={locale}>
        <PlanPreview form={form} modules={[]} />
      </AdminI18nTestProvider>
    );

  it("shows only the controls for the chosen action and trial visibility", () => {
    const quote = blankPricingPlanForm(0);
    const html = editor(quote);
    expect(html).toContain(t("pricing.mode.showTrial"));
    expect(html).toContain(t("pricing.mode.trialLabel"));
    expect(html).toContain(t("pricing.plans.fields.trialDestination"));
    expect(html).not.toContain(t("pricing.plans.fields.ctaContactPage"));
    expect(editor(changeTrialVisibility(quote, false))).not.toContain(t("pricing.mode.trialLabel"));
    const priced = changePricingType(quote, "FIXED");
    const external = editor(priced);
    expect(external).toContain(t("pricing.plans.fields.ctaDestination"));
    expect(external).toContain(t("pricing.mode.showTrial"));
    expect(external).toContain(t("pricing.mode.trialLabel"));
    expect(external).toContain(t("pricing.plans.fields.trialDestination"));
    expect(external).toContain('step="1"');
    const contact = editor({ ...priced, ctaContactPage: true, showTrialButton: false });
    expect(contact).toContain(t("pricing.plans.fields.ctaContactPage"));
    expect(contact).toContain(t("pricing.plans.fields.ctaLabel"));
    expect(contact).not.toContain(t("pricing.plans.fields.ctaDestination"));
    expect(contact).not.toContain(t("pricing.mode.trialLabel"));
    expect(contact).not.toContain(t("pricing.plans.fields.trialDestination"));
  });

  it("shows the localized quote trial fallback or the authored label only when enabled", () => {
    const quote = blankPricingPlanForm(0);
    expect(preview(quote)).toContain(trial[locale]);
    expect(preview({ ...quote, ctaExternalLinkKey: "" })).not.toContain(trial[locale]);
    quote.ctaLabel = customTrial;
    expect(preview(quote)).toContain(customTrial[locale]);
    expect(preview(quote)).not.toContain(trial[locale]);
    expect(preview(changeTrialVisibility(quote, false))).not.toContain(customTrial[locale]);
  });

  it.each(["FIXED", "STARTING_FROM"] as const)(
    "avoids duplicate trial actions on %s plans",
    (type) => {
      const numeric = changePricingType(blankPricingPlanForm(0), type);
      expect(numeric.ctaExternalLinkKey).toBe("");
      expect(preview(numeric)).toContain(trial[locale]);
      numeric.ctaLabel = action;
      numeric.ctaExternalLinkKey = "subscription";
      expect(preview(numeric)).toContain(action[locale]);
      expect(preview(numeric)).toContain(trial[locale]);
      expect(preview(changeTrialVisibility(numeric, false))).not.toContain(trial[locale]);
      numeric.ctaExternalLinkKey = "free_trial";
      expect(preview(numeric)).toContain(action[locale]);
      expect(preview(numeric)).not.toContain(trial[locale]);
      numeric.trialLabel = customTrial;
      expect(preview(numeric)).not.toContain(customTrial[locale]);
      numeric.ctaContactPage = true;
      const contact = preview(numeric);
      expect(contact).toContain(action[locale]);
      expect(contact).toContain(customTrial[locale]);
      expect(contact).not.toContain(trial[locale]);
      expect(preview(changeTrialVisibility(numeric, false))).not.toContain(customTrial[locale]);
      numeric.trialLabel = { ...customTrial, [locale]: " " };
      const fallback = preview(numeric);
      expect(fallback).toContain(trial[locale]);
      expect(fallback).not.toContain(customTrial[locale === "ar" ? "en" : "ar"]);
    }
  );
});
