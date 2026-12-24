import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("../media/media-picker", () => ({
  MediaPicker: () => <div>Media picker</div>
}));

import type { TemplateSummary } from "../../features/page-builder/types";
import { AdminI18nTestProvider } from "../../i18n/test-utils";
import { BrandingProvider } from "../shell/branding-context";
import { pageFormIsDirty, PageForm } from "./page-form";
import {
  emptyOpenGraph,
  emptySeo,
  restoreDerivedMetadata,
  type PageFormValue
} from "./page-form-values";

const template: TemplateSummary = {
  id: "template-1",
  key: "standard",
  nameAr: "قياسي",
  nameEn: "Standard",
  purpose: "STANDARD",
  isSystem: true,
  status: "ACTIVE",
  revision: 1,
  version: 1,
  sectionCount: 6,
  pageCount: 0,
  updatedAt: "2026-08-28T08:00:00.000Z"
};

describe("PageForm Template selection", () => {
  it("becomes clean again when metadata is reverted to its saved baseline", () => {
    const baseline: PageFormValue = {
      titleAr: "عنوان",
      titleEn: "Title",
      slugAr: "عنوان",
      slugEn: "title",
      templateId: template.id,
      status: "DRAFT",
      seo: emptySeo,
      openGraph: emptyOpenGraph,
      canonicalUrlAr: "",
      canonicalUrlEn: "",
      indexable: true
    };

    const derived = {
      ...baseline,
      canonicalUrlEn: "/title",
      openGraph: { ...baseline.openGraph, titleEn: "Title", descriptionAr: "وصف" }
    };
    expect(restoreDerivedMetadata(derived, baseline, {})).toEqual(baseline);
    expect(
      restoreDerivedMetadata(derived, baseline, {
        canonicalEn: true,
        ogTitleEn: true,
        ogDescriptionAr: true
      })
    ).toEqual(derived);
    expect(pageFormIsDirty(baseline, baseline)).toBe(false);
    expect(pageFormIsDirty({ ...baseline, titleEn: "Changed" }, baseline)).toBe(true);
    expect(pageFormIsDirty({ ...baseline, titleEn: "Title" }, baseline)).toBe(false);
  });

  it("shows the Template name and section count without implying purpose compatibility", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <PageForm
          onSubmit={vi.fn()}
          pages={[]}
          showStatus={false}
          submitLabel="Create Page"
          templateMode="select"
          templates={[template]}
        />
      </AdminI18nTestProvider>
    );

    expect(markup).toContain("Standard · 6 sections");
    expect(markup).not.toContain("defaultWidgets");
  });

  it("renders source Template and purpose as read-only during metadata editing", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <PageForm
          initial={{ templateId: template.id }}
          onSubmit={vi.fn()}
          pages={[]}
          showSubmitButton={false}
          submitLabel="Save Page"
          templateMode="readonly"
          templates={[template]}
        />
      </AdminI18nTestProvider>
    );

    expect(markup).toContain("Source template");
    expect(markup).toContain("Standard");
    expect(markup).toContain("Standard page");
    expect(markup).not.toContain(">STANDARD<");
    expect(markup).not.toContain("Replace the current sections");
  });

  it("uses professional Arabic labels and keeps technical values LTR", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <PageForm
          initial={{
            canonicalUrlAr: "https://taskedin.com/ar/example",
            slugAr: "مثال",
            templateId: template.id,
            titleAr: "صفحة تجريبية"
          }}
          onSubmit={vi.fn()}
          pages={[]}
          showSubmitButton={false}
          submitLabel="إنشاء الصفحة"
          templateMode="readonly"
          templates={[template]}
        />
      </AdminI18nTestProvider>
    );

    expect(markup).toContain("المعلومات الأساسية");
    expect(markup).toContain("بيانات الظهور في محركات البحث");
    expect(markup).toContain("الحد الأقصى الموصى به: ٦٠ حرفًا");
    expect(markup).toContain("قياسي");
    expect(markup).toContain("صفحة عامة");
    expect(markup).not.toContain(">STANDARD<");
    expect(markup).toContain('aria-label="المعرّف النصي باللغة العربية"');
    expect(markup).toContain('value="مثال"');
    expect(markup).toMatch(/aria-label="المعرّف النصي باللغة العربية" dir="ltr"[^>]*value="مثال"/);
    expect(markup).toMatch(
      /aria-label="الرابط الأساسي \(Canonical\) باللغة العربية" dir="ltr"[^>]*value="https:\/\/taskedin.com\/ar\/example"/
    );
  });
});

