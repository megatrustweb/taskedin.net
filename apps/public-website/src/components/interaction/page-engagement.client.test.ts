import { describe, expect, it, vi } from "vitest";

import { registerPageEngagement } from "./page-engagement.client";

class EngagementTarget {
  readonly listeners = new Map<string, Set<EventListener>>();

  addEventListener(type: string, listener: EventListener) {
    const listeners = this.listeners.get(type) ?? new Set<EventListener>();
    listeners.add(listener);
    this.listeners.set(type, listeners);
  }

  removeEventListener(type: string, listener: EventListener) {
    this.listeners.get(type)?.delete(listener);
  }

  dispatch(type: string) {
    for (const listener of this.listeners.get(type) ?? []) listener(new Event(type));
  }
}

describe("page engagement", () => {
  it("activates once from pointer, keyboard, or scroll and removes every listener", () => {
    const target = new EngagementTarget();
    const onEngaged = vi.fn();
    const cleanup = registerPageEngagement(target, onEngaged);

    expect([...target.listeners.keys()]).toEqual(["pointerdown", "keydown", "scroll"]);

    target.dispatch("scroll");
    target.dispatch("pointerdown");
    target.dispatch("keydown");

    expect(onEngaged).toHaveBeenCalledTimes(1);
    expect([...target.listeners.values()].every((listeners) => listeners.size === 0)).toBe(true);

    cleanup();
    expect(onEngaged).toHaveBeenCalledTimes(1);
  });
});
