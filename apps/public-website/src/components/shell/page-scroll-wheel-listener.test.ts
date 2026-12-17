import { describe, expect, it } from "vitest";

import {
  PageScrollWheelListener,
  type PageScrollWheelEventTarget,
  type PageScrollWheelListenerCallback
} from "./page-scroll-wheel-listener";

function createTarget() {
  const additions: Array<{
    listener: PageScrollWheelListenerCallback;
    options: { passive: false };
    type: "wheel";
  }> = [];
  const removals: Array<{
    listener: PageScrollWheelListenerCallback;
    type: "wheel";
  }> = [];
  const target: PageScrollWheelEventTarget = {
    addEventListener(type, listener, options) {
      additions.push({ listener, options, type });
    },
    removeEventListener(type, listener) {
      removals.push({ listener, type });
    }
  };

  return { additions, removals, target };
}

describe("PageScrollWheelListener", () => {
  it("attaches one non-passive wheel listener only when enabled", () => {
    const harness = createTarget();
    const listener: PageScrollWheelListenerCallback = () => undefined;
    const binding = new PageScrollWheelListener(harness.target, listener);

    expect(binding.active).toBe(false);
    expect(harness.additions).toEqual([]);

    binding.setEnabled(true);

    expect(binding.active).toBe(true);
    expect(harness.additions).toEqual([{ listener, options: { passive: false }, type: "wheel" }]);
  });

  it("does not duplicate registration across repeated enhanced synchronization", () => {
    const harness = createTarget();
    const binding = new PageScrollWheelListener(harness.target, () => undefined);

    binding.setEnabled(true);
    binding.setEnabled(true);

    expect(harness.additions).toHaveLength(1);
    expect(binding.active).toBe(true);
  });

  it("removes the exact listener on native transition and dispose", () => {
    const harness = createTarget();
    const listener: PageScrollWheelListenerCallback = () => undefined;
    const binding = new PageScrollWheelListener(harness.target, listener);

    binding.setEnabled(true);
    binding.setEnabled(false);
    binding.setEnabled(false);

    expect(binding.active).toBe(false);
    expect(harness.removals).toEqual([{ listener, type: "wheel" }]);

    binding.setEnabled(true);
    binding.dispose();

    expect(binding.active).toBe(false);
    expect(harness.removals).toEqual([
      { listener, type: "wheel" },
      { listener, type: "wheel" }
    ]);
  });
});
