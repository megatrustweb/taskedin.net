import type { PublicPricingPlan } from "@taskedin/shared-types-validation";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it, vi } from "vitest";

import type { JsonObject, SupportedLanguage } from "../../lib/types";
import { preloadHomePricingCards } from "../interaction/home-interaction-islands.client";
import { PublicPageRenderer } from "../public-page-renderer";
import { bootstrap, collections, page, plan, plans } from "./pricing-page-test-fixtures";
import { pricingModuleHref } from "./pricing-plan-view";

vi.mock("../interaction/pricing-billing-cards-island.client", async () => {
  const { PricingBillingCards } = await import("../interaction/pricing-billing-cards.client");
  return { PricingBillingCardsIsland: PricingBillingCards };
});

beforeAll(preloadHomePricingCards);

const presets = { pricing_teaser: "default", pricing_plans: "pricingPlans" } as const;
const fullCatalog = [...plans, plan("custom", 3), plan("partner", 4)];

it("keeps the Plan Offers highlight independent, including legacy shared overrides", () => {
  const shared = { quote: "headerPrimary" };
  const distinct = { ...shared, highlighted: "bannerPrimary" };
  expect(
    render("pricing_teaser", { buttonStyles: shared }).match(/block-button--headerPrimary/g)
  ).toHaveLength(3);
  const offers = render("pricing_teaser", { buttonStyles: distinct });
  expect(offers.match(/block-button--headerPrimary/g)).toHaveLength(2);
  expect(offers.match(/block-button--bannerPrimary/g)).toHaveLength(1);
  expect(render("pricing_plans", { buttonStyles: distinct })).not.toContain(
    "block-button--bannerPrimary"
  );
});

function render(
  key: keyof typeof presets,
  config: JsonObject,
  catalog: PublicPricingPlan[] = plans,
  language: SupportedLanguage = "en",
  labels?: JsonObject
) {
  const source = page();
  const section = source.widgets![1]!;
  source.widgets = [
    {
      ...section,
      ...(labels && { [language === "ar" ? "contentAr" : "contentEn"]: labels }),
      widgetDefinition: { ...section.widgetDefinition!, key },
      config: { presentation: { preset: presets[key], widgetKey: key }, ...config }
    }
  ];
  return renderToStaticMarkup(
    <PublicPageRenderer
      bootstrap={bootstrap}
      collections={{ ...collections, pricing: { ...collections.pricing, plans: catalog } }}
      language={language}
      page={source}
    />
  );
}

