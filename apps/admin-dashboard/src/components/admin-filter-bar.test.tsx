import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AdminI18nTestProvider } from "../i18n/test-utils";

import { AdminFilterBar, AdminFilterSearch } from "./admin-filter-bar";

describe("AdminFilterBar", () => {
  it("keeps the Search label accessible without rendering a visible title", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <AdminFilterBar
          hasActiveFilters
          onClear={vi.fn()}
          trailingActions={<button type="button">Grid view</button>}
        >
          <AdminFilterSearch
            onChange={vi.fn()}
            onClear={vi.fn()}
            placeholder="Search records"
            value="task"
          />
        </AdminFilterBar>
      </AdminI18nTestProvider>
    );

    expect(markup).toContain('role="searchbox"');
    expect(markup).toContain('type="text"');
    expect(markup).not.toContain('type="search"');
    expect(markup).toContain('<span class="sr-only">Search</span>');
    expect(markup).not.toContain(">Search</label>");
    expect(markup.match(/aria-label="Clear search"/g)).toHaveLength(1);
    expect(markup.match(/aria-label="Clear filters"/g)).toHaveLength(1);
    expect(markup).toContain('class="admin-filter-bar__clear"');
    expect(markup).toContain('data-testid="filter-action-clear"');
    expect(markup).toContain('data-testid="filter-action-view"');
    expect(markup.indexOf('data-testid="filter-action-clear"')).toBeLessThan(
      markup.indexOf('data-testid="filter-action-view"')
    );
  });

  it("omits clear controls when search and filters are empty", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <AdminFilterBar hasActiveFilters={false} onClear={vi.fn()}>
          <AdminFilterSearch
            onChange={vi.fn()}
            onClear={vi.fn()}
            placeholder="Search records"
            value=""
          />
        </AdminFilterBar>
      </AdminI18nTestProvider>
    );

    expect(markup).not.toContain('aria-label="Clear search"');
    expect(markup).not.toContain('aria-label="Clear filters"');
    expect(markup).not.toContain('data-testid="filter-action-clear"');
  });

  it("localizes the shared filter controls in Arabic", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <AdminFilterBar hasActiveFilters onClear={vi.fn()}>
          <AdminFilterSearch
            onChange={vi.fn()}
            onClear={vi.fn()}
            placeholder="ابحث في السجلات"
            value="تاسكدين"
          />
        </AdminFilterBar>
      </AdminI18nTestProvider>
    );
    expect(markup).toContain('aria-label="البحث والفلاتر"');
    expect(markup).toContain('aria-label="مسح البحث"');
    expect(markup).toContain('aria-label="مسح الفلاتر"');
    expect(markup).toContain("تطبيق البحث");
  });
});
