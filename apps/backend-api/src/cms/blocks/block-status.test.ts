import "reflect-metadata";
import { CUSTOM_CODE_RENDERER_KEY } from "@taskedin/shared-types-validation";
import { plainToInstance } from "class-transformer";
import { validate } from "class-validator";
import { describe, expect, it, vi } from "vitest";
import type { AuditService } from "../../audit/audit.service.js";
import type { PrismaService } from "../../database/prisma.service.js";
import { BlocksService } from "./blocks.service.js";
import { SetBlockStatusDto } from "./dto/blocks.dto.js";

function setup() {
  const blockDefinition = {
    findFirst: vi.fn().mockResolvedValue(null),
    updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    findUniqueOrThrow: vi.fn()
  };
  const tx = { blockDefinition };
  const db = { $transaction: vi.fn((callback: (db: typeof tx) => unknown) => callback(tx)) };
  const audit = { write: vi.fn() };
  const service = new BlocksService(
    db as unknown as PrismaService,
    {} as never,
    {} as never,
    audit as unknown as AuditService
  );
  return { service, tx, blockDefinition, audit };
}

describe("block lifecycle", () => {
  it.each(["ACTIVE", "ARCHIVED"] as const)(
    "stores %s using an optimistic lock and audits in the same transaction",
    async (status) => {
      const { service, blockDefinition, audit, tx } = setup();
      const saved = { id: "block", version: 4, status };
      blockDefinition.findUniqueOrThrow.mockResolvedValue(saved);
      await expect(
        service.setStatus("block", { status, expectedVersion: 3 }, "staff")
      ).resolves.toEqual(saved);
      expect(blockDefinition.updateMany).toHaveBeenCalledWith({
        where: { id: "block", version: 3 },
        data: { status, updatedById: "staff", version: { increment: 1 } }
      });
      expect(audit.write).toHaveBeenCalledWith(
        expect.objectContaining({
          action: "block.status_update",
          entityId: "block",
          actorId: "staff"
        }),
        tx
      );
    }
  );
  it("prevents deactivating published Custom Code", async () => {
    const { service, blockDefinition, audit } = setup();
    blockDefinition.findFirst.mockResolvedValue({ id: "block" });
    await expect(
      service.setStatus("block", { status: "ARCHIVED", expectedVersion: 1 }, "staff")
    ).rejects.toMatchObject({ status: 409, response: { code: "BLOCK_IN_USE_PUBLIC_CODE" } });
    expect(blockDefinition.findFirst).toHaveBeenCalledWith({
      where: {
        id: "block",
        widgetDefinition: { key: CUSTOM_CODE_RENDERER_KEY },
        pageWidgets: { some: { status: "ACTIVE", page: { status: "PUBLISHED" } } }
      },
      select: { id: true }
    });
    expect(blockDefinition.updateMany).not.toHaveBeenCalled();
    expect(audit.write).not.toHaveBeenCalled();
  });
  it("rejects stale versions and unsupported statuses", async () => {
    const { service, blockDefinition, audit } = setup();
    blockDefinition.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      service.setStatus("block", { status: "ACTIVE", expectedVersion: 1 }, "staff")
    ).rejects.toMatchObject({ status: 409, response: { code: "COMPOSITION_CONFLICT" } });
    expect(audit.write).not.toHaveBeenCalled();
    expect(
      await validate(plainToInstance(SetBlockStatusDto, { status: "DELETED", expectedVersion: 0 }))
    ).toHaveLength(2);
  });
});
