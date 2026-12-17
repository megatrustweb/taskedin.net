import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("PopupLeadsPage orchestration", () => {
  it("keeps search in memory and exposes safe list controls", () => {
    const source = readFileSync(new URL("./popup-leads-page.tsx", import.meta.url), "utf8");
    expect(source).toContain("AdminFilterBar");
    expect(source).toContain("AdminFilterSearch");
    expect(source).toContain("searchDraft");
    expect(source).toContain("committedSearch");
    expect(source).toMatch(/api\.popupLeads\s*\.search/);
    expect(source).toContain("q: committedSearch");
    expect(source).toContain("campaignOptions");
    expect(source).toContain('hasPermission(staff, "popup_leads.read")');
    expect(source).not.toMatch(/selectedIds|BulkActionBar|Export leads|Delete lead|Odoo sync/i);
    expect(source).not.toContain("q: searchDraft");
  });

  it("provides deterministic refresh, loading, empty, and safe error states", () => {
    const source = readFileSync(new URL("./popup-leads-page.tsx", import.meta.url), "utf8");
    expect(source).toContain("setRefresh");
    expect(source).toContain("shouldShowInitialAdminListSkeleton");
    expect(source).toContain("ErrorState");
    expect(source).toContain('t("popupLeads.errors.loadList")');
  });
});
