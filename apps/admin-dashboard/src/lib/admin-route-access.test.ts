import { describe, expect, it } from "vitest";
import type { AuthenticatedStaff } from "./types";
import { canOpenAdminRoute } from "./admin-route-access";

const allowed = (path: string, ...permissions: string[]) =>
  canOpenAdminRoute({ permissions, roles: [] } as unknown as AuthenticatedStaff, path);
describe("route permissions", () => {
  it.each([
    ["/popups", "pages.read", "popups.read"],
    ["/popups/leads", "forms.read", "popup_leads.read"],
    ["/pricing/quote-requests", "forms.read", "quotes.read"],
    ["/forms/requests", "odoo.read", "forms.read"],
    ["/forms/request-types", "odoo.read", "forms.read"],
    ["/forms/odoo", "forms.read", "odoo.read"],
    ["/forms/odoo/settings", "forms.read", "odoo.read"],
    ["/odoo/logs", "forms.read", "odoo.read"],
    ["/administration/staff", "roles.read", "staff.read"],
    ["/administration/audit-trail", "staff.read", "audit.read"]
  ])("requires dedicated access to %s", (path, unrelated, key) => {
    expect(allowed(path, unrelated)).toBe(false);
    expect(allowed(path, key)).toBe(true);
  });
  it("hides management screens from viewers", () => {
    expect(allowed("/pages/blocks/id", "blocks.read")).toBe(false);
    expect(allowed("/pages/blocks/id/preview", "blocks.read")).toBe(true);
    expect(allowed("/pages/templates/new", "templates.read")).toBe(false);
    expect(allowed("/blogs/post", "blog.read", "pages.read")).toBe(false);
    expect(allowed("/features/page", "features.read", "pages.read")).toBe(false);
    expect(allowed("/forms/export", "forms.read")).toBe(false);
    expect(allowed("/forms/export", "forms.read", "forms.export")).toBe(true);
    expect(allowed("/system/logs", "system.read")).toBe(false);
  });
});
