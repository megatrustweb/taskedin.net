import { blockMetadata } from "@taskedin/shared-types-validation";
import {
  sectionColorPresets,
  sectionDecorationKinds
} from "@taskedin/shared-types-validation/section-background";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  getWidgetEditorTabs,
  WidgetEditorRegistry
} from "../../../features/page-builder/section-editors/registry";
import type { SectionEditorSubject } from "../../../features/page-builder/section-editors/types";
import { AdminI18nTestProvider } from "../../../i18n/test-utils";
import { DecorationChoices } from "./decorations-editor";
import { BackgroundClipboard } from "./background-clipboard";
import { inspectorPresets } from "./color-input";
import { ColorControls } from "./color-controls";

function makeSubject(blockKey: string): SectionEditorSubject {
  const [category, rendererKey, preset] = blockKey.split(".");
  const names = blockMetadata[blockKey]!;
  return {
    id: "example",
    blockKey,
    category: category!,
    rendererKey: rendererKey!,
    ownerId: "owner",
    ownerKind: "block",
    pagePurpose: category === "blog_post" ? "BLOG_POST" : "STANDARD",
    rendererDefinitionId: "definition",
    blockDefinitionId: "block",
    blockNameAr: names.nameAr,
    blockNameEn: names.nameEn,
    contentAr: {},
    contentEn: {},
    config: { presentation: { widgetKey: rendererKey!, preset: preset! } },
    status: "ACTIVE",
    version: 1,
    ordering: 0
  };
}

function render(subject: SectionEditorSubject, locale: "ar" | "en" = "en") {
  return renderToStaticMarkup(
    <AdminI18nTestProvider locale={locale}>
      <BackgroundClipboard>
        <WidgetEditorRegistry
          activeTab="style"
          value={subject}
          widget={subject}
          onChange={vi.fn()}
        />
      </BackgroundClipboard>
    </AdminI18nTestProvider>
  );
}

describe("Style tab backgrounds", () => {
  it("includes all registered options when the selection dialog opens", () => {
    const markup = renderToStaticMarkup(<DecorationChoices layers={[]} toggle={vi.fn()} />);
    for (const kind of sectionDecorationKinds)
      expect(markup).toContain(`data-decoration-kind="${kind}"`);
  });
  it.each(["ar", "en"] as const)(
    "supports separate fill and decorative layers for every registered Block in %s",
    (locale) => {
      const keys = Object.keys(blockMetadata);
      expect(keys).toHaveLength(68);
      expect(keys).toContain("blog_post.blog_listing.blogsRelated");
      expect(keys).toContain("feature_detail.feature_guide.default");
      expect(keys).not.toContain("about.media_gallery.aboutProductSpotlight");
      expect(keys).not.toContain("faq.inner_hero.faqsHero");
      for (const key of keys) {
        const widget = makeSubject(key);
        const initial = getWidgetEditorTabs(widget);
        expect(initial, key).toContain("style");
        widget.config.sectionBackground = {
          version: 1,
          fill: { type: "solid", color: "#cd9000" },
          decorations: []
        };
        expect(getWidgetEditorTabs(widget), key).toEqual(initial);
        const markup = render(widget, locale);
        expect(markup, key).toContain(locale === "ar" ? "لون الخلفية" : "Background fill");
        expect(markup, key).toContain(locale === "ar" ? "زخارف الخلفية" : "Decorations");
        expect(markup, key).toContain(locale === "ar" ? "مخصّص" : "Custom");
        expect(markup, key).toContain('data-color-picker=""');
        expect(markup, key).toContain('popover="auto"');
        expect(markup, key).not.toContain('type="color"');
        expect(markup, key).toContain('data-background-action="copy-fill"');
        expect(markup, key).toContain('data-background-action="paste-decorations"');
        expect(markup, key).not.toContain('value="gridDots"');
        expect(markup, key).not.toContain("widget-config-json");
        expect(markup, key).toContain('data-decoration-picker="" aria-haspopup="dialog"');
        expect(markup, key).not.toContain("data-decoration-kind=");
      }
    }
  );

  it.each(["ar", "en"] as const)(
    "offers both Device Hero orbs as independent decorations in %s, including for legacy media",
    (locale) => {
      const widget = makeSubject("home.hero.homeHeroV2");
      widget.config.leftOrbMediaId = "legacy-left";
      widget.config.rightOrbMediaId = "legacy-right";
      const initial = render(widget, locale);
      expect(initial).toContain(locale === "ar" ? "كرة يسرى" : "Left orb");
      expect(initial).toContain(locale === "ar" ? "كرة يمنى" : "Right orb");
      expect(initial).not.toContain("legacy-");
      widget.config.sectionBackground = { decorations: [] };
      const cleared = render(widget, locale);
      for (const kind of ["leftOrb", "rightOrb"]) {
        expect(initial).toContain(`data-decoration-layer="${kind}"`);
        expect(cleared).not.toContain(`data-decoration-layer="${kind}"`);
        expect(cleared).toContain("data-decoration-picker");
      }
    }
  );

  it.each(["linear", "radial"])("keeps %s presets inside the closed color picker", (type) => {
    const widget = makeSubject("home.hero.homeHeroV2");
    const stops = [
      { color: sectionColorPresets[1], position: 0 },
      { color: "#010203", position: 80 }
    ];
    widget.config.sectionBackground =
      type === "linear"
        ? { fill: { type, angle: 45, stops } }
        : { fill: { type, x: 60, y: 75, stops } };
    const markup = render(widget);
    expect(markup).toContain(type === "linear" ? "Angle" : "Center X");
    expect(markup).toContain("Color stops");
    expect(markup).not.toContain("Gradient presets");
    expect(markup).toContain('data-color-picker=""');
    expect(markup).toContain('max="79"');
    for (const color of sectionColorPresets)
      expect(markup).not.toContain("Use " + color.toUpperCase());
  });

  it("combines block, saved brand and shared swatches without duplicates or unsafe values", () => {
    const presets = inspectorPresets({ colorPresets: ["#CC88FF", "#001122", "bad"] }, [
      "#cc88ff",
      "url(test)"
    ]);
    expect(presets).toEqual(["#cc88ff", "#001122", ...sectionColorPresets]);
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <ColorControls presets={presets} color="#001122" onChange={vi.fn()} />
      </AdminI18nTestProvider>
    );
    expect(markup).toContain('type="color"');
    expect(markup).toContain("Use #001122");
    for (const color of sectionColorPresets) expect(markup).toContain("Use " + color.toUpperCase());
  });

  it("keeps invalid color and decorative CSS outside the rendered editor", () => {
    const widget = makeSubject("home.hero.homeHeroV2");
    widget.config.sectionBackground = {
      fill: { type: "solid", color: "url(https://untrusted.test)" },
      decorations: [{ kind: "html" }]
    };
    expect(render(widget)).not.toContain("untrusted.test");
  });
});
