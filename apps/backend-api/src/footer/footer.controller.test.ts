import { describe, expect, it, vi } from "vitest";

import { PUBLIC_BOOTSTRAP_CACHE_KEY } from "../common/cache/public-read-cache.service.js";
import { FooterController } from "./footer.controller.js";

function createHarness() {
  const prisma = {
    footerSection: {
      create: vi.fn().mockResolvedValue({ id: "footer_1" }),
      findMany: vi.fn().mockResolvedValue([{ id: "footer_1", ordering: 0, version: 1 }]),
      findUnique: vi.fn().mockResolvedValue({
        id: "footer_1",
        version: 1,
        contentAr: { links: [] },
        contentEn: { links: [] }
      }),
      findUniqueOrThrow: vi.fn().mockResolvedValue({ id: "footer_1", version: 2 }),
      updateMany: vi.fn().mockResolvedValue({ count: 1 })
    },
    $transaction: vi.fn(async (work) => work(prisma))
  };
  const audit = { write: vi.fn().mockResolvedValue({ id: "audit_1" }) };
  const cache = { invalidate: vi.fn() };
  const controller = new FooterController(
    prisma as unknown as ConstructorParameters<typeof FooterController>[0],
    audit as unknown as ConstructorParameters<typeof FooterController>[1],
    cache as unknown as ConstructorParameters<typeof FooterController>[2]
  );
  return { audit, cache, controller, prisma };
}

const content = {
  contentAr: { links: [] },
  contentEn: { links: [] }
};

describe("FooterController bootstrap invalidation", () => {
  it("invalidates after successful create, update, and reorder audits", async () => {
    const { audit, cache, controller } = createHarness();

    await controller.create(content, { id: "staff_1" } as never);
    await controller.update("footer_1", { ...content, expectedVersion: 1 }, {
      id: "staff_1"
    } as never);
    await controller.reorder({ sections: [{ id: "footer_1", ordering: 0, expectedVersion: 1 }] }, {
      id: "staff_1"
    } as never);

    expect(cache.invalidate).toHaveBeenCalledTimes(3);
    expect(cache.invalidate).toHaveBeenCalledWith(PUBLIC_BOOTSTRAP_CACHE_KEY);
    expect(cache.invalidate.mock.invocationCallOrder[0]).toBeGreaterThan(
      audit.write.mock.invocationCallOrder[0] ?? 0
    );
  });

  it("does not invalidate when persistence fails", async () => {
    const { cache, controller, prisma } = createHarness();
    prisma.footerSection.create.mockRejectedValueOnce(new Error("write failed"));

    await expect(controller.create(content, { id: "staff_1" } as never)).rejects.toThrow(
      "write failed"
    );

    expect(cache.invalidate).not.toHaveBeenCalled();
  });
});
