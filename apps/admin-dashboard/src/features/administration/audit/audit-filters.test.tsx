import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { AdminI18nTestProvider } from "../../../i18n/test-utils";
import { AuditFilters } from "./audit-filters";

const query = {
  actorId: "",
  action: "",
  entityType: "",
  entityId: "",
  from: "",
  to: "",
  page: 1,
  pageSize: 20 as const,
  detail: ""
};

describe("Audit filters", () => {
  it("uses the full localized audit entity taxonomy", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <AuditFilters onChange={vi.fn()} query={query} />
      </AdminI18nTestProvider>
    );

    expect(markup).toContain('<option value="Page">الصفحة</option>');
    expect(markup).toContain('<option value="PopupCampaign">حملة النافذة المنبثقة</option>');
    expect(markup).toContain('<option value="MediaFolder">مجلد الوسائط</option>');
    expect(markup).not.toContain('value="CmsPage"');
  });
});
