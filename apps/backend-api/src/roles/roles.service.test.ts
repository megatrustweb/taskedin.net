import { ConflictException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import type { AuditService } from "../audit/audit.service.js";
import type { PrismaService } from "../database/prisma.service.js";
import { RolesService } from "./roles.service.js";

function transactionPrisma(overrides: Record<string, unknown> = {}) {
  const transaction = {
    role: {
      findFirst: vi.fn().mockResolvedValue(null),
      findUnique: vi.fn(),
      create: vi.fn(),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      delete: vi.fn().mockResolvedValue({ id: "role-1" })
    },
    permission: { findMany: vi.fn().mockResolvedValue([]) },
    rolePermission: {
      deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
      createMany: vi.fn().mockResolvedValue({ count: 0 })
    },
    staffUser: {
      count: vi.fn().mockResolvedValue(0),
      findUnique: vi.fn().mockResolvedValue({
        id: "actor-super",
        status: "ACTIVE",
        role: { id: "role-super", key: "super_admin", permissions: [] }
      }),
      findMany: vi.fn().mockResolvedValue([]),
      updateMany: vi.fn().mockResolvedValue({ count: 0 })
    },
    auditLog: { create: vi.fn().mockResolvedValue({}) },
    $queryRaw: vi.fn().mockResolvedValue([]),
    systemSecurityPolicy: { findUnique: vi.fn().mockResolvedValue(null) },
    ...overrides
  };
  const prisma = {
    role: transaction.role,
    permission: transaction.permission,
    rolePermission: transaction.rolePermission,
    staffUser: transaction.staffUser,
    $transaction: vi.fn(async (input: unknown) =>
      typeof input === "function"
        ? (input as (client: typeof transaction) => unknown)(transaction)
        : Promise.all(input as Promise<unknown>[])
    )
  };
  const audit = {
    write: vi.fn((input: unknown, client?: unknown) =>
      client === transaction ? transaction.auditLog.create({ data: input }) : Promise.resolve({})
    )
  };
  return {
    audit,
    prisma,
    service: new RolesService(prisma as unknown as PrismaService, audit as unknown as AuditService),
    transaction
  };
}

const role = {
  id: "11111111-1111-4111-8111-111111111111",
  key: "custom_editor_12345678",
  nameAr: "محرر مخصص",
  nameEn: "Custom Editor",
  description: null,
  isSystem: false,
  version: 2,
  createdAt: new Date("2026-10-01T08:00:00.000Z"),
  updatedAt: new Date("2026-10-01T08:00:00.000Z"),
  permissions: [{ permission: { key: "pages.read" } }],
  _count: { staff: 2 }
};

const delegatedActor = {
  id: "actor-delegated",
  status: "ACTIVE",
  role: {
    id: "role-delegated",
    key: "delegated_role_manager",
    permissions: [{ permission: { key: "roles.read" } }, { permission: { key: "roles.write" } }]
  }
};

describe("RolesService", () => {
  it("rejects a custom role permission set outside the actor grant ceiling", async () => {
    const { service, transaction } = transactionPrisma();
    transaction.staffUser.findUnique.mockResolvedValue(delegatedActor);
    transaction.permission.findMany.mockResolvedValue([
      { id: "permission-pages-read", key: "pages.read" },
      { id: "permission-pages-write", key: "pages.write" }
    ]);
    transaction.role.create.mockResolvedValue({ ...role, version: 1, _count: { staff: 0 } });

    await expect(
      service.create(
        {
          nameAr: "محرر صفحات",
          nameEn: "Page Editor",
          permissionKeys: ["pages.read", "pages.write"]
        },
        delegatedActor.id
      )
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: "PERMISSION_GRANT_FORBIDDEN" }),
      status: 403
    });
    expect(transaction.role.create).not.toHaveBeenCalled();
  });

  it("fails closed when a role mutation has no authenticated actor", async () => {
    const { service, transaction } = transactionPrisma();
    transaction.permission.findMany.mockResolvedValue([{ id: "permission-1", key: "pages.read" }]);
    transaction.role.create.mockResolvedValue({ ...role, version: 1, _count: { staff: 0 } });

    await expect(
      service.create({
        nameAr: "محرر صفحات",
        nameEn: "Page Editor",
        permissionKeys: ["pages.read"]
      })
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: "AUTH_ACTOR_REQUIRED" }),
      status: 403
    });
    expect(transaction.role.create).not.toHaveBeenCalled();
  });

  it("rejects a delegated role manager mutating a system role", async () => {
    const { service, transaction } = transactionPrisma();
    const systemRole = {
      ...role,
      key: "content_editor",
      isSystem: true,
      permissions: [{ permission: { key: "roles.read" } }, { permission: { key: "roles.write" } }]
    };
    transaction.staffUser.findUnique.mockResolvedValue(delegatedActor);
    transaction.role.findUnique.mockResolvedValue(systemRole);
    transaction.permission.findMany.mockResolvedValue([
      { id: "permission-roles-read", key: "roles.read" },
      { id: "permission-roles-write", key: "roles.write" }
    ]);

    await expect(
      service.update(
        systemRole.id,
        {
          nameAr: systemRole.nameAr,
          nameEn: systemRole.nameEn,
          description: null,
          permissionKeys: ["roles.read", "roles.write"],
          expectedVersion: systemRole.version
        },
        delegatedActor.id
      )
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: "SYSTEM_ROLE_MUTATION_FORBIDDEN" }),
      status: 403
    });
    expect(transaction.rolePermission.deleteMany).not.toHaveBeenCalled();
  });

  it("rejects a replacement role outside the deleting actor grant ceiling", async () => {
    const { service, transaction } = transactionPrisma();
    transaction.staffUser.findUnique.mockResolvedValue(delegatedActor);
    transaction.role.findUnique.mockResolvedValueOnce(role).mockResolvedValueOnce({
      id: "role-super",
      key: "super_admin",
      isSystem: true,
      permissions: []
    });
    transaction.staffUser.count.mockResolvedValue(2);

    await expect(
      service.remove(
        role.id,
        { expectedVersion: role.version, replacementRoleId: "role-super" },
        delegatedActor.id
      )
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: "ROLE_ASSIGNMENT_FORBIDDEN" }),
      status: 403
    });
    expect(transaction.staffUser.updateMany).not.toHaveBeenCalled();
  });

  it("surfaces unknown database permissions without making them selectable", async () => {
    const { prisma, service } = transactionPrisma();
    prisma.permission.findMany.mockResolvedValue([
      { key: "pages.read" },
      { key: "legacy.unclassified" }
    ]);

    await expect(service.catalog()).resolves.toMatchObject({
      integrity: {
        status: "UNCLASSIFIED_LEGACY_PERMISSIONS",
        unknownPermissionKeys: ["legacy.unclassified"]
      }
    });
    const catalog = await service.catalog();
    expect(
      catalog.modules.flatMap(({ permissions }) => permissions.map(({ key }) => key))
    ).not.toContain("legacy.unclassified");
  });

  it("creates from an explicit final permission set and only snapshots the source for audit", async () => {
    const { audit, service, transaction } = transactionPrisma();
    transaction.role.findUnique.mockResolvedValueOnce({ id: "source-1" });
    transaction.permission.findMany.mockResolvedValue([{ id: "permission-1", key: "pages.read" }]);
    transaction.role.create.mockResolvedValue({ ...role, version: 1, _count: { staff: 0 } });

    await service.create(
      {
        nameAr: "محرر مخصص",
        nameEn: "Custom Editor",
        sourceRoleId: "22222222-2222-4222-8222-222222222222",
        permissionKeys: ["pages.read"]
      },
      "actor-1"
    );

    expect(transaction.rolePermission.createMany).toHaveBeenCalledWith({
      data: [{ roleId: role.id, permissionId: "permission-1" }]
    });
    expect(transaction.role.create).not.toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ sourceRoleId: expect.anything() })
      })
    );
    expect(audit.write).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "role.create",
        metadata: expect.objectContaining({ sourceRoleId: "22222222-2222-4222-8222-222222222222" })
      }),
      transaction
    );
  });

  it("checks normalized Arabic names exactly and English names case-insensitively", async () => {
    const { service, transaction } = transactionPrisma();
    transaction.permission.findMany.mockResolvedValue([{ id: "permission-1", key: "pages.read" }]);
    transaction.role.create.mockResolvedValue({ ...role, version: 1, _count: { staff: 0 } });

    await service.create(
      {
        nameAr: "  محرر   مخصص ",
        nameEn: " Custom   Editor ",
        permissionKeys: ["pages.read"]
      },
      "actor-super"
    );

    expect(transaction.role.findFirst).toHaveBeenCalledWith({
      where: {
        id: undefined,
        OR: [{ nameAr: "محرر مخصص" }, { nameEn: { equals: "Custom Editor", mode: "insensitive" } }]
      },
      select: { id: true }
    });
  });

  it("rejects a stale update before replacing permissions", async () => {
    const { service, transaction } = transactionPrisma();
    transaction.role.findUnique.mockResolvedValue(role);

    await expect(
      service.update(role.id, {
        nameAr: role.nameAr,
        nameEn: role.nameEn,
        description: null,
        permissionKeys: ["pages.read"],
        expectedVersion: 1
      })
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: "ROLE_VERSION_CONFLICT" })
    });
    expect(transaction.rolePermission.deleteMany).not.toHaveBeenCalled();
  });

  it("requires a valid replacement and atomically reassigns assigned staff before deletion", async () => {
    const { audit, service, transaction } = transactionPrisma();
    transaction.role.findUnique
      .mockResolvedValueOnce(role)
      .mockResolvedValueOnce({ id: "replacement-1", key: "content_editor" });
    transaction.staffUser.count.mockResolvedValue(2);
    transaction.staffUser.updateMany.mockResolvedValue({ count: 2 });

    await service.remove(
      role.id,
      { expectedVersion: 2, replacementRoleId: "22222222-2222-4222-8222-222222222222" },
      "actor-1"
    );

    expect(transaction.staffUser.updateMany).toHaveBeenCalledWith({
      where: { roleId: role.id },
      data: { roleId: "replacement-1", version: { increment: 1 }, sessionVersion: { increment: 1 } }
    });
    expect(transaction.role.delete).toHaveBeenCalledWith({ where: { id: role.id } });
    expect(transaction.$queryRaw).toHaveBeenCalledTimes(3);
    expect(audit.write).toHaveBeenCalledWith(
      expect.objectContaining({ action: "role.staff_reassign" }),
      transaction
    );
  });

  it("rejects assigned deletion without a replacement role", async () => {
    const { service, transaction } = transactionPrisma();
    transaction.role.findUnique.mockResolvedValue(role);
    transaction.staffUser.count.mockResolvedValue(2);

    await expect(
      service.remove(role.id, { expectedVersion: 2 }, "actor-super")
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: "ROLE_IN_USE_REPLACEMENT_REQUIRED" })
    });
    expect(transaction.role.delete).not.toHaveBeenCalled();
  });

  it("protects system roles from deletion", async () => {
    const { service, transaction } = transactionPrisma();
    transaction.role.findUnique.mockResolvedValue({ ...role, isSystem: true });

    await expect(service.remove(role.id, { expectedVersion: 2 })).rejects.toBeInstanceOf(
      ConflictException
    );
    await expect(service.remove(role.id, { expectedVersion: 2 })).rejects.toMatchObject({
      response: expect.objectContaining({ code: "ROLE_SYSTEM_PROTECTED" })
    });
  });
});
