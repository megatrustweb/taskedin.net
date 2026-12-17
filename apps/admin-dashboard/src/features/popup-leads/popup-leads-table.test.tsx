import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { PopupLeadsTable } from "./popup-leads-table";
import type { PopupLeadRecord } from "./types";

export const popupLeadFixture: PopupLeadRecord = {
  id: "lead-1",
  popupCampaignId: null,
  pageId: null,
  campaignNameAr: "حملة محفوظة",
  campaignNameEn: "Saved campaign",
  campaignPublicRevision: 6,
  pagePath: "/contact",
  language: "EN",
  firstName: "Ada",
  lastName: "Lovelace",
  phone: "+966500000000",
  email: "ada@example.test",
  companyName: "Analytical Engines",
  role: "Founder",
  status: "NEW",
  version: 2,
  createdAt: "2026-09-29T08:00:00.000Z",
  updatedAt: "2026-09-29T09:00:00.000Z"
};

describe("PopupLeadsTable", () => {
  it("renders lead, contact, snapshot source, locale/path, status, date, and view action", () => {
    const markup = renderToStaticMarkup(
      <PopupLeadsTable
        isLoading={false}
        leads={[popupLeadFixture]}
        onPageChange={vi.fn()}
        onPageSizeChange={vi.fn()}
        pagination={{
          page: 1,
          pageSize: 20,
          totalItems: 1,
          totalPages: 1,
          hasPreviousPage: false,
          hasNextPage: false
        }}
      />
    );

    expect(markup).toContain("Ada Lovelace");
    expect(markup).toContain("ada@example.test");
    expect(markup).toContain("Saved campaign");
    expect(markup).toContain("حملة محفوظة");
    expect(markup).toContain("/contact");
    expect(markup).toContain("EN");
    expect(markup).toContain("New");
    expect(markup).toContain('href="/popups/leads/lead-1"');
    expect(markup).not.toContain("Select row");
    expect(markup).not.toMatch(/delete|export|bulk|odoo/i);
  });
});
