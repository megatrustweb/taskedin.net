import { ConflictException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";

import { optimisticUpdate } from "./optimistic-update.js";

describe("optimisticUpdate", () => {
  it("updates the expected version, increments it, and reloads the entity", async () => {
    const updateMany = vi.fn().mockResolvedValue({ count: 1 });
    const reload = vi.fn().mockResolvedValue({ id: "entity_1", version: 4 });

    await expect(
      optimisticUpdate({
        id: "entity_1",
        expectedVersion: 3,
        data: { updatedById: "staff_1" },
        updateMany,
        reload
      })
    ).resolves.toEqual({ id: "entity_1", version: 4 });

    expect(updateMany).toHaveBeenCalledWith({
      where: { id: "entity_1", version: 3 },
      data: { updatedById: "staff_1", version: { increment: 1 } }
    });
    expect(reload).toHaveBeenCalledWith("entity_1");
  });

  it("throws the stable composition conflict payload and does not reload a stale write", async () => {
    const updateMany = vi.fn().mockResolvedValue({ count: 0 });
    const reload = vi.fn();

    const operation = optimisticUpdate({
      id: "entity_1",
      expectedVersion: 3,
      data: {},
      updateMany,
      reload
    });

    await expect(operation).rejects.toBeInstanceOf(ConflictException);
    await expect(operation).rejects.toMatchObject({
      response: expect.objectContaining({ code: "COMPOSITION_CONFLICT", entityId: "entity_1" })
    });
    expect(reload).not.toHaveBeenCalled();
  });
});
