import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import type { CmsPage } from "../../lib/types";
import { AdminI18nTestProvider } from "../../i18n/test-utils";
import { PagesTable } from "./pages-table";

function page(compositionMode: "TEMPLATE" | "CUSTOM"): CmsPage {
  return {
    id: `page-${compositionMode}`,
    titleAr: "صفحة",
    titleEn: "Page",
    slugAr: "صفحة",
    slugEn: "page",
    purpose: "STANDARD",
    sourceTemplateId: "template-1",
    sourceTemplate: {
      id: "template-1",
      key: "standard",
      nameAr: "قياسي",
      nameEn: "Standard",
      status: "ACTIVE"
    },
    compositionMode,
    status: "DRAFT",
    indexable: true,
    ordering: 0,
    createdAt: "2026-08-28T08:00:00.000Z",
    updatedAt: "2026-08-28T08:00:00.000Z"
  };
}

describe("PagesTable composition lineage", () => {
  it.each(["features", "blogs"] as const)("shows editorial taxonomy in the %s list", (scope) => {
    const category = { id: "category", nameEn: "Productivity", nameAr: "الإنتاجية" };
    const row: CmsPage =
      scope === "features"
        ? { ...page("TEMPLATE"), purpose: "FEATURE_DETAIL", feature: { category } }
        : {
            ...page("TEMPLATE"),
            purpose: "BLOG_POST",
            blogPost: {
              category,
              tags: [{ tag: { id: "tag", nameAr: "المتابعة", nameEn: "Follow-up" } }]
            }
          };
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <PagesTable
          busyIds={new Set()}
          defaultLanguage="en"
          isLoading={false}
          onPageChange={vi.fn()}
          onPageSizeChange={vi.fn()}
          onPublish={vi.fn()}
          onSelectionChange={vi.fn()}
          onTaxonomyFilter={vi.fn()}
          onUnpublish={vi.fn()}
          pages={[row]}
          pagination={{
            page: 1,
            pageSize: 20,
            totalItems: 1,
            totalPages: 1,
            hasPreviousPage: false,
            hasNextPage: false
          }}
          publicSiteUrl={null}
          scope={scope}
          selectedIds={new Set()}
        />
      </AdminI18nTestProvider>
    );
    expect(markup).toContain('data-column="category"');
    expect(markup).toContain(">Productivity<");
    expect(markup).toContain(">الإنتاجية<");
    expect(markup).toContain('aria-label="Filter by category Productivity"');
    expect(markup).not.toContain('data-column="template"');
    expect(markup).not.toContain('data-column="parent"');
    if (scope === "blogs") {
      expect(markup).toContain('data-column="tags"');
      expect(markup).toContain(">Follow-up<");
      expect(markup).toContain('aria-label="Filter by tag Follow-up"');
    } else {
      expect(markup).not.toContain('data-column="tags"');
    }
  });

  it("shows Template name or Custom based-on semantics", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <PagesTable
          busyIds={new Set()}
          isLoading={false}
          onPageChange={vi.fn()}
          onPageSizeChange={vi.fn()}
          onPublish={vi.fn()}
          onSelectionChange={vi.fn()}
          onUnpublish={vi.fn()}
          pages={[page("TEMPLATE"), page("CUSTOM")]}
          pagination={{
            page: 1,
            pageSize: 20,
            totalItems: 2,
            totalPages: 1,
            hasPreviousPage: false,
            hasNextPage: false
          }}
          selectedIds={new Set()}
          publicSiteUrl="https://taskedin.test"
          defaultLanguage="en"
        />
      </AdminI18nTestProvider>
    );

    expect(markup).toContain(">Standard<");
    expect(markup).toContain("Custom — based on Standard");

    const pageHeader = markup.indexOf(">Page<");
    const slugHeader = markup.indexOf(">Slug<");
    const templateHeader = markup.indexOf(">Template<");
    expect(pageHeader).toBeGreaterThan(-1);
    expect(slugHeader).toBeGreaterThan(pageHeader);
    expect(templateHeader).toBeGreaterThan(slugHeader);
    expect(markup.indexOf('aria-label="Edit Page"')).toBeLessThan(
      markup.indexOf('aria-label="More actions for Page"')
    );
  });

  it("localizes columns, lineage, status, actions, and number formatting in Arabic", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <PagesTable
          busyIds={new Set()}
          defaultLanguage="ar"
          isLoading={false}
          onPageChange={vi.fn()}
          onPageSizeChange={vi.fn()}
          onPublish={vi.fn()}
          onSelectionChange={vi.fn()}
          onUnpublish={vi.fn()}
          pages={[page("CUSTOM")]}
          pagination={{
            page: 1,
            pageSize: 20,
            totalItems: 1,
            totalPages: 1,
            hasPreviousPage: false,
            hasNextPage: false
          }}
          publicSiteUrl="https://taskedin.test"
          selectedIds={new Set()}
        />
      </AdminI18nTestProvider>
    );

    expect(markup).toContain(">الصفحة<");
    expect(markup).toContain(">المعرّف النصي<");
    expect(markup).toContain("مخصص — مستند إلى قياسي");
    expect(markup).toContain(">مسودة<");
    expect(markup).toContain('aria-label="تعديل الصفحة: صفحة"');
    expect(markup).toContain('aria-label="مزيد من الإجراءات للصفحة: صفحة"');
    expect(markup).toContain('<strong lang="ar">صفحة</strong><span lang="en">Page</span>');
    expect(markup).toContain('dir="ltr">/صفحة</bdi></code>');
    expect(markup).toContain("١–١ من ١");
  });
});
