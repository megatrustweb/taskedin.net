import { describe, expect, it, vi } from "vitest";
import { createMotionEnvironmentStore, serverMotionEnvironment } from "./motion-environment-store";
describe("shared motion environment lifecycle", () => {
  it("reads once and shares one listener set across independently mounted islands", () => {
    let notify = () => {};
    const detach = vi.fn(),
      read = vi.fn(() => ({ ...serverMotionEnvironment, ready: true, width: 390 }));
    const listen = vi.fn((callback: () => void) => {
      notify = callback;
      return detach;
    });
    const store = createMotionEnvironmentStore({ read, listen });
    const first = vi.fn(),
      second = vi.fn();
    const stopFirst = store.subscribe(first),
      stopSecond = store.subscribe(second);
    expect(read).toHaveBeenCalledTimes(1);
    expect(listen).toHaveBeenCalledTimes(1);
    const snapshot = store.getSnapshot();
    notify();
    expect(store.getSnapshot()).toBe(snapshot);
    expect(first).not.toHaveBeenCalled();
    stopFirst();
    expect(detach).not.toHaveBeenCalled();
    stopSecond();
    expect(detach).toHaveBeenCalledTimes(1);
    expect(store.getServerSnapshot()).toBe(serverMotionEnvironment);
  });
  it("notifies on actual visibility/pointer/reduced-motion changes and refreshes a later page mount", () => {
    let notify = () => {},
      snapshot = { ...serverMotionEnvironment, ready: true, width: 1440 };
    const store = createMotionEnvironmentStore({
      read: () => snapshot,
      listen: (callback) => {
        notify = callback;
        return () => {};
      }
    });
    const listener = vi.fn();
    const stop = store.subscribe(listener);
    snapshot = { ...snapshot, prefersReducedMotion: false, documentVisible: true };
    notify();
    expect(listener).toHaveBeenCalledTimes(1);
    expect(store.getSnapshot().prefersReducedMotion).toBe(false);
    stop();
    snapshot = { ...snapshot, width: 1920 };
    const stopAgain = store.subscribe(() => {});
    expect(store.getSnapshot().width).toBe(1920);
    stopAgain();
  });
});
