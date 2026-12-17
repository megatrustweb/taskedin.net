import { describe, expect, it, vi } from "vitest";
import type { AuditService } from "../audit/audit.service.js";
import type { PrismaService } from "../database/prisma.service.js";
import { StaffService } from "./staff.service.js";

function fixture() {
  const tx = {
    systemSecurityPolicy: { findUnique: vi.fn().mockResolvedValue(null) },
    role: { findUnique: vi.fn(), findFirst: vi.fn() },
    staffUser: {
      findUnique: vi.fn(),
      findMany: vi.fn().mockResolvedValue([]),
      count: vi.fn().mockResolvedValue(1),
      create: vi.fn(),
      updateMany: vi.fn().mockResolvedValue({ count: 1 })
    },
    auditLog: { create: vi.fn().mockResolvedValue({}) },
    $queryRaw: vi.fn().mockResolvedValue([])
  };
  const prisma = {
    ...tx,
    $transaction: vi.fn(async (input: unknown) =>
      typeof input === "function"
        ? (input as (client: typeof tx) => unknown)(tx)
        : Promise.all(input as Promise<unknown>[])
    )
  };
  const audit = { write: vi.fn().mockResolvedValue({}) };
  return {
    tx,
    audit,
    service: new StaffService(prisma as unknown as PrismaService, audit as unknown as AuditService)
  };
}

const superRole = {
  id: "role-super",
  key: "super_admin",
  nameAr: "مدير",
  nameEn: "Super Admin",
  isSystem: true
};
const staff = {
  id: "staff-1",
  email: "admin@example.test",
  displayName: "Admin",
  status: "ACTIVE",
  roleId: superRole.id,
  role: superRole,
  version: 2,
  sessionVersion: 1,
  lastLoginAt: null,
  createdAt: new Date("2026-10-01T08:00:00.000Z"),
  updatedAt: new Date("2026-10-01T08:00:00.000Z")
};

const delegatedActor = {
  id: "actor-delegated",
  status: "ACTIVE",
  role: {
    id: "role-delegated",
    key: "delegated_staff_manager",
    permissions: [
      { permission: { key: "staff.read" } },
      { permission: { key: "staff.write" } },
      { permission: { key: "roles.read" } }
    ]
  }
};

const superActor = {
  id: "actor-super",
  status: "ACTIVE",
  role: {
    id: superRole.id,
    key: superRole.key,
    permissions: []
  }
};

const editorRole = {
  id: "role-editor",
  key: "content_editor",
  nameAr: "محرر",
  nameEn: "Content Editor",
  isSystem: true
};

const editorStaff = {
  ...staff,
  id: "staff-editor",
  email: "editor@example.test",
  roleId: editorRole.id,
  role: editorRole
};

