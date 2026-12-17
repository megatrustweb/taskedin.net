import { describe, expect, it } from "vitest";

import {
  capabilityStackShouldSchedule,
  createCapabilityStackFrameScheduler
} from "./capability-selector.client";

type CapabilityStackScheduler = (input: {
  inViewport: boolean;
  motionEnabled: boolean;
  stackLayout: boolean;
}) => boolean;

function frameHarness() {
  let nextId = 1;
  const callbacks = new Map<number, () => void>();
  return {
    cancelFrame(frameId: number) {
      callbacks.delete(frameId);
    },
    flush() {
      const pending = [...callbacks.values()];
      callbacks.clear();
      pending.forEach((callback) => callback());
    },
    requestFrame(callback: () => void) {
      const frameId = nextId++;
      callbacks.set(frameId, callback);
      return frameId;
    }
  };
}

describe("capability selector stack scheduling", () => {
  it("keeps below-fold geometry dormant until the compact stack approaches the viewport", () => {
    const shouldSchedule: CapabilityStackScheduler = capabilityStackShouldSchedule;

    expect(shouldSchedule({ inViewport: false, motionEnabled: true, stackLayout: true })).toBe(
      false
    );
    expect(shouldSchedule({ inViewport: true, motionEnabled: true, stackLayout: true })).toBe(true);
    expect(shouldSchedule({ inViewport: true, motionEnabled: false, stackLayout: true })).toBe(
      false
    );
    expect(shouldSchedule({ inViewport: true, motionEnabled: true, stackLayout: false })).toBe(
      false
    );
  });

  it("ignores queued intersection delivery after the effect is disposed", () => {
    const frames = frameHarness();
    const renderedState = { scale: 1 };
    const target = {};
    const scheduler = createCapabilityStackFrameScheduler({
      cancelFrame: frames.cancelFrame,
      initiallyInViewport: false,
      onFrame: () => {
        renderedState.scale = 0.96;
        return false;
      },
      requestFrame: frames.requestFrame
    });

    scheduler.dispose();
    scheduler.updateIntersections([{ isIntersecting: true, target }], target);
    scheduler.scheduleIfActive();
    frames.flush();

    expect(renderedState.scale).toBe(1);
  });

  it("uses the newest record when one observer batch crosses the viewport boundary twice", () => {
    const frames = frameHarness();
    const renderedState = { scale: 1 };
    const target = {};
    const scheduler = createCapabilityStackFrameScheduler({
      cancelFrame: frames.cancelFrame,
      initiallyInViewport: false,
      onFrame: () => {
        renderedState.scale = 0.96;
        return false;
      },
      requestFrame: frames.requestFrame
    });

    scheduler.updateIntersections(
      [
        { isIntersecting: true, target },
        { isIntersecting: false, target }
      ],
      target
    );
    frames.flush();
    expect(renderedState.scale).toBe(1);

    scheduler.updateIntersections(
      [
        { isIntersecting: false, target },
        { isIntersecting: true, target }
      ],
      target
    );
    frames.flush();
    expect(renderedState.scale).toBe(0.96);
  });
});
