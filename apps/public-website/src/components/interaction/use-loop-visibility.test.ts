import { describe, expect, it } from "vitest";

import { isLoopIntersectionVisible } from "./use-loop-visibility.client";

describe("loop visibility boundary", () => {
  it("runs loops only while the observed section intersects the viewport", () => {
    expect(isLoopIntersectionVisible({ intersectionRatio: 0.25, isIntersecting: true })).toBe(true);
    expect(isLoopIntersectionVisible({ intersectionRatio: 0, isIntersecting: false })).toBe(false);
  });

  it("does not infer visibility from a stale positive ratio", () => {
    expect(isLoopIntersectionVisible({ intersectionRatio: 0.25, isIntersecting: false })).toBe(
      false
    );
  });
});
