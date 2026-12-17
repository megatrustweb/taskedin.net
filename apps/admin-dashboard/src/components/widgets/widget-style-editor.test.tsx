import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import type { SectionEditorSubject } from "../../features/page-builder/composition-editor/types";
import { AdminI18nTestProvider } from "../../i18n/test-utils";
import { patchWindowSetting, widgetStyleOptions } from "./widget-style-options";
import { WidgetStyleEditor } from "./widget-style-editor";

const widget: SectionEditorSubject = {
  id: "widget-hero",
  ownerId: "page-1",
  blockDefinitionId: "block-hero",
  blockKey: "home.hero.homeHeroV2",
  blockNameAr: "الرئيسية",
  blockNameEn: "Hero",
  category: "content",
  rendererDefinitionId: "definition-hero",
  rendererKey: "hero",
  rendererSchema: {},
  contentAr: {},
  contentEn: {},
  config: {},
  ordering: 0,
  status: "ACTIVE",
  version: 1
};

describe("WidgetStyleEditor", () => {
  it("exposes bounded layout, media, and motion controls for the Feature Detail Hero", () => {
    const markup = renderToStaticMarkup(
      <WidgetStyleEditor
        onChange={vi.fn()}
        value={{
          config: {
            presentation: {
              preset: "featureDetailHero",
              widgetKey: "feature_detail_hero"
            }
          },
          contentAr: {},
          contentEn: {},
          status: "ACTIVE"
        }}
        widget={{ ...widget, rendererKey: "feature_detail_hero" }}
      />
    );

    expect(markup).toContain("Layout");
    expect(markup).toContain("Media position");
    expect(markup).toContain("Motion");
  });

  it("does not offer unsuitable media positions or layouts for fixed interactive content", () => {
    for (const preset of [
      "homeHeroV2",
      "featuresWheelV2",
      "showcaseSlider",
      "solutionTabs",
      "testimonialCarousel",
      "capabilityColumns"
    ]) {
      expect(widgetStyleOptions("cards_grid", preset, {})).toMatchObject({
        mediaPosition: false,
        layouts: []
      });
    }
    expect(
      widgetStyleOptions("feature_detail_hero", "featureDetailHero", { featureDetailLayout: "v3" })
        .mediaPosition
    ).toBe(false);
    expect(widgetStyleOptions("benefits", "mediaSplit", {}).layouts).toEqual([
      "default",
      "stack",
      "split"
    ]);
    expect(widgetStyleOptions("feature_listing", "featuresIndexGrid", {}).layouts).toContain(
      "columns"
    );
  });

  it("restores inheritance without losing sibling or other window settings", () => {
    const windows = {
      compact: { layout: "stack", density: "compact" },
      medium: { layout: "split" }
    };
    const partial = patchWindowSetting(windows, "compact", "layout", "");
    expect(partial).toEqual({ compact: { density: "compact" }, medium: { layout: "split" } });
    expect(patchWindowSetting(partial, "compact", "density", "")).toEqual({
      medium: { layout: "split" }
    });
    expect(windows.compact.layout).toBe("stack");
  });

  it("renders a bounded numeric motion-intensity control", () => {
    const markup = renderToStaticMarkup(
      <WidgetStyleEditor
        onChange={vi.fn()}
        value={{
          config: {
            presentation: {
              intensity: 55,
              preset: "homeHeroV2",
              widgetKey: "hero"
            }
          },
          contentAr: {},
          contentEn: {},
          status: "ACTIVE"
        }}
        widget={widget}
      />
    );

    expect(markup).toContain("Motion intensity");
    const intensityInput = markup.match(/<input[^>]*value="55"[^>]*>/)?.[0] ?? "";
    expect(intensityInput).toContain('type="number"');
    expect(intensityInput).toContain('min="0"');
    expect(intensityInput).toContain('max="100"');
    expect(intensityInput).toContain('step="5"');
  });

  it("localizes style controls and stable option values for Arabic administrators", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <WidgetStyleEditor
          onChange={vi.fn()}
          value={{
            config: {
              presentation: {
                alignment: "start",
                motion: "fade",
                preset: "homeHeroV2",
                widgetKey: "hero"
              }
            },
            contentAr: {},
            contentEn: {},
            status: "ACTIVE"
          }}
          widget={widget}
        />
      </AdminI18nTestProvider>
    );

    expect(markup).toContain("حجم العنوان");
    expect(markup).toContain("شدة الحركة");
    expect(markup).toContain("البداية");
    expect(markup).toContain('value="start" selected=""');
  });
});