describe.each(["pricing_teaser", "pricing_plans"] as const)("%s authored plans", (key) => {
  it("shows every published plan in catalogue order by default, or only the authored selection", () => {
    const reordered = [...fullCatalog].reverse();
    const defaults: JsonObject[] = [{}, { selectedPlanIds: [] }];
    for (const config of defaults) {
      const html = render(key, config, reordered);
      expect(html).toMatch(/Plan 1[\s\S]*Plan 2[\s\S]*Plan 3[\s\S]*Plan 4[\s\S]*Plan 5/);
    }
    const selected = render(key, {
      selectedPlanIds: ["plan-enterprise", "removed", "plan-starter"]
    });
    expect(selected.match(/<article /g)).toHaveLength(2);
    expect(selected).toMatch(/Plan 3[\s\S]*Plan 1/);
    expect(selected).not.toContain("Plan 2");
    expect(render(key, { selectedPlanIds: ["removed"] })).not.toContain("<article ");
  });

  it("renders five unique plans in authored order and enforces the published cap", () => {
    const selectedPlanIds = [
      "removed",
      "partner",
      "plan-partner",
      "starter",
      "custom",
      "growth",
      "enterprise"
    ];
    const html = render(key, { selectedPlanIds }, fullCatalog);
    expect(html.match(/<article /g)).toHaveLength(5);
    expect(html).toMatch(/Plan 5[\s\S]*Plan 1[\s\S]*Plan 4[\s\S]*Plan 2[\s\S]*Plan 3/);
    const capped = render(key, {}, [...fullCatalog, plan("extra", 5)]);
    expect(capped.match(/<article /g)).toHaveLength(5);
    expect(capped).not.toContain("Plan 6");
  });

  it("respects a four-plan selection including the quote dialog and one CTA per trial plan", () => {
    const catalog: PublicPricingPlan[] = [
      plans[0]!,
      ...plans.slice(1).map((item) => ({
        ...item,
        ctaExternalLinkKey: "free_trial",
        showTrialButton: true
      })),
      { ...plan("custom", 3), pricingType: "REQUEST_QUOTE" }
    ];
    const selectedPlanIds = catalog.map((item) => item.id).reverse();
    const html = render(key, { selectedPlanIds }, catalog);
    expect(html).toMatch(/Plan 4[\s\S]*Plan 3[\s\S]*Plan 2[\s\S]*Plan 1/);
    expect(html.match(/aria-haspopup="dialog"/g)).toHaveLength(1);
    expect(html.match(/href="https:\/\/example.test\/trial"/g)).toHaveLength(2);
    expect(html).not.toContain("data-plan-trial");
  });

  it("uses separate localized contact and trial actions and falls back in the current language", () => {
    const source = plans[1]!;
    const offer: PublicPricingPlan = {
      ...source,
      ctaExternalLinkKey: null,
      ctaLabelAr: "أمر شراء",
      ctaLabelEn: "Purchase order",
      showTrialButton: true,
      details: {
        ...source.details,
        ctaContactPage: true,
        trialLabel: { ar: "ابدأ تجربتك", en: "" }
      }
    };
    const en = render(key, {}, [offer]);
    expect(en).toContain('href="/en/team/get-in-touch"');
    expect(en).toContain("Purchase order");
    expect(en).toContain("Try free for 14 days");
    expect(en).not.toContain("ابدأ تجربتك");
    const ar = render(key, {}, [offer], "ar");
    expect(ar).toContain("أمر شراء");
    expect(ar).toContain("ابدأ تجربتك");
    expect(ar).toContain('href="https://example.test/trial"');
    expect(ar.match(/data-plan-trial=/g)).toHaveLength(1);
    expect(render(key, {}, [{ ...offer, showTrialButton: false }])).not.toContain(
      "data-plan-trial"
    );
  });

  it("keeps the feature list, usage limits and modules independent and places the CTA last", () => {
    const source = plans[0]!;
    const catalog = [
      {
        ...source,
        details: { ...source.details, limits: [{ ar: "حد المشروع", en: "Project limit" }] }
      }
    ];
    const html = render(key, {}, catalog);
    expect(html).toMatch(
      /starter feature[\s\S]*Project limit[\s\S]*data-plan-modules[\s\S]*href="https:\/\/example.test\/subscribe"/
    );
    const limits = render(key, { showModules: false, showFeatures: false }, catalog);
    expect(limits).toContain("Project limit");
    expect(limits).toContain("<h4>Limits</h4>");
    expect(html).toContain("lucide-badge-check");
    expect(html).toMatch(/plan-feature-icon[^>]*><svg[^>]*checklist-mark/);
    expect(limits).not.toMatch(/starter feature|data-plan-modules/);
    const features = render(key, { showLimits: false }, catalog);
    expect(features).toContain("starter feature");
    expect(features).not.toContain("Project limit");
  });

  it.each(["ar", "en"] as const)(
    "keeps authored and explicitly hidden %s headings independent",
    (language) => {
      const source = plans[0]!;
      const catalog = [
        {
          ...source,
          details: { ...source.details, limits: [{ ar: "حد المشروع", en: "Project limit" }] }
        }
      ];
      const ar = language === "ar";
      const labels = {
        featuresLabel: "",
        limitsLabel: ar ? "سعة الباقة" : "Capacity",
        modulesLabel: " "
      };
      const html = render(key, {}, catalog, language, labels);
      expect(html.match(/<h4[^>]*>/g)).toHaveLength(1);
      expect(html).toContain(`<h4>${labels.limitsLabel}</h4>`);
      const hidden = render(key, {}, catalog, language, { ...labels, limitsLabel: "" });
      expect(hidden).not.toContain("<h4");
      expect(hidden).toContain(ar ? "ميزة starter" : "starter feature");
      expect(hidden).toContain(ar ? "حد المشروع" : "Project limit");
      expect(hidden).toContain(
        ar ? 'aria-label="الوحدات المشمولة"' : 'aria-label="Included modules"'
      );
      expect(hidden).toContain("data-plan-modules");
      expect(render(key, {}, catalog, language, {}).match(/<h4[^>]*>/g)).toHaveLength(3);
    }
  );

  it("renders a dedicated secondary destination and feature artwork with a fallback", () => {
    const source = plans[1]!;
    const details = {
      ...source.details,
      trialExternalLinkKey: "subscription",
      ctaContactPage: true as const,
      features: [
        { ar: "مهام", en: "Tasks", iconMediaId: "tasks-icon" },
        { ar: "وقت", en: "Time", iconMediaId: "missing", iconKey: "clock" as const }
      ]
    };
    const html = render(key, { showModules: false }, [
      { ...source, ctaExternalLinkKey: null, showTrialButton: true, details }
    ]);
    expect(html).toContain('href="https://example.test/subscribe"');
    expect(html).not.toContain('href="https://example.test/trial"');
    expect(html).toContain('data-media-id="tasks-icon"');
    expect(html).toMatch(/data-media-id="tasks-icon"><img[^>]*sizes="20px"/);
    expect(html).toContain("lucide-clock");
  });

  it("uses gallery icons for linked modules without uploaded media and localizes nested routes", () => {
    const source = plans[0]!;
    const module = source.modules[0]!;
    const catalog: PublicPricingPlan[] = [
      {
        ...source,
        modules: [
          { ...module, iconMediaId: null, iconKey: "clock", linkPageId: "contact" },
          { ...module, id: "external", linkUrl: "https://example.test/tasks" }
        ]
      }
    ];
    const html = render(key, {}, catalog);
    expect(html).toMatch(
      /<a href="\/en\/team\/get-in-touch" aria-label="Tasks" aria-describedby="[^"]+">[\s\S]*?lucide-clock/
    );
    expect(html).toMatch(
      /<a href="https:\/\/example.test\/tasks"[^>]*>[\s\S]*?data-media-id="tasks-icon"><img[^>]*sizes="36px"/
    );
    expect(render(key, {}, catalog, "ar")).toContain('href="/فريق/تواصل" aria-label="المهام"');
  });
});

