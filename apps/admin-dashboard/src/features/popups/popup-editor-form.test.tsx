import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("../../components/media/media-picker", () => ({
  MediaPicker: ({ controls }: { controls: ReactNode }) => (
    <div data-media-control="">{controls}</div>
  )
}));

import { AdminI18nTestProvider } from "../../i18n/test-utils";
import { PopupEditorForm } from "./popup-editor-form";
import { createEmptyPopupForm } from "./popup-editor-state";

describe("PopupEditorForm", () => {
  it.each(["media", "action"] as const)("keeps the restricted %s picker unmounted", (section) => {
    const form = createEmptyPopupForm();
    form.sharedMediaId = "stored-image";
    form.destination.externalLinkKey = "free_trial";
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <PopupEditorForm
          access={{ media: false, links: false, settings: false }}
          disabled={false}
          isWorking={false}
          language="en"
          onChange={vi.fn()}
          onLanguageChange={vi.fn()}
          onSectionChange={vi.fn()}
          options={{ pages: [], externalLinks: [] }}
          section={section}
          value={form}
        />
      </AdminI18nTestProvider>
    );
    expect(markup).toContain("read access is required");
    expect(markup).not.toContain("cms-destination-picker");
    expect(markup).not.toContain("stored-image");
  });
  it("renders the exact offer inspector order without global fields or a save button", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <PopupEditorForm
          disabled={false}
          isWorking={false}
          language="en"
          onChange={vi.fn()}
          onLanguageChange={vi.fn()}
          onSectionChange={vi.fn()}
          options={{ pages: [], externalLinks: [] }}
          section="content"
          value={createEmptyPopupForm()}
        />
      </AdminI18nTestProvider>
    );
    const labels = ["Content", "Benefits", "Primary action"];
    expect(markup).not.toContain('id="popup-tab-media"');
    expect(markup).toContain('id="popup-shared-media"');
    let cursor = -1;
    for (const label of labels) {
      const index = markup.indexOf(label);
      expect(index).toBeGreaterThan(cursor);
      cursor = index;
    }
    expect(markup).not.toContain("Overview");
    expect(markup).not.toContain("Display");
    expect(markup).not.toContain("Targeting");
    expect(markup).not.toContain("Internal name");
    expect(markup).not.toContain("Save popup");
    expect(markup).not.toContain("<form");
    expect(markup).toContain('id="popup-headline-en"');
  });

  it("shows contact-specific sections and excludes offer actions", () => {
    const markup = renderToStaticMarkup(
      <PopupEditorForm
        disabled={false}
        isWorking={false}
        language="ar"
        onChange={vi.fn()}
        onLanguageChange={vi.fn()}
        onSectionChange={vi.fn()}
        options={{ pages: [], externalLinks: [] }}
        section="lead-form"
        value={createEmptyPopupForm("CONTACT_FORM")}
      />
    );
    expect(markup).toContain("Lead form");
    expect(markup).not.toContain("Benefits");
    expect(markup).not.toContain("Primary action");
    expect(markup.match(/localized-field-frame/g)?.length).toBe(19);
    expect(markup).toContain('id="popup-lead-firstName-ar"');
  });

  it("keeps benefits separate from offer content", () => {
    const markup = renderToStaticMarkup(
      <PopupEditorForm
        disabled={false}
        isWorking={false}
        language="en"
        onChange={vi.fn()}
        onLanguageChange={vi.fn()}
        onSectionChange={vi.fn()}
        options={{ pages: [], externalLinks: [] }}
        section="benefits"
        value={{
          ...createEmptyPopupForm(),
          benefits: [{ id: "benefit-1", ar: "ميزة", en: "Benefit" }]
        }}
      />
    );

    expect(markup).toContain("Add benefit");
    expect(markup).toContain('id="popup-benefit-0-en"');
    expect(markup).toContain('data-history-item="popup-benefit:benefit-1"');
    expect(markup).not.toContain("Headline");
  });

  it("renders professional Arabic editor copy with Arabic-authored fields RTL", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <PopupEditorForm
          disabled={false}
          isWorking={false}
          language="ar"
          onChange={vi.fn()}
          onLanguageChange={vi.fn()}
          onSectionChange={vi.fn()}
          options={{ pages: [], externalLinks: [] }}
          section="content"
          value={createEmptyPopupForm()}
        />
      </AdminI18nTestProvider>
    );

    expect(markup).toContain("المحتوى");
    expect(markup).toContain("الوسائط");
    expect(markup).toContain('aria-label="العنوان الرئيسي باللغة العربية" dir="rtl"');
    expect(markup).not.toContain("إعدادات الظهور");
    expect(markup).not.toContain("الاسم الداخلي");
    expect(markup).not.toContain("حفظ النافذة المنبثقة");
    expect(markup).not.toContain("Invalid popup campaign");
  });

  it("marks a hidden localized issue while keeping the visible language active", () => {
    const markup = renderToStaticMarkup(
      <PopupEditorForm
        disabled={false}
        issues={[
          {
            code: "REQUIRED",
            fieldId: "popup-headline",
            fieldPath: "contentAr.headline",
            label: "Arabic headline",
            language: "ar",
            message: "Enter a headline.",
            panel: "content",
            section: "content"
          }
        ]}
        isWorking={false}
        language="en"
        onChange={vi.fn()}
        onLanguageChange={vi.fn()}
        onSectionChange={vi.fn()}
        options={{ pages: [], externalLinks: [] }}
        section="content"
        value={createEmptyPopupForm()}
      />
    );

    expect(markup).toContain('data-other-language-error="true"');
    expect(markup).not.toContain('aria-invalid="true"');
  });
});
