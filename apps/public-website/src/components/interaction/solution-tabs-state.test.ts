import { describe, expect, it } from "vitest";

import { solutionSwipeStep } from "./solution-tabs-state";

describe("solution image swipes", () => {
  it.each([
    ["ltr", -80, 1],
    ["ltr", 40, -1],
    ["rtl", -80, -1],
    ["rtl", 40, 1]
  ] as const)("handles %s swipes by %i pixels", (direction, dx, expected) => {
    expect(solutionSwipeStep(dx, 8, direction)).toBe(expected);
  });

  it.each([
    [0, 0],
    [39, 0],
    [-39, -2],
    [60, 40],
    [40, -160],
    [-100, 130]
  ])("ignores taps and vertical or diagonal movement (%i, %i)", (dx, dy) => {
    expect(solutionSwipeStep(dx, dy, "ltr")).toBe(0);
    expect(solutionSwipeStep(dx, dy, "rtl")).toBe(0);
  });
});
