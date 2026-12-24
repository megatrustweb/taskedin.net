import { describe, expect, it } from "vitest";

import { capabilityStackTarget } from "./capability-selector.client";
import {
  featureWheelCompactCardHeight,
  featureWheelCompactStackHeaderLocked,
  featureWheelCompactStackNextState,
  featureWheelCompactStackRestState,
  featureWheelCompactStackTarget
} from "./feature-wheel-compact-stack.client";

describe("FeatureWheelCompactStack helpers", () => {
  it("keeps skipped stacks out of layout until approach and remeasures on return", () => {
    let reads = 0;
    const card = {
      get offsetHeight() {
        reads++;
        return 604;
      }
    };
    const state = { compact: true, inViewport: false, motionEnabled: true };
    expect(featureWheelCompactCardHeight(card, state)).toBeNull();
    state.inViewport = true;
    expect(featureWheelCompactCardHeight(card, { ...state, compact: false })).toBeNull();
    expect(featureWheelCompactCardHeight(card, { ...state, motionEnabled: false })).toBeNull();
    expect(featureWheelCompactCardHeight(card, state, 590.75)).toBe(591);
    expect(reads).toBe(0);
    expect(featureWheelCompactCardHeight(card, state)).toBe(604);
    expect(reads).toBe(1);
    state.inViewport = false;
    expect(featureWheelCompactCardHeight(card, state, 530)).toBeNull();
    expect(reads).toBe(1);
  });

  it("reuses the capability stack target without changing its visual response", () => {
    const input = { itemDistance: 148, nextCardTop: 202, stackTop: 96 };

    expect(featureWheelCompactStackTarget(input)).toEqual(capabilityStackTarget(input));
  });

  it("provides a stable no-motion cleanup state", () => {
    expect(featureWheelCompactStackRestState()).toEqual({
      brightness: 1,
      lift: 0,
      scale: 1
    });
  });

  it("keeps at most two recessed layers as additional cards reach the same anchor", () => {
    const base = { itemDistance: 140, stackTop: 88, nextCardTop: 88 };
    const single = featureWheelCompactStackTarget(base);
    const double = featureWheelCompactStackTarget({ ...base, followingCardTop: 88 });
    expect(single.lift).toBe(-6);
    expect(double.lift).toBe(-12);
    expect(double.scale).toBeLessThan(single.scale);
    expect(
      featureWheelCompactStackTarget({
        ...base,
        nextCardTop: -7500,
        followingCardTop: -6900
      })
    ).toEqual(double);
    expect(featureWheelCompactStackTarget({ ...base, followingCardTop: 500 })).toEqual(single);
  });

  it("locks the header only while the compact stack owns the viewport", () => {
    expect(
      featureWheelCompactStackHeaderLocked({
        compact: true,
        stackBottom: 1_600,
        stackTop: 80,
        stickyTop: 88,
        viewportHeight: 844
      })
    ).toBe(true);
    expect(
      featureWheelCompactStackHeaderLocked({
        compact: true,
        stackBottom: 1_600,
        stackTop: 120,
        stickyTop: 88,
        viewportHeight: 844
      })
    ).toBe(false);
    expect(
      featureWheelCompactStackHeaderLocked({
        compact: true,
        stackBottom: 410,
        stackTop: -4_000,
        stickyTop: 88,
        viewportHeight: 844
      })
    ).toBe(false);
    expect(
      featureWheelCompactStackHeaderLocked({
        compact: false,
        stackBottom: 1_600,
        stackTop: 80,
        stickyTop: 88,
        viewportHeight: 844
      })
    ).toBe(false);
  });

  it("eases compact-card transforms toward their target instead of snapping", () => {
    expect(
      featureWheelCompactStackNextState(
        { brightness: 1, lift: 0, scale: 1 },
        { brightness: 0.92, lift: -6, scale: 0.965 }
      )
    ).toEqual({ brightness: 0.984, lift: -1.2, scale: 0.993 });
  });
});
