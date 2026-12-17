import { describe, expect, it, vi } from "vitest";

import { createEditorTargetRegistry } from "./editor-target-registry";

describe("createEditorTargetRegistry", () => {
  it("activates the registered target with its requested language", async () => {
    const activate = vi.fn().mockResolvedValue(undefined);
    const registry = createEditorTargetRegistry();
    registry.register("page-title", { activate });

    await expect(registry.activate("page-title", "ar")).resolves.toBe(true);
    expect(activate).toHaveBeenCalledWith("ar");
  });

  it("returns false for missing or failed targets instead of throwing", async () => {
    const registry = createEditorTargetRegistry();
    registry.register("broken", {
      activate: () => {
        throw new Error("target unmounted during activation");
      }
    });

    await expect(registry.activate("missing", "en")).resolves.toBe(false);
    await expect(registry.activate("broken", "en")).resolves.toBe(false);
  });

  it("does not let stale cleanup remove a newer registration", async () => {
    const registry = createEditorTargetRegistry();
    const first = vi.fn();
    const second = vi.fn();
    const unregisterFirst = registry.register("shared", { activate: first });
    registry.register("shared", { activate: second });

    unregisterFirst();
    await registry.activate("shared");

    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledOnce();
  });
});
