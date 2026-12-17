import {
  blockButtonStyle,
  blockButtonStyles,
  cardButtonSlot
} from "@taskedin/shared-types-validation";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { SectionEditorSubject } from "../../features/page-builder/section-editors/types";
import { AdminI18nTestProvider } from "../../i18n/test-utils";
import { ButtonStyleEditor } from "./button-style-editor";
import { buttonSlots, withButtonSetting } from "./button-style-state";

function source(rendererKey: string, preset: string): SectionEditorSubject {
  return {
    id: "section",
    ownerId: "owner",
    blockDefinitionId: "block",
    rendererDefinitionId: "renderer",
    blockKey: `home.${rendererKey}.${preset}`,
    category: "home",
    rendererKey,
    blockNameAr: "قسم",
    blockNameEn: "Section",
    contentAr: { title: "عنوان" },
    contentEn: { title: "Title" },
    config: {
      presentation: { widgetKey: rendererKey, preset },
      sectionBackground: { decorations: [] }
    },
    status: "ACTIVE",
    version: 1,
    ordering: 0
  };
}

describe("block button editor", () => {
  it.each(["ar", "en"] as const)("offers independent bilingual choices in %s", (locale) => {
    const widget = source("hero", "homeHeroV2");
    const value = withButtonSetting(widget, "secondary", "main2");
    const html = renderToStaticMarkup(
      <AdminI18nTestProvider locale={locale}>
        <ButtonStyleEditor widget={widget} value={value} onChange={vi.fn()} />
      </AdminI18nTestProvider>
    );
    expect(html).toContain(locale === "ar" ? "الزر الرئيسي" : "Primary button");
    expect(html).toContain(locale === "ar" ? "الزر الثانوي" : "Secondary button");
    for (const choice of blockButtonStyles)
      expect(html.match(new RegExp(`value="${choice}"`, "gu"))).toHaveLength(2);
    expect(html).toContain('data-style="main2"');
    expect(withButtonSetting(value, "secondary", "")).toEqual(widget);
  });

  it.each(["useCasesSlider", "capabilityColumns"])(
    "keeps overrides with %s cards after a reorder",
    (preset) => {
      const widget = source("feature_listing", preset);
      const first = { id: "a", featurePageId: "feature-1" };
      const second = { id: "b", featurePageId: "feature-2" };
      widget.contentEn.featureHighlights = [first, second];
      widget.contentAr.featureHighlights = [second, first];
      expect([...buttonSlots(widget, widget, "ar").cards.keys()]).toEqual(["card:b", "card:a"]);
      const all = withButtonSetting(widget, "cards", "main1");
      const next = withButtonSetting(all, cardButtonSlot(second, 1), "cardAccent");
      expect(blockButtonStyle(next.config, cardButtonSlot(second, 0))).toBe("cardAccent");
      expect(blockButtonStyle(next.config, cardButtonSlot(first, 1))).toBe("main1");
      expect(withButtonSetting(next, "card:b", "")).toEqual(all);
      expect(next.contentAr).toEqual(widget.contentAr);
      expect(next.contentEn).toEqual(widget.contentEn);
    }
  );

  it("omits actions for artwork, layout and embedded content", () => {
    for (const widget of [
      source("app_store_links", "mobileShowcase"),
      source("inner_hero", "pricingHero"),
      source("custom_code", "sandboxed")
    ]) {
      expect(buttonSlots(widget, widget, "en").slots.size).toBe(0);
    }
  });
});
