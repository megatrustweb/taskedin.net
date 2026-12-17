import argon2 from "argon2";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { AuditService } from "../audit/audit.service.js";
import type { PrismaService } from "../database/prisma.service.js";
import { ProfileService } from "./profile.service.js";

let hash: string;
beforeAll(async () => {
  hash = await argon2.hash("current-password");
});

function fixture() {
  const staff = {
    id: "staff-1",
    email: "admin@example.test",
    displayName: "Admin",
    status: "ACTIVE",
    passwordHash: hash,
    version: 2,
    sessionVersion: 4,
    lastLoginAt: null,
    role: {
      id: "role-1",
      key: "super_admin",
      nameAr: "مدير",
      nameEn: "Super Admin",
      permissions: []
    }
  };
  const tx = {
    staffUser: {
      findUnique: vi.fn().mockResolvedValue(staff),
      updateMany: vi.fn().mockResolvedValue({ count: 1 })
    },
    passwordResetToken: { updateMany: vi.fn().mockResolvedValue({ count: 2 }) },
    auditLog: { create: vi.fn() },
    $queryRaw: vi.fn()
  };
  const prisma = {
    ...tx,
    $transaction: vi.fn(async (callback: (client: typeof tx) => unknown) => callback(tx))
  };
  const audit = { write: vi.fn().mockResolvedValue({}) };
  return {
    staff,
    tx,
    service: new ProfileService(
      prisma as unknown as PrismaService,
      audit as unknown as AuditService
    )
  };
}

describe("ProfileService", () => {
  it("updates only the display name with optimistic versioning", async () => {
    const { service, staff, tx } = fixture();
    await expect(
      service.update(staff.id, { displayName: "Updated Admin", expectedVersion: 2 })
    ).resolves.toMatchObject({ displayName: "Updated Admin", version: 3 });
    expect(tx.staffUser.updateMany).toHaveBeenCalledWith({
      where: { id: staff.id, version: 2 },
      data: { displayName: "Updated Admin", version: { increment: 1 } }
    });
  });

  it("rejects an incorrect or reused password with stable codes", async () => {
    const { service, staff } = fixture();
    await expect(
      service.changePassword(staff.id, {
        currentPassword: "wrong-password",
        newPassword: "new-password-123"
      })
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: "CURRENT_PASSWORD_INVALID" })
    });
    await expect(
      service.changePassword(staff.id, {
        currentPassword: "current-password",
        newPassword: "current-password"
      })
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: "PASSWORD_REUSE_FORBIDDEN" })
    });
  });

  it("replaces the hash, increments versions, and consumes all reset links", async () => {
    const { service, staff, tx } = fixture();
    await service.changePassword(staff.id, {
      currentPassword: "current-password",
      newPassword: "new-password-123"
    });
    expect(tx.staffUser.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          version: { increment: 1 },
          sessionVersion: { increment: 1 }
        })
      })
    );
    expect(tx.passwordResetToken.updateMany).toHaveBeenCalledWith({
      where: { staffUserId: staff.id, usedAt: null },
      data: { usedAt: expect.any(Date) }
    });
  });
});
