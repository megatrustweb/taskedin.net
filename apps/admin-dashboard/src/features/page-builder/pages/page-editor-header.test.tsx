import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { AdminI18nTestProvider } from "../../../i18n/test-utils";
import type { CmsPage } from "../../../lib/types";
import { PageEditorHeader } from "./page-editor-header";

const publishedPage: CmsPage = {
  id: "page-1",
  titleAr: "من نحن",
  titleEn: "About",
  slugAr: "من-نحن",
  slugEn: "about",
  purpose: "STANDARD",
  sourceTemplateId: "template-1",
  compositionMode: "TEMPLATE",
  status: "PUBLISHED",
  indexable: true,
  ordering: 1,
  createdAt: "2026-09-19T08:00:00.000Z",
  updatedAt: "2026-09-19T08:00:00.000Z",
  sourceTemplate: {
    id: "template-1",
    key: "standard",
    nameAr: "قياسي",
    nameEn: "Standard",
    status: "ACTIVE"
  }
};

describe("PageEditorHeader", () => {
  it("keeps published Page identity and actions visible in the normal-flow header", () => {
    const markup = renderToStaticMarkup(
      <PageEditorHeader
        isDirty={false}
        isWorking={false}
        onPublish={vi.fn()}
        onUnpublish={vi.fn()}
        page={publishedPage}
        onPreview={vi.fn()}
      />
    );

    expect(markup).toContain('data-page-editor-header="true"');
    expect(markup).toContain('class="page-editor-header"');
    expect(markup).not.toContain("page-editor-header-spacer");
    expect(markup).not.toContain("is-hidden");
    expect(markup).not.toContain('href="/pages/page-1/preview"');
    expect(markup).toContain('aria-label="Preview Page"');
    expect(markup).toContain('aria-label="Save as draft"');
    expect(markup).toContain('aria-label="Unpublish Page"');
  });

  it("uses Arabic identity and actions in an Arabic Admin session", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <PageEditorHeader
          isDirty={false}
          isWorking={false}
          onPublish={vi.fn()}
          onUnpublish={vi.fn()}
          page={publishedPage}
          onPreview={vi.fn()}
        />
      </AdminI18nTestProvider>
    );

    expect(markup.indexOf(publishedPage.titleAr)).toBeLessThan(
      markup.indexOf(publishedPage.titleEn)
    );
    expect(markup).toContain('aria-label="معاينة الصفحة"');
    expect(markup).toContain('aria-label="حفظ كمسودة"');
    expect(markup).toContain('aria-label="إلغاء نشر الصفحة"');
  });
});
