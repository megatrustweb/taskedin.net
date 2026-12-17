import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { AuthProvider } from "../../../lib/auth-context";
import { AdminI18nTestProvider } from "../../../i18n/test-utils";
import type { SectionEditorSubject, SectionEditorValue } from "../composition-editor/types";
import { ConfiguredField, JsonWidgetEditor } from "./families/base-fields";
import { widgetEditorConfigs } from "./registry-core";
import { StructuredSectionEditor } from "./structured-section-editor";

function renderArabicEditor(rendererKey: string, preset: string) {
  const config = widgetEditorConfigs[rendererKey];
  if (!config) throw new Error(`Missing test configuration for ${rendererKey}.`);
  const widget: SectionEditorSubject = {
    id: `${rendererKey}-${preset}`,
    ownerId: "page-home",
    blockDefinitionId: `block-${rendererKey}`,
    blockKey: `test.${rendererKey}.${preset}`,
    blockNameAr: "قسم اختباري",
    blockNameEn: "Test section",
    category: "test",
    rendererDefinitionId: `renderer-${rendererKey}`,
    rendererKey,
    contentAr: {},
    contentEn: {},
    config: { presentation: { preset, widgetKey: rendererKey } },
    ordering: 0,
    status: "ACTIVE",
    version: 1
  };
  const value: SectionEditorValue = {
    contentAr: {},
    contentEn: {},
    config: widget.config,
    status: "ACTIVE"
  };

  return renderToStaticMarkup(
    <AdminI18nTestProvider locale="ar">
      <AuthProvider>
        <StructuredSectionEditor config={config} onChange={vi.fn()} value={value} widget={widget} />
      </AuthProvider>
    </AdminI18nTestProvider>
  );
}

describe("structured widget editor localization", () => {
  it("gives localized generic fields stable IDs and hidden-language issue indicators", () => {
    const config = widgetEditorConfigs.hero!;
    const widget: SectionEditorSubject = {
      id: "hero-default",
      ownerId: "page-home",
      blockDefinitionId: "block-hero",
      blockKey: "home.hero.default",
      blockNameAr: "الواجهة",
      blockNameEn: "Hero",
      category: "hero",
      rendererDefinitionId: "renderer-hero",
      rendererKey: "hero",
      contentAr: {},
      contentEn: { title: "English title" },
      config: { presentation: { preset: "default", widgetKey: "hero" } },
      ordering: 0,
      status: "ACTIVE",
      version: 1
    };
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <AuthProvider>
          <StructuredSectionEditor
            config={config}
            issues={[
              {
                code: "REQUIRED",
                fieldPath: "contentAr.title",
                message: "Enter the Arabic title.",
                language: "ar"
              }
            ]}
            onChange={vi.fn()}
            value={{
              contentAr: {},
              contentEn: { title: "English title" },
              config: widget.config,
              status: "ACTIVE"
            }}
            widget={widget}
          />
        </AuthProvider>
      </AdminI18nTestProvider>
    );

    expect(markup).toContain('id="widget-title-en"');
    expect(markup).toContain('data-other-language-error="true"');
  });

  it("gives config controls stable IDs and inline errors", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <ConfiguredField
          field={{
            key: "rotationSpeed",
            kind: "number",
            label: "Rotation speed",
            target: "config"
          }}
          issues={[
            {
              code: "TOO_LONG",
              fieldPath: "config.rotationSpeed",
              message: "Enter a supported rotation speed."
            }
          ]}
          onChange={vi.fn()}
          value={{ contentAr: {}, contentEn: {}, config: {}, status: "ACTIVE" }}
        />
      </AdminI18nTestProvider>
    );

    expect(markup).toContain('id="widget-rotationSpeed"');
    expect(markup).toContain('aria-invalid="true"');
    expect(markup).toContain('aria-describedby="widget-rotationSpeed-error"');
    expect(markup).toContain("Enter a supported rotation speed.");
  });

  it("uses the localized block name above the generic bilingual controls", () => {
    const markup = renderArabicEditor("hero", "default");

    expect(markup).toContain("قسم اختباري");
    expect(markup).not.toContain("قسم الواجهة الرئيسية");
    expect(markup).toContain("العنوان");
    expect(markup).toContain("الوصف");
  });

  it("localizes About collection metadata and actions", () => {
    const markup = renderArabicEditor("hero", "aboutHero");

    expect(markup).toContain("واجهة صفحة من نحن");
    expect(markup).toContain("الوجهات والوسائط المشتركة");
  });

  it("localizes Home repeated-item controls", () => {
    const markup = renderArabicEditor("benefits", "mediaSplit");

    expect(markup).toContain("عناصر المزايا");
    expect(markup).toContain("إضافة ميزة");
  });

  it("localizes collection-specific editors", () => {
    const markup = renderArabicEditor("cards_grid", "onboardingLearningPath");

    expect(markup).toContain("خطوات مسار التعلّم");
    expect(markup).toContain("إضافة خطوة");
  });

  it("localizes policy-specific controls", () => {
    const markup = renderArabicEditor("inner_hero", "policyHero");

    expect(markup).toContain("تاريخ السريان");
    expect(markup).toContain("مسار التنقل");
  });

  it("localizes contact-specific card controls", () => {
    const markup = renderArabicEditor("cards_grid", "contactHelpPaths");

    expect(markup).toContain("بطاقات مسارات المساعدة");
    expect(markup).toContain("إضافة بطاقة");
  });

  it("keeps technical JSON editing LTR inside the Arabic shell", () => {
    const widget: SectionEditorSubject = {
      id: "custom-json",
      ownerId: "page-home",
      blockDefinitionId: "block-custom",
      blockKey: "custom.section.default",
      blockNameAr: "قسم مخصص",
      blockNameEn: "Custom section",
      category: "custom",
      rendererDefinitionId: "renderer-custom",
      rendererKey: "custom_section",
      contentAr: {},
      contentEn: {},
      config: { technicalKey: "value" },
      ordering: 0,
      status: "ACTIVE",
      version: 1
    };
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <JsonWidgetEditor
          activeTab="advanced"
          onChange={vi.fn()}
          value={{
            contentAr: {},
            contentEn: {},
            config: widget.config,
            status: "ACTIVE"
          }}
          widget={widget}
        />
      </AdminI18nTestProvider>
    );

    expect(markup).toContain('class="json-editor" dir="ltr"');
  });
});
