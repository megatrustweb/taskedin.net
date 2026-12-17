import { describe, expect, it } from "vitest";
import { canAccessSidebarItem, hasAnyPermission, hasPermission, hasRole } from "./rbac";
import type { AuthenticatedStaff } from "./types";

const staff: AuthenticatedStaff = {
  id: "staff-1",
  email: "editor@example.test",
  displayName: "Editor",
  status: "ACTIVE",
  role: { key: "content_editor" },
  roles: [{ key: "content_editor" }],
  permissions: ["pages.read", "pages.write", "media.read"],
  version: 1
};

describe("RBAC helpers", () => {
  it("checks exact permissions", () => {
    expect(hasPermission(staff, "pages.read")).toBe(true);
    expect(hasPermission(staff, "settings.write")).toBe(false);
  });

  it("checks any permission", () => {
    expect(hasAnyPermission(staff, ["settings.write", "media.read"])).toBe(true);
    expect(hasAnyPermission(staff, ["settings.write"])).toBe(false);
  });

  it("checks roles and sidebar access", () => {
    expect(hasRole(staff, "content_editor")).toBe(true);
    expect(canAccessSidebarItem(staff, { permissions: ["pages.read"] })).toBe(true);
    expect(canAccessSidebarItem(staff, { permissions: ["staff.manage"] })).toBe(false);
    expect(canAccessSidebarItem(staff, { disabled: true })).toBe(false);
  });

  it("checks newly enabled Phase 3B sidebar permissions", () => {
    const phase3bStaff: AuthenticatedStaff = {
      ...staff,
      permissions: [
        "features.read",
        "blog.read",
        "pricing.read",
        "forms.read",
        "odoo.read",
        "navigation.read",
        "staff.read",
        "roles.read",
        "audit.read"
      ]
    };
    expect(canAccessSidebarItem(phase3bStaff, { permissions: ["features.read"] })).toBe(true);
    expect(canAccessSidebarItem(phase3bStaff, { permissions: ["odoo.read"] })).toBe(true);
    expect(canAccessSidebarItem(phase3bStaff, { permissions: ["pricing.write"] })).toBe(false);
  });
});
