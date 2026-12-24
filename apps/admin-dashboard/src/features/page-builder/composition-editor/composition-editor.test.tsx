import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import {
  blockDefaultsCapabilities,
  pageCapabilities,
  templateCapabilities
} from "./composition-state";
import { PageSaveButton } from "../pages/page-editor-header";
import { CompositionEditor } from "./composition-editor";
import {
  dirtySectionSources,
  editorValueFor,
  sameDirtySectionSources,
  withSectionDraft,
  withoutSectionDraft
} from "./composition-drafts";
import { SectionList, sectionDragAccessibility } from "./section-list";
import type { CompositionOwner, SectionEditorSubject } from "./types";
import { AuthProvider } from "../../../lib/auth-context";
import { AdminI18nTestProvider } from "../../../i18n/test-utils";
import { createAdminTranslator } from "../../../i18n/translator";
import { AdminColorSchemeProvider } from "../../../components/shell/admin-color-scheme-provider";
import { LocalizedField } from "../../../components/localized-field";
import { PreviewFieldLanguage } from "../../../components/preview-field-language";

const owner: CompositionOwner = {
  id: "block-1",
  titleAr: "واجهة",
  titleEn: "Hero",
  status: "ACTIVE",
  version: 2
};

const section: SectionEditorSubject = {
  id: "block-1-default",
  ownerId: "block-1",
  blockDefinitionId: "block-1",
  blockKey: "home.hero.homeHeroV2",
  blockNameAr: "واجهة الرئيسية — عرض الجهاز",
  blockNameEn: "Home Hero — Device Showcase",
  category: "hero",
  rendererDefinitionId: "renderer-1",
  rendererKey: "hero",
  contentAr: { title: "عنوان عربي" },
  contentEn: { title: "English title" },
  config: {},
  ordering: 0,
  status: "ACTIVE",
  version: 2
};

