import { blockMetadata } from "@taskedin/shared-types-validation";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { aboutWidgetEditorConfigs } from "../../../../components/widgets/about-widget-editor-config";
import { reorderedGroups } from "../../../../components/widgets/hero-details-editor";
import {
  readAboutCollection,
  writeAboutCollection
} from "../../../../components/widgets/about-widget-editor-state";
import { AdminI18nTestProvider } from "../../../../i18n/test-utils";
import { AuthProvider } from "../../../../lib/auth-context";
import type { SectionEditorSubject, SectionEditorValue } from "../../composition-editor/types";
import { getWidgetEditorTabs, WidgetEditorRegistry } from "../registry";
import { homeCollections } from "./home-collections";
import { nestedTextBinding } from "./home-nested-text";

const keys = Object.keys(blockMetadata).filter((key) => /^(home|about)\./u.test(key));
const copy = {
  ar: {
    title: "عنوان القسم",
    billing: { monthlyLabel: "اشتراك شهري" },
    visual: { alt: "صورة المنتج" }
  },
  en: {
    title: "Sample heading",
    billing: { monthlyLabel: "Monthly billing" },
    visual: { alt: "Dashboard image" }
  }
};

function subject(key: string): SectionEditorSubject {
  const [category, rendererKey, preset] = key.split(".");
  const metadata = blockMetadata[key]!;
  return {
    id: "subject",
    ownerId: "block",
    ownerKind: "block",
    blockDefinitionId: "block",
    blockKey: key,
    blockNameAr: metadata.nameAr,
    blockNameEn: metadata.nameEn,
    category: category!,
    rendererDefinitionId: "renderer",
    rendererKey: rendererKey!,
    contentAr: copy.ar,
    contentEn: copy.en,
    config: { presentation: { preset: preset!, widgetKey: rendererKey! } },
    ordering: 0,
    status: "ACTIVE",
    version: 1
  };
}

