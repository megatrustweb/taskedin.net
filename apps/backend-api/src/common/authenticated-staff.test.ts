import { describe, expect, it } from "vitest";
import { toAuthenticatedStaff } from "./authenticated-staff.js";

describe("toAuthenticatedStaff", () => {
  it("projects one consistent login and /auth/me staff contract", () => {
    expect(
      toAuthenticatedStaff({
        id: "staff-1",
        email: "admin@example.test",
        displayName: "Admin User",
        status: "ACTIVE",
        lastLoginAt: new Date("2026-08-04T10:00:00.000Z"),
        version: 3,
        role: {
          id: "role-1",
          key: "super_admin",
          nameAr: "مدير عام",
          nameEn: "Super Admin",
          permissions: [
            { permission: { key: "pages.read" } },
            { permission: { key: "pages.read" } },
            { permission: { key: "legacy.unknown" } }
          ]
        }
      })
    ).toEqual({
      id: "staff-1",
      email: "admin@example.test",
      displayName: "Admin User",
      status: "ACTIVE",
      lastLoginAt: "2026-08-04T10:00:00.000Z",
      role: {
        id: "role-1",
        key: "super_admin",
        nameAr: "مدير عام",
        nameEn: "Super Admin"
      },
      roles: [{ id: "role-1", key: "super_admin", nameAr: "مدير عام", nameEn: "Super Admin" }],
      permissions: ["pages.read"],
      version: 3
    });
  });
});
