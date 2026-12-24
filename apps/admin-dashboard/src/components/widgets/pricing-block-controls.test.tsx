import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { WidgetEditorValue } from "../../features/page-builder/section-editors/registry";
import { AdminI18nTestProvider } from "../../i18n/test-utils";
import type { PricingPlan } from "../../lib/types";
import { ComparisonRowFields } from "./comparison-row-fields";
import { ComparisonColumns } from "./comparison-columns";
import { PricingPlanSelection, visiblePricingPlans } from "./pricing-block-controls";

const plans = ["Starter", "Business", "Draft", "Growth", "Enterprise", "Pro"].map(
  (name, index) => ({
    id: "plan" + index,
    key: name.toLowerCase(),
    nameEn: name,
    nameAr: ["البداية", "الأعمال", "مسودة", "النمو", "المؤسسات", "الاحترافية"][index],
    status: index === 2 ? "DRAFT" : "PUBLISHED",
    ordering: index
  })
) as PricingPlan[];

function value(selectedPlanIds?: string[]): WidgetEditorValue {
  return {
    status: "ACTIVE",
    config: selectedPlanIds ? { selectedPlanIds } : {},
    contentEn: {},
    contentAr: {}
  };
}

describe("Block plan selector", () => {
  it.each(["ar", "en"] as const)(
    "defaults to every published plan with localized controls in %s",
    (locale) => {
      for (const section of [value(), value([])]) {
        const markup = renderToStaticMarkup(
          <AdminI18nTestProvider locale={locale}>
            <PricingPlanSelection value={section} plans={plans} onChange={vi.fn()} />
          </AdminI18nTestProvider>
        );
        expect(markup.match(/type="checkbox"/g)).toHaveLength(5);
        expect(markup.match(/ checked=""/g)).toHaveLength(5);
        expect(markup).not.toContain("aria-pressed");
        expect(markup).toContain(locale === "ar" ? "الأعمال" : "Business");
        expect(markup).toContain(locale === "ar" ? "المؤسسات" : "Enterprise");
        expect(markup).toContain(locale === "ar" ? "الاحترافية" : "Pro");
        expect(markup).not.toMatch(/Draft|مسودة/);
      }
    }
  );
  it.each(["ar", "en"] as const)(
    "offers an action for each of the five comparison columns in %s",
    (locale) => {
      const selected = visiblePricingPlans(
        value(["starter", "business", "growth", "enterprise", "pro"]),
        plans
      );
      const markup = renderToStaticMarkup(
        <AdminI18nTestProvider locale={locale}>
          <ComparisonColumns columns={{}} plans={selected} links={[]} onChange={vi.fn()} />
        </AdminI18nTestProvider>
      );
      expect(markup.match(/type="checkbox"/g)).toHaveLength(5);
      expect(markup).toContain(locale === "ar" ? "الاحترافية" : "Pro");
      expect(markup).not.toMatch(/Draft|مسودة/);
    }
  );
  it("offers a searchable feature list and a gallery icon for a manual comparison row", () => {
    const html = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <ComparisonRowFields
          row={{ id: "row", labelAr: "", labelEn: "", iconKey: "clock", cells: {} }}
          plans={[]}
          features={[]}
          update={vi.fn()}
        />
      </AdminI18nTestProvider>
    );
    expect(html).toContain('aria-haspopup="listbox"');
    expect(html).toContain("Feature icon");
    expect(html).toContain("lucide-clock");
  });
  it("keeps independent ordering and never backfills an expired manual choice", () => {
    const offers = value(["business", "plan0", "enterprise", "plan3"]);
    const modular = value(["plan0"]);
    expect(visiblePricingPlans(offers, plans).map((p) => p.id)).toEqual([
      "plan1",
      "plan0",
      "plan4",
      "plan3"
    ]);
    expect(visiblePricingPlans(modular, plans).map((p) => p.id)).toEqual(["plan0"]);
    expect(visiblePricingPlans(value(["removed", "plan2"]), plans)).toEqual([]);
    expect(visiblePricingPlans(value(), plans)).toHaveLength(5);
  });
});
