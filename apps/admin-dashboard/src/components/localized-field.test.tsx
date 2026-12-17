import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AdminI18nTestProvider } from "../i18n/test-utils";

import {
  activateLocalizedFieldTarget,
  LocalizedField,
  LocalizedLanguageSelect,
  nextLocalizedFieldLanguage
} from "./localized-field";

describe("LocalizedField", () => {
  it("indicates an Arabic error while the English field remains visible", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <LocalizedField
          errors={{ ar: "Enter the Arabic title." }}
          id="page-title"
          label="Title"
          language="en"
          onChange={vi.fn()}
          value={{ ar: "", en: "Independent English title" }}
        />
      </AdminI18nTestProvider>
    );

    expect(markup).toContain('id="page-title-en"');
    expect(markup).toContain('value="Independent English title"');
    expect(markup).toContain('data-other-language-error="true"');
    expect(markup).toContain('aria-label="Issue in Arabic"');
    expect(markup).not.toContain('aria-invalid="true"');
  });

  it("uses the active language error for accessible help", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <LocalizedField
          errors={{ ar: "Enter the Arabic title.", en: "Enter the English title." }}
          id="page-title"
          label="Title"
          language="ar"
          onChange={vi.fn()}
          value={{ ar: "", en: "" }}
        />
      </AdminI18nTestProvider>
    );

    expect(markup).toContain('id="page-title-ar"');
    expect(markup).toContain('aria-describedby="page-title-ar-error"');
    expect(markup).toContain('aria-invalid="true"');
    expect(markup).toContain('id="page-title-ar-error"');
    expect(markup).toContain("Enter the Arabic title.");
  });

  it("switches, mounts, focuses, and highlights either requested language in one activation", async () => {
    const attributes = new Map<string, string>();
    const arabicControl = {
      focus: vi.fn(),
      scrollIntoView: vi.fn(),
      setAttribute: vi.fn((name: string, value: string) => attributes.set(name, value))
    };
    const englishControl = {
      focus: vi.fn(),
      scrollIntoView: vi.fn(),
      setAttribute: vi.fn()
    };
    const onLanguageChange = vi.fn();
    const controls = new Map<string, typeof arabicControl | typeof englishControl>();

    await expect(
      activateLocalizedFieldTarget({
        baseId: "page-title",
        currentLanguage: "en",
        language: "ar",
        onLanguageChange,
        resolveControl: (id) => controls.get(id) as never,
        waitForMount: async () => {
          controls.set("page-title-ar", arabicControl);
        }
      })
    ).resolves.toBe(true);

    expect(onLanguageChange).toHaveBeenCalledWith("ar");
    expect(arabicControl.scrollIntoView).toHaveBeenCalledOnce();
    expect(arabicControl.focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(attributes.get("data-editor-error-highlight")).toBe("true");

    controls.set("page-title-en", englishControl);
    await expect(
      activateLocalizedFieldTarget({
        baseId: "page-title",
        currentLanguage: "ar",
        language: "en",
        onLanguageChange,
        resolveControl: (id) => controls.get(id) as never,
        waitForMount: async () => undefined
      })
    ).resolves.toBe(true);
    expect(englishControl.focus).toHaveBeenCalledWith({ preventScroll: true });
  });

  it("renders a direct button for switching the visible language", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <LocalizedField
          label="Title"
          onChange={vi.fn()}
          value={{ ar: "العنوان العربي", en: "English title" }}
        />
      </AdminI18nTestProvider>
    );

    expect(markup).toContain('value="English title"');
    expect(markup).not.toContain("العنوان العربي");
    expect(markup).toContain('type="button"');
    expect(markup).toContain('aria-label="Switch Title to Arabic"');
    expect(markup).toContain('src="/flags/united-kingdom.png"');
    expect(markup).toContain('width="24"');
    expect(markup).toContain('height="16"');
    expect(markup).toContain('class="localized-language-select__code">EN</span>');
    expect(markup).toContain('data-language-segment="centered"');
    expect(markup).not.toContain("🇺🇸");
    expect(markup).not.toContain("<select");
    expect(markup).not.toContain("<option");
    expect(markup).toContain('dir="ltr"');
  });

  it("maps each language to the other language", () => {
    expect(nextLocalizedFieldLanguage("en")).toBe("ar");
    expect(nextLocalizedFieldLanguage("ar")).toBe("en");
  });

  it("combines description formatting and language controls in one editor", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <LocalizedField
          kind="formattedText"
          label="Description"
          onChange={vi.fn()}
          value={{ ar: "وصف", en: "Description" }}
        />
      </AdminI18nTestProvider>
    );

    expect(markup).toContain('aria-label="Description formatting"');
    expect(markup).toContain('aria-label="Bold"');
    expect(markup).toContain('aria-label="Bulleted list"');
    expect(markup).toContain('aria-label="Link"');
    expect(markup).toContain('aria-label="Switch Description to Arabic"');
    expect(markup).toContain('aria-label="Description content"');
  });

  it("uses the local Egypt flag for Arabic", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <LocalizedLanguageSelect language="ar" label="Title" onChange={vi.fn()} />
      </AdminI18nTestProvider>
    );

    expect(markup).toContain('src="/flags/egypt.png"');
    expect(markup).toContain('class="localized-language-select__code">AR</span>');
    expect(markup).toContain('data-language-segment="centered"');
    expect(markup).toContain('aria-label="Switch Title to English"');
    expect(markup).not.toContain("🇪🇬");
  });

  it("keeps an English content field LTR inside the Arabic Admin UI", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <LocalizedField
          label="العنوان"
          onChange={vi.fn()}
          value={{ ar: "العنوان العربي", en: "English title" }}
        />
      </AdminI18nTestProvider>
    );

    expect(markup).toContain('value="English title"');
    expect(markup).toContain('dir="ltr"');
    expect(markup).toContain('aria-label="تغيير العنوان إلى العربية"');
  });

  it("keeps an Arabic content field RTL inside the English Admin UI", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <LocalizedField
          initialLanguage="ar"
          label="Title"
          onChange={vi.fn()}
          value={{ ar: "العنوان العربي", en: "English title" }}
        />
      </AdminI18nTestProvider>
    );

    expect(markup).toContain('value="العنوان العربي"');
    expect(markup).toContain('dir="rtl"');
    expect(markup).toContain('aria-label="Switch Title to English"');
    expect(markup).not.toContain('value="English title"');
  });

  it("localizes formatted-text toolbar actions without changing content direction", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <LocalizedField
          initialLanguage="en"
          kind="formattedText"
          label="الوصف"
          onChange={vi.fn()}
          value={{ ar: "وصف", en: "Description" }}
        />
      </AdminI18nTestProvider>
    );
    expect(markup).toContain('aria-label="تنسيق الوصف"');
    expect(markup).toContain('aria-label="عريض"');
    expect(markup).toContain('aria-label="قائمة نقطية"');
    expect(markup).toContain('dir="ltr"');
  });

  it("keeps a technical Arabic value LTR when requested", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <LocalizedField
          direction="ltr"
          initialLanguage="ar"
          label="المعرّف النصي"
          onChange={vi.fn()}
          value={{ ar: "صفحة-تجريبية", en: "sample-page" }}
        />
      </AdminI18nTestProvider>
    );

    expect(markup).toContain('value="صفحة-تجريبية"');
    expect(markup).toContain('dir="ltr"');
  });

  it("supports a controlled language and stable accessible error target", () => {
    const markup = renderToStaticMarkup(
      <LocalizedField
        error="Enter the Arabic title."
        id="campaign-title"
        label="Title"
        language="ar"
        onChange={vi.fn()}
        onLanguageChange={vi.fn()}
        required
        value={{ ar: "", en: "English title" }}
      />
    );

    expect(markup).toContain('id="campaign-title-ar"');
    expect(markup).toContain('aria-describedby="campaign-title-ar-error"');
    expect(markup).toContain('aria-invalid="true"');
    expect(markup).toContain('id="campaign-title-ar-error"');
    expect(markup).toContain('aria-label="Switch Title to English"');
  });

  it.each(["textarea", "formattedText", "richText"] as const)(
    "forwards stable IDs and errors to the %s input",
    (kind) => {
      const markup = renderToStaticMarkup(
        <LocalizedField
          error="Review this value."
          id="campaign-copy"
          kind={kind}
          label="Copy"
          language="en"
          onChange={vi.fn()}
          onLanguageChange={vi.fn()}
          value={{ ar: "", en: "Copy" }}
        />
      );

      expect(markup).toContain('id="campaign-copy-en"');
      expect(markup).toContain('aria-describedby="campaign-copy-en-error"');
      expect(markup).toContain('id="campaign-copy-en-error"');
    }
  );
});