describe("StaffService", () => {
  it("flags pending setup only for disabled staff on the requested page without loading hashes", async () => {
    const { service, tx } = fixture();
    tx.staffUser.findMany
      .mockResolvedValueOnce([staff, { ...editorStaff, status: "DISABLED" }])
      .mockResolvedValueOnce([{ id: editorStaff.id }]);
    const result = await service.list({
      page: 1,
      pageSize: 20,
      sortBy: "createdAt",
      sortDirection: "desc"
    });
    expect(tx.staffUser.findMany).toHaveBeenLastCalledWith({
      where: { id: { in: [editorStaff.id] }, status: "DISABLED", passwordHash: null },
      select: { id: true }
    });
    expect(result.items[0]).not.toHaveProperty("setupPending");
    expect(result.items[1]).toMatchObject({ setupPending: true });
    expect(result.items[1]).not.toHaveProperty("passwordHash");
  });

  it("does not activate a pending invitation or advance the version used by acceptance", async () => {
    const { service, tx, audit } = fixture();
    tx.staffUser.findUnique.mockImplementation(async ({ where }: { where: { id: string } }) =>
      where.id === superActor.id ? superActor : { ...editorStaff, status: "DISABLED" }
    );
    tx.staffUser.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(
      service.changeStatus(
        editorStaff.id,
        "ACTIVE",
        { expectedVersion: 2 },
        superActor.id,
        "enable"
      )
    ).rejects.toMatchObject({
      status: 409,
      response: expect.objectContaining({ code: "STAFF_SETUP_REQUIRED" })
    });
    expect(tx.staffUser.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: editorStaff.id, version: 2, passwordHash: { not: null } }
      })
    );
    expect(audit.write).not.toHaveBeenCalled();
  });

  it("rejects a delegated staff manager assigning Super Admin to another account", async () => {
    const { service, tx } = fixture();
    tx.staffUser.findUnique.mockImplementation(async ({ where }: { where: { id: string } }) =>
      where.id === delegatedActor.id ? delegatedActor : editorStaff
    );
    tx.role.findUnique.mockResolvedValue(superRole);

    await expect(
      service.update(
        editorStaff.id,
        {
          email: editorStaff.email,
          displayName: editorStaff.displayName,
          roleId: superRole.id,
          expectedVersion: editorStaff.version
        },
        delegatedActor.id
      )
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: "ROLE_ASSIGNMENT_FORBIDDEN" }),
      status: 403
    });
    expect(tx.staffUser.updateMany).not.toHaveBeenCalled();
  });

  it("rejects assigning a custom role whose permissions exceed the actor ceiling", async () => {
    const { service, tx } = fixture();
    const privilegedCustomRole = {
      id: "role-privileged-custom",
      key: "privileged_custom",
      nameAr: "دور مخصص",
      nameEn: "Privileged Custom",
      isSystem: false,
      permissions: [{ permission: { key: "pages.read" } }, { permission: { key: "pages.write" } }]
    };
    tx.staffUser.findUnique.mockImplementation(async ({ where }: { where: { id: string } }) =>
      where.id === delegatedActor.id ? delegatedActor : editorStaff
    );
    tx.role.findUnique.mockResolvedValue(privilegedCustomRole);

    await expect(
      service.update(
        editorStaff.id,
        {
          email: editorStaff.email,
          displayName: editorStaff.displayName,
          roleId: privilegedCustomRole.id,
          expectedVersion: editorStaff.version
        },
        delegatedActor.id
      )
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: "PERMISSION_GRANT_FORBIDDEN" }),
      status: 403
    });
    expect(tx.staffUser.updateMany).not.toHaveBeenCalled();
  });

  it("rejects a delegated staff manager changing a Super Admin lifecycle status", async () => {
    const { service, tx } = fixture();
    tx.staffUser.findUnique.mockImplementation(async ({ where }: { where: { id: string } }) =>
      where.id === delegatedActor.id ? delegatedActor : staff
    );
    tx.staffUser.count.mockResolvedValue(2);

    await expect(
      service.changeStatus(
        staff.id,
        "DISABLED",
        { expectedVersion: staff.version },
        delegatedActor.id
      )
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: "SUPER_ADMIN_STATUS_FORBIDDEN" }),
      status: 403
    });
    expect(tx.staffUser.updateMany).not.toHaveBeenCalled();
  });

  it("rejects a delegated staff manager creating a Super Admin account", async () => {
    const { service, tx } = fixture();
    tx.staffUser.findUnique.mockResolvedValue(delegatedActor);
    tx.role.findUnique.mockResolvedValue(superRole);
    tx.staffUser.create.mockResolvedValue(editorStaff);

    await expect(
      service.create(
        {
          displayName: "Test Admin",
          email: "new-admin@example.test",
          roleId: superRole.id,
          temporaryPassword: "VeryStrongTemporaryPassword123!"
        },
        delegatedActor.id
      )
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: "ROLE_ASSIGNMENT_FORBIDDEN" }),
      status: 403
    });
    expect(tx.staffUser.create).not.toHaveBeenCalled();
  });

  it("fails closed when a staff update has no authenticated actor", async () => {
    const { service, tx } = fixture();
    tx.staffUser.findUnique.mockResolvedValue(editorStaff);
    tx.role.findUnique.mockResolvedValue(editorRole);

    await expect(
      service.update(editorStaff.id, {
        email: "updated-editor@example.test",
        displayName: editorStaff.displayName,
        roleId: editorRole.id,
        expectedVersion: editorStaff.version
      })
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: "AUTH_ACTOR_REQUIRED" }),
      status: 403
    });
    expect(tx.staffUser.updateMany).not.toHaveBeenCalled();
  });

  it("rejects self-disable before mutation", async () => {
    const { service, tx } = fixture();
    tx.staffUser.findUnique.mockResolvedValue(staff);
    await expect(
      service.changeStatus(staff.id, "DISABLED", { expectedVersion: 2 }, staff.id)
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: "STAFF_SELF_STATUS_FORBIDDEN" })
    });
    expect(tx.staffUser.updateMany).not.toHaveBeenCalled();
  });

  it("locks the shared Super Admin role and active accounts before preventing the last account change", async () => {
    const { service, tx } = fixture();
    tx.staffUser.findUnique.mockImplementation(async ({ where }: { where: { id: string } }) =>
      where.id === "other-actor" ? superActor : staff
    );
    tx.staffUser.count.mockResolvedValue(1);
    await expect(
      service.changeStatus(staff.id, "DISABLED", { expectedVersion: 2 }, "other-actor")
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: "LAST_ACTIVE_SUPER_ADMIN" })
    });
    expect(tx.$queryRaw).toHaveBeenCalledTimes(3);
  });

  it("restores archived staff to Disabled and invalidates prior sessions", async () => {
    const { service, tx } = fixture();
    let targetReads = 0;
    tx.staffUser.findUnique.mockImplementation(async ({ where }: { where: { id: string } }) => {
      if (where.id === "actor-1") return superActor;
      targetReads += 1;
      return targetReads < 3
        ? { ...staff, status: "ARCHIVED" }
        : { ...staff, status: "DISABLED", version: 3 };
    });
    await service.changeStatus(staff.id, "DISABLED", { expectedVersion: 2 }, "actor-1");
    expect(tx.staffUser.updateMany).toHaveBeenCalledWith({
      where: { id: staff.id, version: 2 },
      data: { status: "DISABLED", version: { increment: 1 }, sessionVersion: { increment: 1 } }
    });
  });

  it("rejects edits to archived staff", async () => {
    const { service, tx } = fixture();
    tx.staffUser.findUnique.mockResolvedValue({ ...staff, status: "ARCHIVED" });
    await expect(
      service.update(staff.id, {
        email: staff.email,
        displayName: staff.displayName,
        roleId: superRole.id,
        expectedVersion: 2
      })
    ).rejects.toMatchObject({ response: expect.objectContaining({ code: "STAFF_ARCHIVED" }) });
  });

  it("protects the last active Super Admin from role reassignment", async () => {
    const { service, tx } = fixture();
    tx.staffUser.findUnique.mockImplementation(async ({ where }: { where: { id: string } }) =>
      where.id === superActor.id ? superActor : staff
    );
    tx.role.findUnique.mockResolvedValue({
      id: "role-editor",
      key: "content_editor",
      nameAr: "محرر",
      nameEn: "Content Editor",
      isSystem: true
    });
    tx.staffUser.count.mockResolvedValue(1);

    await expect(
      service.update(
        staff.id,
        {
          email: staff.email,
          displayName: staff.displayName,
          roleId: "11111111-1111-4111-8111-111111111111",
          expectedVersion: 2
        },
        superActor.id
      )
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: "LAST_ACTIVE_SUPER_ADMIN" })
    });
    expect(tx.$queryRaw).toHaveBeenCalledTimes(4);
  });
});
