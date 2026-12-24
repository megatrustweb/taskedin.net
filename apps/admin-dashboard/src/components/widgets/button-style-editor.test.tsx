import {
  blockButtonSlots,
  blockButtonStyle,
  blockButtonStyles,
  blockMetadata,
  cardButtonSlot,
  defaultBlockButtonStyle
} from "@taskedin/shared-types-validation";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { SectionEditorSubject } from "../../features/page-builder/section-editors/types";
import { AdminI18nTestProvider } from "../../i18n/test-utils";
import { ButtonStyleEditor } from "./button-style-editor";
import { ButtonStyleGallery } from "./button-style-gallery";
import { buttonGalleryDefault, buttonSlots, withButtonSetting } from "./button-style-state";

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
  it("keeps Checklist Split title links independent of card button styles", () => {
    const widget = source("benefits", "mediaSplit");
    widget.contentEn.benefits = [{ id: "first", ctaLabel: "Legacy action", title: "Linked" }];
    const { slots, cards } = buttonSlots(widget, widget, "en");
    expect([...slots]).toEqual(["primary", "secondary"]);
    expect(cards.size).toBe(0);
  });
  it.each(Object.keys(blockMetadata).filter((key) => key.startsWith("home.")))(
    "offers the matching preset for every action in %s",
    (key) => {
      const [, renderer, preset] = key.split(".");
      const widget = source(renderer!, preset!);
      const { slots } = buttonSlots(widget, widget, "en");
      const expected = blockButtonSlots.filter((slot) =>
        defaultBlockButtonStyle(renderer!, preset!, slot)
      );
      expect([...slots].sort()).toEqual(expected.sort());
      const html = renderToStaticMarkup(
        <AdminI18nTestProvider locale="en">
          <ButtonStyleEditor widget={widget} value={widget} onChange={vi.fn()} />
        </AdminI18nTestProvider>
      );
      for (const slot of expected)
        expect(html).toContain(`data-style="${defaultBlockButtonStyle(renderer!, preset!, slot)}"`);
      expect(widget.config).not.toHaveProperty("buttonStyles");
    }
  );

  it("shows a single selected gallery preset for every available action after reset", () => {
    for (const id of Object.keys(blockMetadata)) {
      const [, renderer, preset] = id.split(".");
      const widget = source(renderer!, preset!);
      widget.blockKey = id;
      const { slots } = buttonSlots(widget, widget, "en");
      for (const slot of slots) {
        const inherited = buttonGalleryDefault(renderer!, preset!, slot);
        expect(blockButtonStyles).toContain(inherited);
        const html = renderToStaticMarkup(
          <AdminI18nTestProvider locale="en">
            <ButtonStyleGallery origin="Block default" inherited={inherited} onSelect={vi.fn()} />
          </AdminI18nTestProvider>
        );
        expect(html.match(/aria-pressed="true"/gu)).toHaveLength(1);
        expect(html).toMatch(new RegExp('value="' + inherited + '"[^>]+aria-pressed="true"'));
        expect(html.match(/aria-pressed=/gu)).toHaveLength(blockButtonStyles.length);
      }
    }
  });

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
    expect(html.match(/aria-haspopup="dialog"/gu)).toHaveLength(2);
    expect(html).toContain('data-style="heroPrimary"');
    expect(html).toContain('data-style="main2"');
    expect(html).not.toContain('type="search"');
    expect(withButtonSetting(value, "secondary", "")).toEqual(widget);

    const gallery = renderToStaticMarkup(
      <AdminI18nTestProvider locale={locale}>
        <ButtonStyleGallery
          origin={locale === "ar" ? "النمط الافتراضي للقسم" : "Block default"}
          inherited="heroSecondary"
          selected="main2"
          onSelect={vi.fn()}
        />
      </AdminI18nTestProvider>
    );
    for (const choice of blockButtonStyles) {
      expect(gallery.match(new RegExp(`value="${choice}"`, "gu"))).toHaveLength(1);
      expect(gallery).toContain(`data-style="${choice}"`);
      expect(withButtonSetting(value, "primary", choice).config.buttonStyles).toEqual({
        primary: choice,
        secondary: "main2"
      });
    }
    expect(gallery.match(/aria-pressed="true"/gu)).toHaveLength(1);
    expect(gallery).not.toContain("widgets.buttons.");
  });

  it("allows a shared style before card actions exist, with individual overrides and reset", () => {
    const widget = source("feature_listing", "useCasesSlider");
    expect(buttonSlots(widget, widget, "en").slots.has("cards")).toBe(true);
    widget.contentEn.featureHighlights = [
      { id: "first", featurePageId: "one" },
      { id: "second", featurePageId: "two" }
    ];
    const shared = withButtonSetting(widget, "cards", "headerOutline");
    const value = withButtonSetting(shared, "card:second", "headerPrimary");
    const html = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <ButtonStyleEditor widget={widget} value={value} onChange={vi.fn()} />
      </AdminI18nTestProvider>
    );
    expect(html.match(/data-style="headerOutline"/gu)).toHaveLength(2);
    expect(html.match(/data-style="headerPrimary"/gu)).toHaveLength(1);
    expect(withButtonSetting(value, "card:second", "")).toEqual(shared);
  });

  it("uses the highlighted design unless plan actions are overridden", () => {
    const widget = source("pricing_teaser", "default");
    const plans = source("pricing_plans", "default");
    expect(buttonSlots(plans, plans, "en").slots.has("highlighted")).toBe(false);
    const render = (value: ReturnType<typeof withButtonSetting>) =>
      renderToStaticMarkup(
        <AdminI18nTestProvider locale="en">
          <ButtonStyleEditor widget={widget} value={value} onChange={vi.fn()} />
        </AdminI18nTestProvider>
      );
    const original = render(widget);
    expect(original).toContain('data-style="planAction"');
    expect(original).toContain('data-style="planHighlight"');
    expect(original).toContain('data-style="trialLink"');
    const shared = withButtonSetting(widget, "quote", "main1");
    expect(render(shared).match(/data-style="main1"/gu)).toHaveLength(2);
    const explicit = withButtonSetting(shared, "highlighted", "main2");
    expect(render(explicit)).toContain('data-style="main2"');
    expect(withButtonSetting(explicit, "highlighted", "")).toEqual(shared);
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