describe("Page edit search result", () => {
  function renderPreview(
    locale: "en" | "ar",
    initial: Partial<PageFormValue>,
    purpose: "HOME" | "STANDARD" = "STANDARD",
    branding: { brandNameAr: string; brandNameEn: string } | null = null
  ) {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale={locale}>
        <BrandingProvider value={branding}>
          <PageForm
            pageId="test"
            initial={initial}
            onSubmit={vi.fn()}
            pages={[]}
            siteUrl="https://example.test"
            previewPurpose={purpose}
            showSubmitButton={false}
            submitLabel="Save"
            templateMode="readonly"
            templates={[template]}
          />
        </BrandingProvider>
      </AdminI18nTestProvider>
    );
    return { markup, preview: markup.split("data-search-preview=")[1] };
  }
  it("leaves basic fields open and collapses search and social headings on edit", () => {
    const { markup, preview } = renderPreview("en", {
      titleEn: "Title",
      slugEn: "post",
      seo: { ...emptySeo, metaTitleEn: "SEO title", metaDescriptionEn: "Preview only" }
    });
    expect(markup).toMatch(/id="page-details-form-basic-panel"[^>]*open/);
    expect(markup).not.toMatch(/id="page-details-form-(search|social)-panel"[^>]*open/);
    expect(markup).toMatch(/<\/details><aside[^>]+data-search-preview/);
    expect(preview).toContain("SEO title | تاسكدين - Taskedin");
    expect(preview).toContain("Preview only");
    expect(preview).toContain("https://example.test/en/post");
  });
  it("uses the absolute branded homepage title instead of a page title or suffix", () => {
    const { preview } = renderPreview("ar", { titleAr: "عنوان الصفحة" }, "HOME", {
      brandNameAr: "مثال",
      brandNameEn: "Example"
    });
    expect(preview).toContain("مثال - Example");
    expect(preview).not.toContain("عنوان الصفحة");
    expect(preview).not.toContain(" | ");
  });
  it("previews localized content only and isolates draft HTML, invalid URLs and noindex", () => {
    const { preview } = renderPreview("ar", {
      titleAr: "<script>عنوان</script>",
      titleEn: "English",
      canonicalUrlAr: "javascript:test",
      indexable: false
    });
    expect(preview).toContain('dir="rtl"');
    expect(preview).toContain("&lt;script&gt;عنوان&lt;/script&gt;");
    expect(preview).toContain("مستبعدة من الفهرسة");
    expect(preview).not.toContain("English");
    expect(preview).not.toContain("javascript:");
  });
  it("uses the explicit canonical and skips slugs on home", () => {
    expect(
      renderPreview("en", { canonicalUrlEn: "https://example.test/custom" }).preview
    ).toContain("https://example.test/custom");
    expect(renderPreview("ar", { slugAr: "الرئيسية" }, "HOME").preview).toContain(
      "https://example.test/"
    );
    expect(renderPreview("ar", { slugAr: "الرئيسية" }, "HOME").preview).not.toContain("/الرئيسية");
  });

  it("isolates nested Arabic slugs in the search preview without changing their order", () => {
    const { preview } = renderPreview("ar", {
      canonicalUrlAr: "https://example.test/المميزات/الاجتماعات-والقرارات"
    });
    expect(preview).toContain(
      'https://example.test/<bdi dir="auto">المميزات</bdi>/<bdi dir="auto">الاجتماعات-والقرارات</bdi>'
    );
  });
});