describe("Home and About block defaults", () => {
  it("keeps a hidden hero group in place while moving visible groups", () => {
    expect(
      reorderedGroups(["benefits", "trustpilot", "evidence"], ["evidence", "benefits"])
    ).toEqual(["evidence", "trustpilot", "benefits"]);
  });
  it.each(["ar", "en"] as const)(
    "exposes bilingual Hero and banner benefits, icons and profile controls in %s",
    (locale) => {
      const render = (key: string) => {
        const widget = subject(key);
        const shared = { id: "tasks", iconKey: "calendar", iconColor: "#71509c" };
        return renderToStaticMarkup(
          <AdminI18nTestProvider locale={locale}>
            <AuthProvider>
              <WidgetEditorRegistry
                activeTab="content"
                widget={widget}
                value={{
                  ...widget,
                  config: { ...widget.config, showTrustpilot: true, showEvidence: true },
                  contentAr: { ...widget.contentAr, benefits: [{ ...shared, label: "المهام" }] },
                  contentEn: { ...widget.contentEn, benefits: [{ ...shared, label: "Tasks" }] }
                }}
                onChange={vi.fn()}
              />
            </AuthProvider>
          </AdminI18nTestProvider>
        );
      };
      const hero = render("home.hero.homeHeroV2");
      expect(hero).toContain('name="trustpilotUrl"');
      expect(hero).toContain('name="showBenefits"');
      expect(hero).not.toContain('name="trustpilotDemo"');
      expect(hero).not.toContain('name="trustpilotFirst"');
      expect(hero).toContain(locale === "ar" ? "ترتيب العرض" : "Display order");
      expect(hero).toContain(`id="widget-heroNote-${locale}"`);
      expect(hero.indexOf("widget-description")).toBeGreaterThan(-1);
      expect(hero.indexOf("widget-description")).toBeLessThan(hero.indexOf("widget-heroNote"));
      expect(hero.indexOf("widget-heroNote")).toBeLessThan(hero.indexOf("widget-primaryCta"));
      expect(hero.match(/lucide-grip-vertical/g)?.length).toBeGreaterThanOrEqual(3);
      for (const html of [hero, render("home.cta_banner.default")]) {
        expect(html).toContain(
          locale === "ar" ? "المزايا أسفل الأزرار" : "Benefits below the buttons"
        );
        expect(html).toContain("lucide-calendar");
        expect(html).toContain('data-color-picker=""');
        expect(html).toContain('popover="auto"');
        expect(html).toContain("96 × 96");
      }
    }
  );
  it.each(["ar", "en"] as const)(
    "keeps split controls and localized card editors aligned in %s",
    (locale) => {
      function render(key: string, activeTab: "style" | "content") {
        const widget = subject(key);
        const item = { id: "first", title: "One" };
        const collection = {
          [key.includes("integrationsOrbit") ? "integrations" : "benefits"]: [item]
        };
        return renderToStaticMarkup(
          <AdminI18nTestProvider locale={locale}>
            <AuthProvider>
              <WidgetEditorRegistry
                activeTab={activeTab}
                widget={widget}
                value={{
                  ...widget,
                  contentAr: { ...widget.contentAr, ...collection },
                  contentEn: { ...widget.contentEn, ...collection }
                }}
                onChange={vi.fn()}
              />
            </AuthProvider>
          </AdminI18nTestProvider>
        );
      }
      for (const key of [
        "home.benefits.mediaSplit",
        "home.benefits.editorialFeature",
        "home.logo_grid.integrationsOrbit"
      ]) {
        const style = render(key, "style");
        expect(style).toContain(locale === "ar" ? "تبديل الجانبين" : "Swap the two sides");
        expect(style).toContain(
          locale === "ar" ? "إظهار الخط أسفل العنوان" : "Show heading underline"
        );
        const content = render(key, "content");
        expect(content).toContain('rows="5"');
        if (key.endsWith("editorialFeature")) {
          expect(content).not.toContain("showcase-cards-editor");
          expect(content).not.toContain("json-editor");
          continue;
        }
        expect(content).toContain("lucide-grip-vertical");
        expect(content).toContain(locale === "ar" ? "اختيار أيقونة" : "Choose icon");
        if (key.endsWith("mediaSplit")) {
          expect(content).toContain(locale === "ar" ? "رابط عنوان الميزة" : "Benefit title link");
          expect(content).not.toContain("benefit-first-label");
        }
        if (key.endsWith("integrationsOrbit")) {
          expect(content).toContain("widget-hubMediaId");
          expect(content).toContain("Tasked&lt;highlight&gt;in&lt;/highlight&gt;");
        }
      }
    }
  );

  it("includes all 27 block identities", () => {
    expect(keys.filter((key) => key.startsWith("home."))).toHaveLength(18);
    expect(keys.filter((key) => key.startsWith("about."))).toHaveLength(9);
  });
  it.each(keys)(
    "renders content and populated settings without a raw JSON fallback in both languages for %s",
    (key) => {
      const widget = subject(key);
      const tabs = getWidgetEditorTabs(widget);
      expect(tabs).toContain("content");
      if (widget.category === "about")
        expect(tabs).toEqual(
          widget.blockKey === "about.cards_grid.aboutCapabilities"
            ? ["content", "style", "advanced"]
            : ["content", "style"]
        );
      for (const locale of ["ar", "en"] as const) {
        for (const activeTab of tabs.filter((tab) => tab !== "style")) {
          const markup = renderToStaticMarkup(
            <AdminI18nTestProvider locale={locale}>
              <AuthProvider>
                <WidgetEditorRegistry
                  activeTab={activeTab}
                  widget={widget}
                  value={widget}
                  onChange={vi.fn()}
                />
              </AuthProvider>
            </AdminI18nTestProvider>
          );
          expect(markup).not.toContain("json-editor");
          expect(markup).toMatch(/<(input|textarea|select|button)\b/u);
          if (activeTab !== "content") continue;
          expect(markup).toContain(locale === "ar" ? widget.blockNameAr : widget.blockNameEn);
          expect(markup).toContain(copy[locale].title);
          if (widget.rendererKey === "hero") expect(markup).toContain(copy[locale].visual.alt);
          if (widget.rendererKey === "pricing_teaser")
            expect(markup).toContain(copy[locale].billing.monthlyLabel);
          if (widget.rendererKey === "company_profile_download")
            expect(markup).not.toContain("widget-placement");
        }
      }
    }
  );

  it("writes billing and visual labels back to the existing path with sibling values intact", () => {
    const billing = { monthlyLabel: "Old", yearlyLabel: "Annual" };
    expect(nestedTextBinding({ billing }, "monthlyLabel").update("New")).toEqual({
      billing: { ...billing, monthlyLabel: "New" }
    });
    expect(
      nestedTextBinding({ billing, monthlyLabel: "Override" }, "monthlyLabel").update("Updated")
    ).toEqual({ billing, monthlyLabel: "Updated" });
    const visual = { alt: "Old", navigation: ["Tasks"] };
    expect(nestedTextBinding({ visual }, "mediaAlt").update("New")).toEqual({
      visual: { ...visual, alt: "New" }
    });
  });

  it("preserves per-language metadata, numeric metrics, strings, card colors and image IDs on edit", () => {
    const shared = {
      cards_grid: [{ id: "one", title: "Sample", tone: "blue", mediaId: "asset" }],
      metrics: [{ id: "tasks", value: 800, label: "Tasks", suffix: "+" }],
      logos: [{ id: "brand", iconKey: "orbit", tone: "green", label: "Sample" }],
      testimonials: [
        {
          id: "first",
          rating: "4.5",
          role: "Manager",
          name: "A",
          title: "Quote",
          description: "Text"
        }
      ]
    };
    const value: SectionEditorValue = {
      config: {},
      status: "ACTIVE",
      contentEn: { ...shared, benefits: ["Fast", "Simple"] },
      contentAr: { ...shared, benefits: ["سريع", "بسيط"] }
    };
    const collections = [
      ...homeCollections.logo_grid,
      ...homeCollections.testimonialCarousel,
      ...homeCollections.cta_banner,
      ...aboutWidgetEditorConfigs.aboutCapabilities.collections!
    ];
    for (const collection of collections) {
      const rows = readAboutCollection(value, collection);
      expect(writeAboutCollection(value, collection, rows)).toEqual(value);
    }
    const schema = homeCollections.cta_banner[0];
    const next = writeAboutCollection(value, schema, readAboutCollection(value, schema).reverse());
    expect(next.contentAr.benefits).toEqual(["بسيط", "سريع"]);
    expect(next.contentEn.benefits).toEqual(["Simple", "Fast"]);
  });
});
