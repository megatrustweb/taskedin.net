import { describe, expect, it, vi } from "vitest";
import type { PrismaService } from "../database/prisma.service.js";
import { AuditService } from "./audit.service.js";

describe("AuditService reads", () => {
  it("returns stable newest-first pagination without raw metadata", async () => {
    const row = {
      id: "11111111-1111-4111-8111-111111111111",
      actorId: "actor-1",
      action: "profile.password_change",
      entityType: "StaffUser",
      entityId: "staff-1",
      metadata: { passwordHash: "secret", finalVersion: 3 },
      createdAt: new Date("2026-10-01T10:00:00.000Z")
    };
    const prisma = {
      auditLog: {
        count: vi.fn().mockResolvedValue(1),
        findMany: vi.fn().mockResolvedValue([row]),
        findUnique: vi.fn().mockResolvedValue(row),
        create: vi.fn()
      },
      staffUser: { findMany: vi.fn().mockResolvedValue([]) },
      $transaction: vi.fn(async (items: Promise<unknown>[]) => Promise.all(items))
    };
    const service = new AuditService(prisma as unknown as PrismaService);
    const result = await service.list({ page: 1, pageSize: 20 });
    expect(result.items[0]).not.toHaveProperty("metadata");
    expect(prisma.auditLog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ orderBy: [{ createdAt: "desc" }, { id: "desc" }] })
    );
    await expect(service.get(row.id)).resolves.toMatchObject({
      metadata: { finalVersion: 3 },
      actor: { id: "actor-1", displayName: "actor-1" }
    });
  });
});
