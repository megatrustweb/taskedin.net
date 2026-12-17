import { describe, expect, it } from "vitest";
import {
  getStaffInitials,
  normalizeAuthenticatedStaff,
  normalizeLoginResponse,
  resolveStaffDisplayName
} from "./authenticated-staff.ts";

describe("authenticated staff normalization", () => {
  it("normalizes the legacy /auth/me identity without crashing the admin shell", () => {
    expect(
      normalizeAuthenticatedStaff({
        id: "staff-1",
        email: "local.super-admin@example.test",
        roles: ["super_admin"],
        permissions: ["pages.read"]
      })
    ).toEqual({
      id: "staff-1",
      email: "local.super-admin@example.test",
      displayName: "Local Super Admin",
      status: "ACTIVE",
      lastLoginAt: null,
      role: { key: "super_admin" },
      roles: [{ key: "super_admin" }],
      permissions: ["pages.read"],
      version: 1
    });
  });

  it("keeps the complete profile contract returned by the backend", () => {
    const staff = normalizeAuthenticatedStaff({
      id: "staff-1",
      email: "admin@example.test",
      displayName: "Admin User",
      status: "ACTIVE",
      lastLoginAt: "2026-08-04T10:00:00.000Z",
      roles: [{ key: "super_admin", nameAr: "مدير عام", nameEn: "Super Admin" }],
      permissions: ["pages.read"]
    });

    expect(staff.displayName).toBe("Admin User");
    expect(staff.role?.nameEn).toBe("Super Admin");
    expect(staff.roles[0]?.nameEn).toBe("Super Admin");
    expect(staff.version).toBe(1);
  });

  it("uses a safe identity fallback for display text and initials", () => {
    const identity = { displayName: undefined, email: "admin.user@example.test" };
    expect(resolveStaffDisplayName(identity)).toBe("Admin User");
    expect(getStaffInitials(identity)).toBe("AU");
  });

  it("normalizes a cookie-backed login and rejects responses without an expiry", () => {
    expect(
      normalizeLoginResponse({
        sessionExpiresAt: "2026-09-12T10:00:00.000Z",
        staff: { id: "staff-1", email: "admin@example.test", roles: [], permissions: [] }
      }).staff.displayName
    ).toBe("Admin");

    expect(() => normalizeLoginResponse({ staff: {} })).toThrow("Invalid login response.");
  });
});