describe("CompositionEditor", () => {
  it("selects preview language over nested field defaults without changing the Admin locale", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <PreviewFieldLanguage.Provider value={{ language: "ar" }}>
          <LocalizedField
            id="preview-label"
            initialLanguage="en"
            label="Action"
            onChange={vi.fn()}
            value={{ en: "English action", ar: "إجراء عربي" }}
          />
        </PreviewFieldLanguage.Provider>
      </AdminI18nTestProvider>
    );
    expect(markup).toContain('dir="rtl"');
    expect(markup).toContain("إجراء عربي");
    expect(markup).not.toContain("English action");
  });

  it.each([
    ["en", "sections", "Save as draft", "Save Section"],
    ["ar", "inspector", "حفظ كمسودة", "حفظ القسم"]
  ] as const)("uses only the page form in the %s %s sidebar", (locale, mode, save, separate) => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale={locale}>
        <AdminColorSchemeProvider initialPreference="system">
          <AuthProvider>
            <CompositionEditor
              blockOptions={[]}
              capabilities={pageCapabilities}
              initialSidebarMode={mode}
              owner={owner}
              pageSave={{
                draftsRef: { current: null },
                footer: <PageSaveButton isWorking={false} />
              }}
              previewBaseUrl="https://public.taskedin.test"
              previewMedia={[]}
              sections={[section]}
            />
          </AuthProvider>
        </AdminColorSchemeProvider>
      </AdminI18nTestProvider>
    );
    expect(markup).toContain('form="page-details-form"');
    expect(markup).toContain(`data-preview-language="${locale}"`);
    expect(markup).toContain(save);
    expect(markup).not.toContain(separate);
  });

  it("renders a Block-default composition without structural controls", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <AdminColorSchemeProvider initialPreference="system">
          <AuthProvider>
            <CompositionEditor
              blockOptions={[]}
              capabilities={blockDefaultsCapabilities}
              defaultNotice="Changes become defaults for future additions only."
              dismissibleNotice
              initialSidebarMode="inspector"
              onSave={vi.fn()}
              owner={owner}
              previewBaseUrl="https://public.taskedin.test"
              previewMedia={[]}
              sections={[section]}
              showInspectorBack={false}
            />
          </AuthProvider>
        </AdminColorSchemeProvider>
      </AdminI18nTestProvider>
    );

    expect(markup).toContain("Changes become defaults for future additions only.");
    expect(markup).toContain('role="status"');
    expect(markup).toContain('aria-label="Defaults for future additions"');
    expect(markup).toContain('aria-label="Dismiss notice"');
    expect(markup).toContain('aria-label="Section settings"');
    expect(markup).toContain('class="visual-section-inspector__heading" data-has-back="false"');
    expect(markup).toContain('class="page-visual-editor__toolbar-slot"');
    expect(markup).toContain('data-position-mode="flow"');
    expect(markup).toContain("Home Hero — Device Showcase");
    expect(markup).toContain("home.hero.homeHeroV2");
    expect(markup).toContain("Save Section");
    expect(markup).not.toContain("Add Section from Blocks Library");
    expect(markup).not.toContain("Delete Section");
    expect(markup).not.toContain("Duplicate Section");
    expect(markup).not.toContain("Hide Home Hero");
    expect(markup).not.toContain("Back to Sections");
  });

  it("locks every structural control while a composition mutation is running", () => {
    const secondSection: SectionEditorSubject = {
      ...section,
      id: "block-2-default",
      blockDefinitionId: "block-2",
      blockNameEn: "About CTA Banner",
      blockKey: "about.cta.aboutCta",
      ordering: 1
    };
    const markup = renderToStaticMarkup(
      <SectionList
        blockOptions={[]}
        busyId={section.id}
        capabilities={templateCapabilities}
        dirtyIds={new Set()}
        onAdd={vi.fn()}
        onDelete={vi.fn()}
        onDuplicate={vi.fn()}
        onOpen={vi.fn()}
        onReorder={vi.fn()}
        onVisibilityChange={vi.fn()}
        sections={[section, secondSection]}
        selectedBlockId=""
        selectedId=""
        setSelectedBlockId={vi.fn()}
      />
    );

    expect(buttonMarkup(markup, "Drag Home Hero — Device Showcase")).toContain("disabled");
    expect(buttonMarkup(markup, "Drag About CTA Banner")).toContain("disabled");
    expect(buttonMarkup(markup, "Hide About CTA Banner")).toContain("disabled");
    expect(buttonMarkup(markup, "Duplicate Section", "last")).toContain("disabled");
    expect(buttonMarkup(markup, "Delete Section", "last")).toContain("disabled");
  });

  it("keeps the Blocks Library label, count, and Add control in one row", () => {
    const markup = renderToStaticMarkup(
      <SectionList
        blockOptions={[
          {
            id: "block-1",
            key: "home.hero.homeHeroV2",
            nameAr: "واجهة",
            nameEn: "Hero",
            category: "hero",
            rendererKey: "hero"
          }
        ]}
        busyId=""
        capabilities={templateCapabilities}
        dirtyIds={new Set()}
        onDelete={vi.fn()}
        onDuplicate={vi.fn()}
        onOpen={vi.fn()}
        onOpenBlockPicker={vi.fn()}
        onReorder={vi.fn()}
        onVisibilityChange={vi.fn()}
        sections={[section]}
        selectedId={section.id}
      />
    );

    const row = markup.match(
      /<div class="visual-editor-sidebar__add">([\s\S]*?)<\/div><\/div>/
    )?.[0];
    expect(row).toContain("Blocks Library");
    expect(row).toContain("1 available");
    expect(row).toContain('aria-label="Open Blocks Library"');
  });

  it("localizes Section operations, announcements, and numbering in Arabic", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <SectionList
          blockOptions={[]}
          busyId=""
          capabilities={templateCapabilities}
          dirtyIds={new Set([section.id])}
          onDelete={vi.fn()}
          onDuplicate={vi.fn()}
          onOpen={vi.fn()}
          onReorder={vi.fn()}
          onVisibilityChange={vi.fn()}
          sections={[section]}
          selectedId={section.id}
        />
      </AdminI18nTestProvider>
    );

    expect(markup).toContain('aria-label="الأقسام"');
    expect(markup).toContain(`aria-label="سحب ${section.blockNameAr}"`);
    expect(markup).toContain("قسم واحد في هذا التكوين");
    expect(markup).toContain("تغييرات غير محفوظة");
    expect(markup).toContain("إخفاء");

    const accessibility = sectionDragAccessibility([section], createAdminTranslator("ar"));
    expect(accessibility.screenReaderInstructions.draggable).toContain(
      "لالتقاط قسم، اضغط مسافة أو Enter"
    );
    expect(
      accessibility.announcements.onDragEnd({
        active: { id: section.id },
        over: { id: section.id }
      })
    ).toBe("نُقل واجهة الرئيسية — عرض الجهاز إلى الموضع ١.");
  });

  it("resets only the selected draft and keeps preview-only fields out of save values", () => {
    const customSection: SectionEditorSubject = {
      ...section,
      id: "custom-section",
      rendererKey: "custom_code",
      contentAr: { version: 1, html: "<p>عربي</p>", frameTitle: "محتوى مخصص" },
      contentEn: { version: 1, html: "<p>English</p>", frameTitle: "Custom content" },
      config: {
        version: 1,
        css: "p { color: red; }",
        javascript: "console.log('preview')",
        javascriptEnabled: true,
        frame: { layout: "contained", minHeight: 160, fallbackHeight: 480, maxHeight: 2400 }
      }
    };
    const value = editorValueFor(customSection);
    const current = {
      drafts: { [customSection.id]: value, other: editorValueFor(section) },
      sections: [customSection, section],
      selectedId: customSection.id
    };

    expect(withoutSectionDraft(current, customSection.id).drafts).toEqual({
      other: editorValueFor(section)
    });
    expect(value).toEqual({
      config: customSection.config,
      contentAr: customSection.contentAr,
      contentEn: customSection.contentEn,
      status: customSection.status
    });
    expect(value).not.toHaveProperty("instanceToken");
    expect(value).not.toHaveProperty("executeJavaScript");
    expect(value).not.toHaveProperty("diagnostics");
  });

  it("reports every drafted Section and clears only a successfully saved or reset source", () => {
    const secondSection = {
      ...section,
      id: "section-2",
      blockNameAr: "الأسعار",
      blockNameEn: "Pricing"
    };
    const drafts = {
      [section.id]: editorValueFor(section),
      [secondSection.id]: editorValueFor(secondSection)
    };

    expect(dirtySectionSources([section, secondSection], drafts, "en")).toEqual([
      { dirty: true, id: `section:${section.id}`, label: section.blockNameEn },
      { dirty: true, id: `section:${secondSection.id}`, label: secondSection.blockNameEn }
    ]);
    expect(
      dirtySectionSources(
        [section, secondSection],
        withoutSectionDraft(
          { drafts, sections: [section, secondSection], selectedId: section.id },
          section.id
        ).drafts,
        "en"
      )
    ).toEqual([{ dirty: true, id: `section:${secondSection.id}`, label: "Pricing" }]);
  });

  it("clears a Section draft when every edited value returns to its saved baseline", () => {
    const changed = {
      ...editorValueFor(section),
      contentEn: { title: "Changed title" }
    };
    const current = withSectionDraft(
      { drafts: {}, sections: [section], selectedId: section.id },
      section,
      changed
    );

    expect(current.drafts).toEqual({ [section.id]: changed });
    expect(withSectionDraft(current, section, editorValueFor(section)).drafts).toEqual({});
  });

  it("does not report equivalent dirty-source snapshots more than once", () => {
    const source = { dirty: true, id: `section:${section.id}`, label: section.blockNameEn };

    expect(sameDirtySectionSources([source], [{ ...source }])).toBe(true);
    expect(sameDirtySectionSources([source], [{ ...source, label: "Changed label" }])).toBe(false);
  });

  it("shows localized issue counts on Section rows and does not own beforeunload", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <SectionList
          blockOptions={[]}
          busyId=""
          capabilities={templateCapabilities}
          dirtyIds={new Set()}
          issueCounts={new Map([[section.id, 2]])}
          onDelete={vi.fn()}
          onDuplicate={vi.fn()}
          onOpen={vi.fn()}
          onReorder={vi.fn()}
          onVisibilityChange={vi.fn()}
          sections={[section]}
          selectedId={section.id}
        />
      </AdminI18nTestProvider>
    );
    const source = readFileSync(new URL("./composition-editor.tsx", import.meta.url), "utf8");

    expect(markup).toContain("2 issues need attention");
    expect(source).not.toContain('addEventListener("beforeunload"');
  });
});

function buttonMarkup(markup: string, label: string, position: "first" | "last" = "first"): string {
  const matches = markup.match(new RegExp(`<button[^>]*aria-label="${label}"[^>]*>`, "g")) ?? [];
  return position === "last" ? (matches.at(-1) ?? "") : (matches[0] ?? "");
}
