import { describe, expect, it, vi } from "vitest";

import { createRolesApi } from "./api";

const role = {
  id: "11111111-1111-4111-8111-111111111111",
  key: "reviewer-ab12cd",
  nameAr: "مراجع المحتوى",
  nameEn: "Content Reviewer",
  description: null,
  isSystem: false,
  version: 2,
  permissionKeys: ["roles.read"],
  assignedStaffCount: 1,
  createdAt: "2026-10-01T00:00:00.000Z",
  updatedAt: "2026-10-01T00:00:00.000Z"
} as const;

describe("Roles API", () => {
  it("uses paginated role endpoints and the permission catalogue endpoint", async () => {
    const transport = {
      get: vi
        .fn()
        .mockResolvedValueOnce({ items: [role], page: 1, pageSize: 20, total: 1, totalPages: 1 })
        .mockResolvedValueOnce({
          modules: [],
          integrity: { status: "OK", unknownPermissionKeys: [] }
        }),
      post: vi.fn(),
      patch: vi.fn(),
      delete: vi.fn()
    };
    const api = createRolesApi(transport);

    await expect(
      api.listRoles({ search: "review", kind: "CUSTOM", page: 1, pageSize: 20 })
    ).resolves.toMatchObject({ items: [{ id: role.id }], total: 1 });
    await expect(api.permissionCatalogue()).resolves.toMatchObject({ integrity: { status: "OK" } });
    expect(transport.get).toHaveBeenNthCalledWith(
      1,
      "/roles?search=review&kind=CUSTOM&page=1&pageSize=20"
    );
    expect(transport.get).toHaveBeenNthCalledWith(2, "/permissions/catalog");
  });

  it("sends optimistic versions for update and replacement-aware deletion", async () => {
    const transport = {
      get: vi.fn(),
      post: vi.fn().mockResolvedValueOnce({
        id: role.id,
        key: role.key,
        isSystem: false,
        version: 2,
        assignedStaffCount: 1,
        staff: []
      }),
      patch: vi.fn().mockResolvedValue(role),
      delete: vi.fn().mockResolvedValue({
        id: role.id,
        assignedStaffCount: 1,
        replacementRoleId: "22222222-2222-4222-8222-222222222222"
      })
    };
    const api = createRolesApi(transport);

    await api.updateRole(role.id, {
      nameAr: role.nameAr,
      nameEn: role.nameEn,
      description: null,
      permissionKeys: ["roles.read"],
      expectedVersion: 2
    });
    await api.roleDeletePreview(role.id);
    await api.deleteRole(role.id, {
      expectedVersion: 2,
      replacementRoleId: "22222222-2222-4222-8222-222222222222"
    });

    expect(transport.patch).toHaveBeenCalledWith(
      `/roles/${role.id}`,
      expect.objectContaining({ expectedVersion: 2 })
    );
    expect(transport.post).toHaveBeenCalledWith(`/roles/${role.id}/delete-preview`);
    expect(transport.delete).toHaveBeenCalledWith(`/roles/${role.id}`, {
      expectedVersion: 2,
      replacementRoleId: "22222222-2222-4222-8222-222222222222"
    });
  });

  it("loads every role page for inheritance and safe replacement options", async () => {
    const secondRole = {
      ...role,
      id: "22222222-2222-4222-8222-222222222222",
      key: "publisher-ab12cd",
      nameAr: "ناشر المحتوى",
      nameEn: "Content Publisher"
    };
    const transport = {
      get: vi
        .fn()
        .mockResolvedValueOnce({
          items: [role],
          page: 1,
          pageSize: 100,
          total: 101,
          totalPages: 2
        })
        .mockResolvedValueOnce({
          items: [secondRole],
          page: 2,
          pageSize: 100,
          total: 101,
          totalPages: 2
        }),
      post: vi.fn(),
      patch: vi.fn(),
      delete: vi.fn()
    };

    const api = createRolesApi(transport);

    await expect(api.listAllRoles()).resolves.toEqual([role, secondRole]);
    expect(transport.get).toHaveBeenNthCalledWith(1, "/roles?page=1&pageSize=100");
    expect(transport.get).toHaveBeenNthCalledWith(2, "/roles?page=2&pageSize=100");
  });
});
