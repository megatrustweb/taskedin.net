import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { AdminI18nTestProvider } from "../../i18n/test-utils";
import { PopupsFilters } from "./popups-filters";
import type { PopupsQueryState } from "./popups-query";

const query: PopupsQueryState = {
  direction: "desc",
  page: 1,
  pageSize: 20,
  q: "",
  sort: "updatedAt",
  status: "",
  targetMode: ""
};

describe("PopupsFilters", () => {
  it("renders professional Arabic filter and stable enum labels", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <PopupsFilters
          navigate={vi.fn()}
          onSearchDraftChange={vi.fn()}
          query={query}
          searchDraft=""
        />
      </AdminI18nTestProvider>
    );

    expect(markup).toContain('placeholder="ابحث باسم النافذة المنبثقة"');
    expect(markup).toContain(">جميع الحالات<");
    expect(markup).toContain(">نشط<");
    expect(markup).toContain(">جميع أهداف الظهور<");
    expect(markup).toContain(">صفحات محددة<");
    expect(markup).toContain(">آخر تحديث<");
    expect(markup).toContain(">تنازلي<");
  });
});
