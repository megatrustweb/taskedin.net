import { describe, expect, it } from "vitest";
import { nextFocusIndex, preferredInitialFocus } from "./use-focus-trap";

describe("nextFocusIndex", () => {
  it("wraps forward and backward within the focusable list", () => {
    expect(nextFocusIndex(0, 3, false)).toBe(1);
    expect(nextFocusIndex(2, 3, false)).toBe(0);
    expect(nextFocusIndex(0, 3, true)).toBe(2);
    expect(nextFocusIndex(1, 3, true)).toBe(0);
  });

  it("reports an empty focusable list", () => {
    expect(nextFocusIndex(0, 0, false)).toBe(-1);
  });

  it("prefers an explicit safe initial action over the first focusable control", () => {
    const first = {} as HTMLElement;
    const preferred = {} as HTMLElement;

    expect(preferredInitialFocus(preferred, [first])).toBe(preferred);
    expect(preferredInitialFocus(null, [first])).toBe(first);
  });
});
