import { describe, expect, it } from "vitest";

import {
  installDeferredPageScrollActivation,
  type PageScrollActivationEvent,
  type PageScrollActivationTarget
} from "./deferred-page-scroll-activation";

function createTarget() {
  const listeners = new Map<string, (event: PageScrollActivationEvent) => void>();
  const additions: Array<{ options: { passive: true }; type: string }> = [];
  const removals: string[] = [];
  const target: PageScrollActivationTarget = {
    addEventListener(type, listener, options) {
      additions.push({ options, type });
      listeners.set(type, listener);
    },
    removeEventListener(type, listener) {
      if (listeners.get(type) === listener) listeners.delete(type);
      removals.push(type);
    }
  };

  return {
    additions,
    dispatch(event: PageScrollActivationEvent) {
      listeners.get(event.type)?.(event);
    },
    listeners,
    removals,
    target
  };
}

describe("installDeferredPageScrollActivation", () => {
  it("keeps activation passive and ignores touch or ineligible input", async () => {
    const harness = createTarget();
    let eligible = false;
    let activations = 0;
    const dispose = installDeferredPageScrollActivation({
      activate: async () => {
        activations += 1;
      },
      canActivate: () => eligible,
      target: harness.target
    });

    expect(harness.additions).toEqual([
      { options: { passive: true }, type: "pointermove" },
      { options: { passive: true }, type: "wheel" }
    ]);

    harness.dispatch({ pointerType: "touch", type: "pointermove" });
    harness.dispatch({ pointerType: "mouse", type: "pointermove" });
    await Promise.resolve();
    expect(activations).toBe(0);

    eligible = true;
    harness.dispatch({ pointerType: "touch", type: "pointermove" });
    await Promise.resolve();
    expect(activations).toBe(0);
    expect(harness.listeners.size).toBe(2);

    dispose();
  });

  it("loads once on mouse intent and releases the activation listeners", async () => {
    const harness = createTarget();
    let activations = 0;
    let engineDisposals = 0;
    const dispose = installDeferredPageScrollActivation({
      activate: async () => {
        activations += 1;
        return () => {
          engineDisposals += 1;
        };
      },
      canActivate: () => true,
      target: harness.target
    });

    harness.dispatch({ pointerType: "mouse", type: "pointermove" });
    harness.dispatch({ pointerType: "mouse", type: "pointermove" });
    await Promise.resolve();

    expect(activations).toBe(1);
    expect(harness.listeners.size).toBe(0);
    expect(harness.removals).toEqual(["pointermove", "wheel"]);

    dispose();
    expect(engineDisposals).toBe(1);
  });

  it("disposes an engine that resolves after its owner unmounts", async () => {
    const harness = createTarget();
    let resolveEngine!: (cleanup: () => void) => void;
    let engineDisposals = 0;
    const engine = new Promise<() => void>((resolve) => {
      resolveEngine = resolve;
    });
    const dispose = installDeferredPageScrollActivation({
      activate: () => engine,
      canActivate: () => true,
      target: harness.target
    });

    harness.dispatch({ type: "wheel" });
    dispose();
    resolveEngine(() => {
      engineDisposals += 1;
    });
    await engine;
    await Promise.resolve();

    expect(engineDisposals).toBe(1);
  });
});
