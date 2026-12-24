import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import type { SectionEditorSubject } from "../../features/page-builder/composition-editor/types";
import { AdminI18nTestProvider } from "../../i18n/test-utils";
import { widgetEditorConfigs } from "../../features/page-builder/section-editors/registry-core";
import { StructuredSectionEditor } from "../../features/page-builder/section-editors/structured-section-editor";
import type { WidgetEditorValue } from "../../features/page-builder/section-editors/types";
import { FeatureDetailWidgetEditor } from "./feature-detail-widget-editor";

vi.mock("../../lib/auth-context", () => ({ useAuth: () => ({ api: {} }) }));
vi.mock("../cta/use-cms-destination-options", () => ({
  useCmsDestinationOptions: () => ({
    data: {
      externalLinks: [],
      pages: [
        {
          id: "feature-one",
          purpose: "FEATURE_DETAIL",
          status: "PUBLISHED",
          titleAr: "الميزة الأولى",
          titleEn: "Feature one"
        },
        {
          id: "basic-page",
          purpose: "BASIC",
          status: "PUBLISHED",
          titleAr: "صفحة",
          titleEn: "Basic page"
        }
      ]
    },
    error: null,
    isLoading: false
  })
}));
vi.mock("../media/media-picker", () => ({
  MediaPicker: ({ label }: { label: string }) => <div data-media-picker={label} />
}));
vi.mock("../cta/cta-editor", () => ({
  CtaEditor: ({ label }: { label: string }) => <div data-cta-editor={label} />
}));

function value(widgetKey: string, preset: string): WidgetEditorValue {
  return {
    config: { presentation: { widgetKey, preset }, featureDetail: {} },
    contentAr: {},
    contentEn: {},
    status: "ACTIVE"
  };
}

function widget(widgetKey: string, preset: string): SectionEditorSubject {
  return {
    id: `${widgetKey}-${preset}`,
    ownerId: "page-feature",
    blockDefinitionId: `block-${widgetKey}`,
    blockKey: `feature.${widgetKey}.${preset}`,
    blockNameAr: "بلوك الميزة",
    blockNameEn: "Feature block",
    category: "feature",
    rendererDefinitionId: `renderer-${widgetKey}`,
    rendererKey: widgetKey,
    rendererSchema: {},
    contentAr: {},
    contentEn: {},
    config: { presentation: { widgetKey, preset }, featureDetail: {} },
    ordering: 0,
    status: "ACTIVE",
    version: 1
  };
}

describe("FeatureDetailWidgetEditor", () => {
  it.each(["ar", "en"] as const)(
    "offers three saved layouts on all seven %s Feature blocks",
    (locale) => {
      for (const [renderer, preset] of [
        ["feature_detail_hero", "featureDetailHero"],
        ["problem_solved", "featureDetailProblem"],
        ["how_it_works", "featureDetailProcess"],
        ["benefits", "featureDetailBenefits"],
        ["media_gallery", "featureDetailMedia"],
        ["feature_listing", "featureDetailRelated"],
        ["cta_banner", "featureDetailCta"]
      ] as const) {
        const current = value(renderer, preset);
        current.config.featureDetailLayout = "v3";
        current.contentAr.title = "عنوان مستقل";
        current.contentEn.title = "Dedicated title";
        const markup = renderToStaticMarkup(
          <AdminI18nTestProvider locale={locale}>
            <StructuredSectionEditor
              activeTab="content"
              config={widgetEditorConfigs[renderer]!}
              onChange={vi.fn()}
              value={current}
              widget={{
                ...widget(renderer, preset),
                ownerKind: "block",
                pagePurpose: "FEATURE_DETAIL"
              }}
            />
          </AdminI18nTestProvider>
        );
        expect(markup).not.toContain(
          locale === "ar" ? "التصميم الافتراضي للقسم" : "Default section layout"
        );
        expect(markup).toContain(locale === "ar" ? "عنوان مستقل" : "Dedicated title");
        expect(markup).not.toContain('value="v1"');
        expect(markup).not.toContain('value="v2"');
        expect(markup).not.toContain('value="v3" selected=""');
        expect(markup).not.toContain("json-editor");
        if (preset === "featureDetailHero") expect(markup).not.toContain("data-media-picker");
        if (preset === "featureDetailMedia")
          expect(markup.match(/data-media-picker=/g)).toHaveLength(3);
      }
    }
  );

  it("renders fixed bilingual trust items and Hero Media Library selection", () => {
    const markup = renderToStaticMarkup(
      <FeatureDetailWidgetEditor
        onChange={vi.fn()}
        preset="featureDetailHero"
        value={value("feature_detail_hero", "featureDetailHero")}
      />
    );

    expect(markup).toContain('data-feature-detail-preset="featureDetailHero"');
    expect(markup.match(/class="localized-language-select"/g)).toHaveLength(3);
    expect(markup.match(/data-feature-detail-item=/g)).toHaveLength(3);
    expect(markup).toContain("data-media-picker");
    expect(markup).not.toContain("json-editor");
  });

  it.each([
    "featureDetailProblem",
    "featureDetailProcess",
    "featureDetailBenefits",
    "featureDetailMedia"
  ] as const)("offers add and remove controls on each flexible %s group", (preset) => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <FeatureDetailWidgetEditor
          onChange={vi.fn()}
          preset={preset}
          value={value("feature", preset)}
        />
      </AdminI18nTestProvider>
    );
    expect(markup.match(/Add item/g)).toHaveLength(preset === "featureDetailBenefits" ? 2 : 1);
    expect(markup).toContain("At least one item");
    expect(markup).toContain("12");
    if (preset === "featureDetailProblem") {
      expect(markup).toContain("Item icon");
      expect(markup).toContain("Icon color");
      expect(markup).toContain("Animate border glow");
    } else if (preset === "featureDetailBenefits") {
      expect(markup).toContain("Item icon");
      expect(markup).not.toContain("Icon color");
    }
  });
  it("renders three media cards with Media Library and managed destinations", () => {
    const markup = renderToStaticMarkup(
      <FeatureDetailWidgetEditor
        onChange={vi.fn()}
        preset="featureDetailMedia"
        value={value("media_gallery", "featureDetailMedia")}
      />
    );

    expect(markup.match(/data-feature-detail-item=/g)).toHaveLength(3);
    expect(markup.match(/data-media-picker=/g)).toHaveLength(3);
    expect(markup.match(/data-cta-editor=/g)).toHaveLength(3);
    expect(markup).not.toContain("json-editor");
  });

  it("offers exactly four unique related Feature Page selectors", () => {
    const markup = renderToStaticMarkup(
      <FeatureDetailWidgetEditor
        onChange={vi.fn()}
        preset="featureDetailRelated"
        value={value("feature_listing", "featureDetailRelated")}
      />
    );

    expect(markup.match(/data-related-feature-select=/g)).toHaveLength(4);
    expect(markup).toContain("Feature one");
    expect(markup).not.toContain("Basic page");
  });

  it("replaces repeated JSON with the structured editor in the generic Page Builder", () => {
    const current = value("media_gallery", "featureDetailMedia");
    const subject = widget("media_gallery", "featureDetailMedia");
    const config = widgetEditorConfigs.media_gallery;
    if (!config) throw new Error("Missing media_gallery editor config.");

    const markup = renderToStaticMarkup(
      <StructuredSectionEditor
        activeTab="content"
        config={config}
        onChange={vi.fn()}
        value={current}
        widget={subject}
      />
    );

    expect(markup).toContain('data-feature-detail-preset="featureDetailMedia"');
    expect(markup).not.toContain("json-editor");
  });
});
