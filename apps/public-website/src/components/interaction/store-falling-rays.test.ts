import { describe, expect, it } from "vitest";

import {
  FALLING_RAY_COUNTS,
  createFallingRayPaths,
  fallingRayCountForWidth,
  fallingRayPoint,
  fallingRayPulseOpacity,
  fallingRayPulseProgress
} from "./store-falling-rays";

describe("Taskedin Store Download falling rays", () => {
  it("uses a restrained ray count for every Material window class", () => {
    expect([599, 600, 840, 1200, 1600].map(fallingRayCountForWidth)).toEqual([
      FALLING_RAY_COUNTS.compact,
      FALLING_RAY_COUNTS.medium,
      FALLING_RAY_COUNTS.expanded,
      FALLING_RAY_COUNTS.large,
      FALLING_RAY_COUNTS.extraLarge
    ]);
    expect(FALLING_RAY_COUNTS).toEqual({
      compact: 11,
      medium: 13,
      expanded: 15,
      large: 17,
      extraLarge: 19
    });
  });

  it("creates deterministic centered paths that fan symmetrically toward the section edges", () => {
    const first = createFallingRayPaths(15, 1200, 720);
    const second = createFallingRayPaths(15, 1200, 720);

    expect(first).toEqual(second);
    expect(first).toHaveLength(15);
    expect(first[7]).toMatchObject({ endX: 600, startX: 600 });
    expect(first[0]!.startX + first[14]!.startX).toBeCloseTo(1200, 5);
    expect(first[0]!.endX + first[14]!.endX).toBeCloseTo(1200, 5);
    expect(first[0]!.endX).toBeLessThan(first[0]!.startX);
    expect(first[14]!.endX).toBeGreaterThan(first[14]!.startX);
    expect(first.every((ray) => ray.phase >= 0 && ray.phase < 1)).toBe(true);
    expect(first.every((ray) => ray.durationMs >= 4400 && ray.durationMs <= 6800)).toBe(true);
  });

  it("moves each pulse down its cubic path and loops from its deterministic phase", () => {
    const [ray] = createFallingRayPaths(1, 600, 480);
    expect(ray).toBeDefined();
    expect(ray).toMatchObject({ endX: 300, startX: 300 });

    expect(fallingRayPoint(ray!, 0)).toEqual({ x: ray!.startX, y: ray!.startY });
    expect(fallingRayPoint(ray!, 1)).toEqual({ x: ray!.endX, y: ray!.endY });
    const midpoint = fallingRayPoint(ray!, 0.5);
    expect(midpoint.y).toBeGreaterThan(ray!.startY);
    expect(midpoint.y).toBeLessThan(ray!.endY);
    expect(fallingRayPulseProgress(0, 5000, 0.25)).toBeCloseTo(0.25, 5);
    expect(fallingRayPulseProgress(5000, 5000, 0.25)).toBeCloseTo(0.25, 5);
  });

  it("softens the start and end of every pulse cycle without dimming its travel", () => {
    expect(fallingRayPulseOpacity(0)).toBe(0);
    expect(fallingRayPulseOpacity(0.05)).toBeGreaterThan(0);
    expect(fallingRayPulseOpacity(0.05)).toBeLessThan(1);
    expect(fallingRayPulseOpacity(0.25)).toBe(1);
    expect(fallingRayPulseOpacity(0.9)).toBeGreaterThan(0);
    expect(fallingRayPulseOpacity(0.9)).toBeLessThan(1);
    expect(fallingRayPulseOpacity(1)).toBe(0);
  });
});
