import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { AdminI18nTestProvider } from "../../../i18n/test-utils";
import { AdminColorSchemeProvider } from "../../../components/shell/admin-color-scheme-provider";
import {
  TemplateCompositionEditor,
  templateSectionToEditor,
  templateOwner
} from "./template-composition-editor";
import { toPreviewPage } from "../composition-editor/use-preview-bridge";
import { isBlogPostHero } from "../section-editors/registry-core";
import { TemplateMetadataForm } from "./template-metadata-form";
import type { TemplateDetail } from "../types";
import { readFileSync } from "node:fs";

const template: TemplateDetail = {
  id: "template-1",
  key: "campaign",
  nameAr: "حملة",
  nameEn: "Campaign",
  descriptionAr: "وصف مستقل",
  descriptionEn: "Independent description",
  purpose: "STANDARD",
  isSystem: false,
  status: "ACTIVE",
  revision: 2,
  version: 3,
  pageCount: 1,
  updatedAt: "2026-08-28T08:00:00.000Z",
  createdAt: "2026-08-28T08:00:00.000Z",
  previewMedia: [],
  sections: [
    {
      id: "section-1",
      templateId: "template-1",
      blockDefinitionId: "block-1",
      contentAr: { title: "عنوان" },
      contentEn: { title: "Title" },
      config: {},
      ordering: 0,
      status: "ACTIVE",
      isRequired: false,
      version: 1,
      blockDefinition: {
        id: "block-1",
        key: "home.hero.homeHeroV2",
        nameAr: "واجهة",
        nameEn: "Hero",
        category: "hero",
        styleKey: "homeHeroV2",
        status: "ACTIVE",
        rendererDefinitionId: "renderer-1",
        renderer: { key: "hero", schema: {} }
      }
    }
  ]
};

describe("Template editor", () => {
  it("chooses the article editor by template purpose and binds sample data only to its preview", () => {
    const source = template.sections[0]!;
    const hero = {
      ...source,
      blockDefinition: {
        ...source.blockDefinition!,
        renderer: { key: "inner_hero", schema: {} }
      }
    };
    const subject = templateSectionToEditor(hero, "BLOG_POST");
    expect(isBlogPostHero(subject)).toBe(true);
    expect(isBlogPostHero(templateSectionToEditor(hero, "STANDARD"))).toBe(false);
    const owner = templateOwner({ ...template, purpose: "BLOG_POST" });
    expect(toPreviewPage(owner, [subject])).toMatchObject({
      titleEn: "Title",
      blogPost: { pageId: template.id }
    });
    expect(owner.titleEn).toBe("Campaign");
  });

  it("adapts normalized Template Sections into the shared visual editor", () => {
    expect(templateSectionToEditor(template.sections[0]!)).toMatchObject({
      blockDefinitionId: "block-1",
      blockKey: "home.hero.homeHeroV2",
      rendererKey: "hero",
      contentAr: { title: "عنوان" },
      contentEn: { title: "Title" }
    });
  });

  it("renders every Template structural capability except applying another Template", () => {
    const markup = renderToStaticMarkup(
      <AdminColorSchemeProvider initialPreference="system">
        <TemplateCompositionEditor
          blocks={[]}
          callbacks={{ onSave: vi.fn() }}
          blockSource={{ block: vi.fn(), listBlocks: vi.fn() }}
          previewBaseUrl="https://public.taskedin.test"
          template={template}
        />
      </AdminColorSchemeProvider>
    );

    expect(markup).toContain("Template composition editor");
    expect(markup).toContain("Blocks Library");
    expect(markup).toContain("Duplicate Section");
    expect(markup).toContain("Delete Section");
    expect(markup).toContain("Hide Hero");
    expect(markup).not.toContain("Apply Template");
  });

  it("keeps bilingual metadata visible and locks purpose after Page usage", () => {
    const markup = renderToStaticMarkup(
      <TemplateMetadataForm
        initial={{
          key: template.key,
          nameAr: template.nameAr,
          nameEn: template.nameEn,
          descriptionAr: template.descriptionAr ?? "",
          descriptionEn: template.descriptionEn ?? "",
          purpose: template.purpose
        }}
        isBusy={false}
        mode="edit"
        onSubmit={vi.fn()}
        purposeEditable={false}
      />
    );

    expect(markup).toContain("Campaign");
    expect(markup).not.toContain("العربية");
    expect(markup).toContain('aria-label="Switch Name to Arabic"');
    expect(markup).toContain("Purpose is locked because existing Pages depend on this Template.");
    expect(markup).toContain('disabled=""');
  });

  it("authors Template metadata in Arabic without changing technical key direction", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <TemplateMetadataForm
          initial={{
            key: template.key,
            nameAr: template.nameAr,
            nameEn: template.nameEn,
            descriptionAr: template.descriptionAr ?? "",
            descriptionEn: template.descriptionEn ?? "",
            purpose: template.purpose
          }}
          isBusy={false}
          mode="edit"
          onSubmit={vi.fn()}
          purposeEditable={false}
        />
      </AdminI18nTestProvider>
    );

    expect(markup).toContain("بيانات القالب");
    expect(markup).toContain("حملة");
    expect(markup).toContain('aria-label="تغيير الاسم إلى الإنجليزية"');
    expect(markup).toContain('dir="ltr"');
    expect(markup).toContain("لا يمكن تغيير الغرض لأن صفحات حالية تعتمد على هذا القالب");
  });

  it("marks hidden localized metadata errors and exposes stable field targets", () => {
    const markup = renderToStaticMarkup(
      <TemplateMetadataForm
        initial={{
          key: template.key,
          nameAr: template.nameAr,
          nameEn: template.nameEn,
          descriptionAr: template.descriptionAr ?? "",
          descriptionEn: template.descriptionEn ?? "",
          purpose: template.purpose
        }}
        isBusy={false}
        issues={[
          {
            code: "REQUIRED",
            fieldId: "template-name",
            fieldPath: "nameAr",
            language: "ar",
            message: "Complete the Arabic name."
          }
        ]}
        mode="edit"
        onSubmit={vi.fn()}
        purposeEditable={false}
      />
    );

    expect(markup).toContain('data-other-language-error="true"');
    expect(markup).toContain('id="template-key"');
    expect(markup).toContain('id="template-purpose"');
  });

  it("combines metadata and Section drafts under the shared navigation guard", () => {
    const source = readFileSync(new URL("./template-editor-page.tsx", import.meta.url), "utf8");

    expect(source).toContain("useEditorNavigationGuard");
    expect(source).toContain("onDirtySectionsChange={setSectionDirtySources}");
    expect(source).toContain("<UnsavedChangesDialog");
    expect(source).toContain("permitNextNavigation()");
  });
});
