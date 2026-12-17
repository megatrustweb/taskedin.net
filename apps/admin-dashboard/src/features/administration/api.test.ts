import { describe, expect, it, vi } from "vitest";

import { createAdministrationApi } from "./api";

const role = {
  id: "11111111-1111-4111-8111-111111111111",
  key: "content_editor",
  nameAr: "محرر المحتوى",
  nameEn: "Content Editor",
  isSystem: true
} as const;

const staff = {
  id: "22222222-2222-4222-8222-222222222222",
  email: "editor@example.test",
  displayName: "Content Editor",
  status: "ACTIVE",
  role,
  version: 3,
  lastLoginAt: null,
  createdAt: "2026-10-01T00:00:00.000Z",
  updatedAt: "2026-10-01T00:00:00.000Z"
} as const;

describe("Administration Staff API", () => {
  it("parses the Backend's paginated single-role Staff projection", async () => {
    const transport = {
      get: vi.fn().mockResolvedValue({
        items: [staff],
        page: 1,
        pageSize: 20,
        total: 1,
        totalPages: 1
      }),
      post: vi.fn(),
      patch: vi.fn(),
      delete: vi.fn()
    };
    const api = createAdministrationApi(transport);

    await expect(api.listStaff({ page: 1, pageSize: 20 })).resolves.toMatchObject({
      items: [{ role }],
      total: 1
    });
    expect(transport.get).toHaveBeenCalledWith("/staff?page=1&pageSize=20");
  });

  it("rejects unsafe or stale response shapes", async () => {
    const transport = {
      get: vi.fn().mockResolvedValue({ ...staff, passwordHash: "secret" }),
      post: vi.fn(),
      patch: vi.fn(),
      delete: vi.fn()
    };

    await expect(createAdministrationApi(transport).getStaff(staff.id)).rejects.toThrow();
  });

  it("sends one role and expected versions for edits and lifecycle actions", async () => {
    const transport = {
      get: vi.fn(),
      post: vi.fn(),
      patch: vi.fn().mockResolvedValue(staff),
      delete: vi.fn()
    };
    const api = createAdministrationApi(transport);

    await api.updateStaff(staff.id, {
      email: staff.email,
      displayName: staff.displayName,
      roleId: role.id,
      expectedVersion: 3
    });
    await api.changeStaffStatus(staff.id, "disable", 3);

    expect(transport.patch).toHaveBeenNthCalledWith(1, `/staff/${staff.id}`, {
      email: staff.email,
      displayName: staff.displayName,
      roleId: role.id,
      expectedVersion: 3
    });
    expect(transport.patch).toHaveBeenNthCalledWith(2, `/staff/${staff.id}/disable`, {
      expectedVersion: 3
    });
  });
});
