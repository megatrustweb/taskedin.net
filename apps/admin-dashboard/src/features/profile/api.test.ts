import { describe, expect, it, vi } from "vitest";

import { createProfileApi } from "./api";

const staff = {
  id: "44444444-4444-4444-8444-444444444444",
  email: "admin@example.test",
  displayName: "Admin User",
  status: "ACTIVE",
  lastLoginAt: null,
  role: { key: "super_admin", nameAr: "مسؤول عام", nameEn: "Super Admin" },
  roles: [{ key: "super_admin", nameAr: "مسؤول عام", nameEn: "Super Admin" }],
  permissions: ["roles.read"],
  version: 4
} as const;

describe("Profile API", () => {
  it("normalizes profile updates and rotated password sessions", async () => {
    const transport = {
      patch: vi.fn().mockResolvedValue({ ...staff, displayName: "Updated Admin", version: 5 }),
      post: vi.fn().mockResolvedValue({
        sessionExpiresAt: "2026-10-02T00:00:00.000Z",
        staff: { ...staff, version: 5 }
      })
    };
    const api = createProfileApi(transport);

    await expect(
      api.updateProfile({ displayName: " Updated   Admin ", expectedVersion: 4 })
    ).resolves.toMatchObject({ displayName: "Updated Admin", version: 5 });
    await expect(
      api.changePassword({ currentPassword: "current-password", newPassword: "new-password-123" })
    ).resolves.toMatchObject({ staff: { id: staff.id } });
    expect(transport.patch).toHaveBeenCalledWith("/auth/profile", {
      displayName: "Updated Admin",
      expectedVersion: 4
    });
    expect(transport.post).toHaveBeenCalledWith("/auth/change-password", {
      currentPassword: "current-password",
      newPassword: "new-password-123"
    });
  });
});
