import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("PopupLeadDetailPage", () => {
  it("shows every lead and source field with snapshot-safe optional links", () => {
    const source = readFileSync(new URL("./popup-lead-detail-page.tsx", import.meta.url), "utf8");
    for (const field of [
      "firstName",
      "lastName",
      "phone",
      "email",
      "companyName",
      "role",
      "campaignNameAr",
      "campaignNameEn",
      "campaignPublicRevision",
      "pagePath",
      "language",
      "createdAt",
      "updatedAt"
    ]) {
      expect(source).toContain(field);
    }
    expect(source).toContain("popupCampaignId ?");
    expect(source).toContain("pageId ?");
  });

  it("supports permission-aware optimistic status updates and conflict recovery only", () => {
    const source = readFileSync(new URL("./popup-lead-detail-page.tsx", import.meta.url), "utf8");
    expect(source).toContain('hasPermission(staff, "popup_leads.write")');
    expect(source).toContain("expectedVersion: lead.version");
    expect(source).toContain("api.popupLeads.updateStatus");
    expect(source).toContain("POPUP_LEAD_CONFLICT");
    expect(source).toContain("api.popupLeads.get");
    expect(source).toContain('t("popupLeads.errors.reloaded")');
    expect(source).not.toMatch(/Delete lead|Export lead|Bulk action|Odoo sync/i);
  });
});