it("keeps each decorative Modular Plans mark with its plan across selections and languages", () => {
  const marks = (html: string) =>
    html.match(/<svg class="pricing-plan-card__art"[^>]*aria-hidden="true"[^>]*>[\s\S]*?<\/svg>/g);
  const all = marks(render("pricing_plans", {}, fullCatalog));
  expect(all).toHaveLength(5);
  expect(new Set(all).size).toBe(5);
  expect(marks(render("pricing_plans", {}, [...fullCatalog].reverse()))).toEqual(all);
  const selection = { selectedPlanIds: ["plan-partner", "plan-custom", "plan-starter"] };
  expect(marks(render("pricing_plans", selection, fullCatalog, "ar"))).toEqual([
    all![4],
    all![3],
    all![0]
  ]);
  expect(marks(render("pricing_teaser", selection, fullCatalog))).toBeNull();
});

it("omits unsafe destinations and never replaces a missing internal page with a stale external URL", () => {
  const context = { bootstrap, language: "en" } as const;
  for (const linkUrl of ["javascript:alert(1)", "//example.test", "https://user@example.test"]) {
    expect(pricingModuleHref({ linkUrl }, context)).toBeNull();
  }
  expect(
    pricingModuleHref({ linkPageId: "removed", linkUrl: "https://example.test" }, context)
  ).toBeNull();
});
