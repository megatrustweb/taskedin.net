import { BadRequestException, ConflictException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import { normalizeNavigationMetadata } from "./navigation-metadata.js";
import { NavigationService } from "./navigation.service.js";

function fixture(footer: unknown[] = []) {
  const current = { id: "about", parentId: null, version: 2, metadata: null };
  const navigationItem = {
    findUnique: vi.fn().mockResolvedValue(current),
    findFirst: vi.fn().mockResolvedValue(null),
    findMany: vi
      .fn()
      .mockResolvedValue([
        current,
        { id: "footer", parentId: null, metadata: { footerOnly: true } }
      ]),
    updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    deleteMany: vi.fn().mockResolvedValue({ count: 1 })
  };
  const tx = { navigationItem, footerSection: { findMany: vi.fn().mockResolvedValue(footer) } };
  const prisma = { $transaction: vi.fn((fn: (client: typeof tx) => Promise<unknown>) => fn(tx)) };
  const audit = { write: vi.fn() };
  const cache = { invalidate: vi.fn() };
  const service = new NavigationService(prisma as never, audit as never, cache as never);
  return { service, navigationItem, audit, cache };
}

describe("header item removal", () => {
  it("deletes an unreferenced item with its expected version, audits, then invalidates bootstrap", async () => {
    const { service, navigationItem, audit, cache } = fixture();
    await expect(service.remove("about", 2, "staff")).resolves.toEqual({
      id: "about",
      retainedForFooter: false
    });
    expect(navigationItem.deleteMany).toHaveBeenCalledWith({ where: { id: "about", version: 2 } });
    expect(audit.write).toHaveBeenCalledWith(
      expect.objectContaining({ actorId: "staff", action: "navigation.delete", entityId: "about" }),
      expect.anything()
    );
    expect(cache.invalidate).toHaveBeenCalledOnce();
  });

  it.each(["contentAr", "contentEn"])(
    "keeps referenced %s destinations accessible without editing their links or locale visibility",
    async (language) => {
      const { service, navigationItem } = fixture([
        { [language]: { policyGroups: [{ items: [{ navigationItemId: "about" }] }] } }
      ]);
      await expect(service.remove("about", 2, "staff")).resolves.toMatchObject({
        retainedForFooter: true
      });
      expect(navigationItem.deleteMany).not.toHaveBeenCalled();
      expect(navigationItem.updateMany).toHaveBeenCalledWith({
        where: { id: "about", version: 2 },
        data: {
          parentId: null,
          metadata: { version: 1, presentation: "default", footerOnly: true },
          version: { increment: 1 },
          updatedById: "staff"
        }
      });
    }
  );

  it("rejects stale versions, concurrent children and concurrent removals", async () => {
    const { service, navigationItem, audit, cache } = fixture();
    await expect(service.remove("about", 1)).rejects.toBeInstanceOf(ConflictException);
    navigationItem.findFirst.mockResolvedValueOnce({ id: "child" });
    await expect(service.remove("about", 2)).rejects.toBeInstanceOf(ConflictException);
    expect(navigationItem.deleteMany).not.toHaveBeenCalled();
    navigationItem.deleteMany.mockResolvedValueOnce({ count: 0 });
    await expect(service.remove("about", 2)).rejects.toBeInstanceOf(ConflictException);
    expect(audit.write).not.toHaveBeenCalled();
    expect(cache.invalidate).not.toHaveBeenCalled();
  });

  it("excludes retained destinations from sibling reorders and reserves removal state for the versioned endpoint", async () => {
    const { service } = fixture();
    await expect(
      service.reorder({ items: [{ id: "about", expectedVersion: 2, ordering: 0 }] })
    ).resolves.toHaveLength(1);
    expect(() => normalizeNavigationMetadata({ footerOnly: true })).toThrow(BadRequestException);
  });
});
