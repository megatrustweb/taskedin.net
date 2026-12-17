import { describe, expect, it } from "vitest";

import {
  advanceMagneticPointer,
  magneticPointerHasSettled,
  type MagneticPointerPoint,
  type MagneticPointerState
} from "./magnetic-pointer-motion";

const restingState: MagneticPointerState = {
  velocityX: 0,
  velocityY: 0,
  x: 0,
  y: 0
};

function settleToward(target: MagneticPointerPoint) {
  let state = restingState;
  for (let frame = 0; frame < 240 && !magneticPointerHasSettled(state, target); frame += 1) {
    state = advanceMagneticPointer(state, target, 1_000 / 60);
  }
  return state;
}

describe("magnetic pointer motion", () => {
  it("starts with a delayed pull instead of jumping to the pointer", () => {
    const target = { x: 240, y: 120 };
    const firstFrame = advanceMagneticPointer(restingState, target, 1_000 / 60);

    expect(firstFrame.x).toBeGreaterThan(0);
    expect(firstFrame.y).toBeGreaterThan(0);
    expect(firstFrame.x).toBeLessThan(target.x * 0.1);
    expect(firstFrame.y).toBeLessThan(target.y * 0.1);
  });

  it("magnetically settles with the decoration center at the pointer target", () => {
    const target = { x: -180, y: 260 };
    const settled = settleToward(target);

    expect(settled).toEqual({ velocityX: 0, velocityY: 0, ...target });
    expect(magneticPointerHasSettled(settled, target)).toBe(true);
  });

  it("caps long frames so a delayed browser frame cannot make the circle jump", () => {
    const target = { x: 300, y: -160 };

    expect(advanceMagneticPointer(restingState, target, 500)).toEqual(
      advanceMagneticPointer(restingState, target, 1_000 / 30)
    );
  });
});
