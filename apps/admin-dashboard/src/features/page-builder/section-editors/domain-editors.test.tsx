import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AdminI18nTestProvider } from "../../../i18n/test-utils";
import { AuthProvider } from "../../../lib/auth-context";
import { ContactLinksView, availableSocialLinks } from "./families/collection-options";
import { getWidgetEditorFields, getWidgetEditorTabs, WidgetEditorRegistry } from "./registry";
import type { SectionEditorSubject, WidgetEditorTab } from "./types";

function subject(rendererKey: string, preset: string): SectionEditorSubject {
  return {
    id: preset,
    ownerId: "test-page",
    blockDefinitionId: "test-block",
    blockKey: `test.${rendererKey}.${preset}`,
    blockNameAr: "قسم تجريبي",
    blockNameEn: "Example section",
    category: "test",
    rendererDefinitionId: "renderer",
    rendererKey,
    contentAr: { title: "العنوان العربي", steps: [{ id: "choose", title: "اختر باقتك" }] },
    contentEn: { title: "English heading", steps: [{ id: "choose", title: "Choose your plan" }] },
    config: { presentation: { preset, widgetKey: rendererKey }, localPlaceholder: true },
    status: "ACTIVE",
    version: 1,
    ordering: 0
  };
}

function render(
  rendererKey: string,
  preset: string,
  locale: "ar" | "en",
  activeTab: WidgetEditorTab = "content"
) {
  const widget = subject(rendererKey, preset);
  return renderToStaticMarkup(
    <AdminI18nTestProvider locale={locale}>
      <AuthProvider>
        <WidgetEditorRegistry
          widget={widget}
          value={widget}
          onChange={vi.fn()}
          activeTab={activeTab}
        />
      </AuthProvider>
    </AdminI18nTestProvider>
  );
}

describe("domain-specific block controls", () => {
  it.each(["aboutHero", "contactHero"])("shares the bilingual icon collection on %s", (preset) => {
    expect(render("inner_hero", preset, "en")).toContain("Floating icons (up to 5)");
    expect(render("inner_hero", preset, "ar")).toContain("الرموز المتحركة (حتى ٥)");
  });
  it.each([
    ["cards_grid", "showcaseSlider"],
    ["cards_grid", "testimonialCarousel"],
    ["cards_grid", "solutionTabs"],
    ["cards_grid", "aboutCapabilities"],
    ["feature_listing", "useCasesSlider"],
    ["blog_listing", "blogsFeatured"]
  ])("shares independent hover and hold controls in %s/%s", (renderer, preset) => {
    expect(getWidgetEditorTabs(subject(renderer, preset))).toContain("advanced");
    for (const locale of ["ar", "en"] as const) {
      const html = render(renderer, preset, locale, "advanced");
      const check = (key: string) =>
        html.match(new RegExp('<input[^>]*id="widget-' + key + '"[^>]*>', "g"));
      for (const flag of ["autoplay", "loop", "pauseOnHover", "pauseOnHold"]) {
        expect(check(flag)).toHaveLength(1);
        expect(check(flag)?.[0]).toContain('type="checkbox"');
        expect(check(flag)?.[0]?.includes('checked=""')).toBe(flag !== "pauseOnHover");
      }
      expect(check("autoplayIntervalMs")?.[0]).toContain('step="1"');
    }
  });

  it.each(["ar", "en"] as const)(
    "shows localized pricing steps and billing options in %s",
    (locale) => {
      const steps = render("how_it_works", "pricingExplainer", locale);
      expect(steps).toContain(locale === "ar" ? "اختر باقتك" : "Choose your plan");
      expect(steps).not.toContain("json-editor");
      expect(steps).toContain(locale === "ar" ? "اختيار أيقونة" : "Choose icon");
      expect(getWidgetEditorFields("cta_banner", "pricingCta").map((field) => field.key)).toContain(
        "supportNote"
      );
      const plans = render("pricing_plans", "pricingPlans", locale, "advanced");
      expect(plans).toContain('value="monthly"');
      expect(plans).toContain('value="yearly"');
      expect(plans).toContain('id="widget-showBillingToggle"');
    }
  );

  it.each(["ar", "en"] as const)(
    "preserves missing social keys while displaying editable ordered links in %s",
    (locale) => {
      const markup = renderToStaticMarkup(
        <AdminI18nTestProvider locale={locale}>
          <ContactLinksView
            value={{
              ...subject("contact_info", "contactDetails"),
              config: {
                supportExternalLinkKey: "missing-support",
                socialExternalLinkKeys: ["first", "missing-social"]
              }
            }}
            onChange={vi.fn()}
            links={[
              {
                id: "1",
                key: "first",
                type: "SOCIAL",
                labelAr: "الأول",
                labelEn: "First",
                status: "ACTIVE"
              },
              {
                id: "2",
                key: "second",
                type: "SOCIAL",
                labelAr: "الثاني",
                labelEn: "Second",
                status: "ACTIVE"
              }
            ]}
          />
        </AdminI18nTestProvider>
      );
      expect(markup).toContain("missing-support");
      expect(markup).toContain("missing-social");
      expect(markup).toContain(locale === "ar" ? "الأول" : "First");
      expect(markup).toContain("widget-socialExternalLinkKeys");
      expect(
        availableSocialLinks([{ key: "first" }, { key: "second" }], ["first", "missing-social"])
      ).toEqual([{ key: "second" }]);
      expect(markup).not.toContain("json-editor");
    }
  );

  it("does not mix FAQ category controls with search and directory settings", () => {
    const prices = getWidgetEditorFields("faq_accordion", "pricingFaq");
    expect(prices.map((field) => field.key)).toEqual([
      "eyebrow",
      "title",
      "description",
      "categoryKey",
      "initialExpandedIndex"
    ]);
    expect(prices.find((field) => field.key === "categoryKey")?.kind).toBe("faqCategory");
    expect(prices.find((field) => field.key === "initialExpandedIndex")?.kind).toBe("number");
    const directory = getWidgetEditorFields("faq_accordion", "faqsDirectory");
    expect(directory.some((field) => field.key === "categoryKey")).toBe(false);
    expect(directory.find((field) => field.key === "initialExpandedCount")?.kind).toBe("number");
    expect(getWidgetEditorTabs(subject("faq_accordion", "pricingFaq"))).toContain("advanced");
  });

  it.each([
    ["inner_hero", "pricingHero"],
    ["how_it_works", "pricingExplainer"],
    ["comparison_table", "pricingComparison"],
    ["inner_hero", "contactHero"],
    ["service_request_form", "contactServiceRequest"],
    ["cards_grid", "faqsNextSteps"],
    ["inner_hero", "onboardingHero"],
    ["cards_grid", "onboardingLearningPath"],
    ["inner_hero", "policyHero"],
    ["policy_rich_text", "policyDocument"],
    ["cards_grid", "policyRelated"],
    ["cta_banner", "policyCta"],
    ["cta_banner", "aboutCta"],
    ["blog_listing", "default"],
    ["faq_accordion", "default"]
  ])("hides empty advanced tabs in %s/%s", (renderer, preset) => {
    expect(getWidgetEditorTabs(subject(renderer, preset))).toEqual(["content", "style"]);
  });

  it("keeps recovery links inside the status-message content tab", () => {
    expect(getWidgetEditorTabs(subject("status_message", "default"))).toEqual(["content", "style"]);
  });
});
