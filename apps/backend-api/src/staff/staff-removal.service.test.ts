import { describe, expect, it, vi } from "vitest";
import type { PrismaService } from "../database/prisma.service.js";
import type { AuditService } from "../audit/audit.service.js";
import { StaffRemovalService } from "./staff-removal.service.js";

function setup(
  status = "ARCHIVED",
  keys = ["staff.read", "staff.write", "staff.delete"],
  role = "editor"
) {
  const target = { status, role: { key: role, permissions: [] }, roleId: "old-role", version: 4 };
  const actor = {
    status: "ACTIVE",
    role: { key: "manager", permissions: keys.map((key) => ({ permission: { key } })) }
  };
  const tx = {
    $queryRaw: vi.fn(),
    staffUser: {
      findUnique: vi.fn().mockResolvedValueOnce(actor).mockResolvedValueOnce(target),
      deleteMany: vi.fn().mockResolvedValue({ count: 1 })
    }
  };
  const prisma = {
    $transaction: vi.fn((operation: (value: typeof tx) => unknown) => operation(tx))
  };
  const audit = { write: vi.fn() };
  return {
    tx,
    audit,
    remove: new StaffRemovalService(
      prisma as unknown as PrismaService,
      audit as unknown as AuditService
    )
  };
}

describe("permanent staff deletion", () => {
  it("requires the archived version and records no personal data", async () => {
    const { tx, audit, remove } = setup();
    await expect(remove.remove("target", 4, "actor")).resolves.toEqual({ id: "target" });
    expect(tx.staffUser.deleteMany).toHaveBeenCalledWith({
      where: { id: "target", status: "ARCHIVED", version: 4 }
    });
    expect(audit.write).toHaveBeenCalledWith(
      {
        actorId: "actor",
        action: "staff.delete",
        entityType: "StaffUser",
        entityId: "target",
        metadata: { previousRoleId: "old-role", fromStatus: "ARCHIVED" }
      },
      tx
    );
  });
  it("blocks self-deletion, elevated targets and inactive permission grants", async () => {
    for (const { tx, remove } of [
      setup("ARCHIVED", ["staff.write"]),
      setup("ARCHIVED", undefined, "super_admin")
    ]) {
      await expect(remove.remove("target", 4, "actor")).rejects.toMatchObject({ status: 403 });
      expect(tx.staffUser.deleteMany).not.toHaveBeenCalled();
    }
    await expect(setup().remove.remove("actor", 4, "actor")).rejects.toMatchObject({ status: 403 });
  });
  it.each(["ACTIVE", "DISABLED"])(
    "blocks %s accounts and stale archived records",
    async (status) => {
      const { remove, tx } = setup(status);
      await expect(remove.remove("target", 4, "actor")).rejects.toMatchObject({ status: 409 });
      await expect(setup().remove.remove("target", 3, "actor")).rejects.toMatchObject({
        status: 409
      });
      expect(tx.staffUser.deleteMany).not.toHaveBeenCalled();
    }
  );
});
