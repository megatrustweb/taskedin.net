import type { PrismaClient } from "@taskedin/database/client";
import { permissionCatalogue } from "@taskedin/shared-types-validation";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { syncPermissionsAndRoles } from "./permissions.ts";

function createPrismaDouble() {
  const permissions = [
    ...permissionCatalogue.map(({ key }, index) => ({ id: `permission-${index}`, key })),
    { id: "legacy-permission", key: "legacy.unknown" }
  ];
  const permission = { upsert: vi.fn() };
  const role = {
    upsert: vi.fn(({ where }: { where: { key: string } }) =>
      Promise.resolve({ id: `${where.key}-id`, key: where.key })
    )
  };
  const rolePermission = { deleteMany: vi.fn(), upsert: vi.fn() };
  const prisma = {
    permission: { ...permission, findMany: vi.fn(() => Promise.resolve(permissions)) },
    role,
    rolePermission
  } as unknown as PrismaClient;
  return { permission, permissions, prisma, role, rolePermission };
}

describe("permission and system-role seed synchronization", () => {
  beforeEach(() => vi.clearAllMocks());

  it("syncs the shared catalogue and marks both protected system roles", async () => {
    const { permission, prisma, role } = createPrismaDouble();

    await syncPermissionsAndRoles(prisma, false);

    expect(permission.upsert).toHaveBeenCalledTimes(permissionCatalogue.length);
    expect(permission.upsert.mock.calls.map(([call]) => call.where.key)).toEqual(
      permissionCatalogue.map(({ key }) => key)
    );
    expect(role.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { key: "super_admin" },
        update: { isSystem: true },
        create: expect.objectContaining({ isSystem: true })
      })
    );
    expect(role.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { key: "content_editor" },
        update: { isSystem: true },
        create: expect.objectContaining({ isSystem: true })
      })
    );
  });

  it("reconciles Super Admin to the exact active catalogue and excludes legacy keys", async () => {
    const { permissions, prisma, rolePermission } = createPrismaDouble();

    await syncPermissionsAndRoles(prisma, false);

    const activeIds = permissions.slice(0, permissionCatalogue.length).map(({ id }) => id);
    expect(rolePermission.deleteMany).toHaveBeenCalledWith({
      where: { roleId: "super_admin-id", permissionId: { notIn: activeIds } }
    });
    const superAdminCreates = rolePermission.upsert.mock.calls
      .map(([call]) => call)
      .filter(({ create }) => create.roleId === "super_admin-id");
    expect(superAdminCreates).toHaveLength(permissionCatalogue.length);
    expect(
      superAdminCreates.some(({ create }) => create.permissionId === "legacy-permission")
    ).toBe(false);
  });

  it("initializes Content Editor once without overwriting later ordinary edits", async () => {
    const ordinary = createPrismaDouble();
    await syncPermissionsAndRoles(ordinary.prisma, false);
    expect(
      ordinary.rolePermission.upsert.mock.calls.some(
        ([call]) => call.create.roleId === "content_editor-id"
      )
    ).toBe(false);

    const initial = createPrismaDouble();
    await syncPermissionsAndRoles(initial.prisma, true);
    expect(
      initial.rolePermission.upsert.mock.calls.some(
        ([call]) => call.create.roleId === "content_editor-id"
      )
    ).toBe(true);
  });
});
