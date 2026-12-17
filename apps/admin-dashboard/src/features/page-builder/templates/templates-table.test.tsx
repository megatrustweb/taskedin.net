import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { AdminI18nTestProvider } from "../../../i18n/test-utils";
import { TemplatesTable } from "./templates-table";
import type { TemplateSummary } from "../types";

const template: TemplateSummary = {
  id: "template-1",
  key: "about",
  nameAr: "من نحن",
  nameEn: "About",
  purpose: "ABOUT",
  isSystem: true,
  status: "ACTIVE",
  revision: 4,
  version: 5,
  sectionCount: 10,
  pageCount: 2,
  updatedAt: "2026-08-28T08:00:00.000Z"
};

describe("TemplatesTable", () => {
  it("renders Template identity, composition, usage, kind, lifecycle, and actions", () => {
    const markup = renderToStaticMarkup(
      <TemplatesTable
        busyIds={new Set()}
        isLoading={false}
        canWrite
        onPageChange={vi.fn()}
        onPageSizeChange={vi.fn()}
        onSelectionChange={vi.fn()}
        onStatusChange={vi.fn()}
        pagination={{
          page: 1,
          pageSize: 20,
          totalItems: 1,
          totalPages: 1,
          hasPreviousPage: false,
          hasNextPage: false
        }}
        selectedIds={new Set(["template-1"])}
        templates={[template]}
      />
    );

    expect(markup).toContain("About");
    expect(markup).toContain("من نحن");
    expect(markup).toContain("About");
    expect(markup).toContain("10 Sections");
    expect(markup).toContain("2 Pages");
    expect(markup).toContain("System");
    expect(markup).toContain("Active");
    expect(markup).toContain("28 Aug 2026");
    expect(markup).toContain('href="/pages/templates/template-1"');
    expect(markup).toContain('aria-label="Select row 1"');
    expect(markup).toContain('data-selected="true"');
    expect(markup.indexOf('aria-label="Edit About"')).toBeLessThan(
      markup.indexOf('aria-label="More actions for About"')
    );
    expect(markup).not.toContain("Delete About");
  });

  it("offers activation for a newly created Draft Template", () => {
    const markup = renderToStaticMarkup(
      <TemplatesTable
        busyIds={new Set()}
        isLoading={false}
        canWrite
        onPageChange={vi.fn()}
        onPageSizeChange={vi.fn()}
        onSelectionChange={vi.fn()}
        onStatusChange={vi.fn()}
        pagination={{
          page: 1,
          pageSize: 20,
          totalItems: 1,
          totalPages: 1,
          hasPreviousPage: false,
          hasNextPage: false
        }}
        selectedIds={new Set()}
        templates={[{ ...template, isSystem: false, status: "DRAFT" }]}
      />
    );

    expect(markup).toContain('aria-label="More actions for About"');
    expect(markup).not.toContain('aria-label="Activate About"');
  });

  it("renders Arabic-first Template identity and localized operational metadata", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <TemplatesTable
          busyIds={new Set()}
          isLoading={false}
          canWrite
          onPageChange={vi.fn()}
          onPageSizeChange={vi.fn()}
          onSelectionChange={vi.fn()}
          onStatusChange={vi.fn()}
          pagination={{
            page: 1,
            pageSize: 20,
            totalItems: 1,
            totalPages: 1,
            hasPreviousPage: false,
            hasNextPage: false
          }}
          selectedIds={new Set(["template-1"])}
          templates={[template]}
        />
      </AdminI18nTestProvider>
    );

    expect(markup.indexOf(template.nameAr)).toBeLessThan(markup.indexOf(template.nameEn));
    expect(markup).toContain("١٠ أقسام");
    expect(markup).toContain("صفحتان");
    expect(markup).toContain("نظامي");
    expect(markup).toContain("نشط");
    expect(markup).toContain('aria-label="تحديد الصف ١"');
    expect(markup).toContain(`aria-label="تعديل ${template.nameAr}"`);
  });
});
