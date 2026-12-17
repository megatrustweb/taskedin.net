import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AntigravityBackground } from "./antigravity-background.client";
import { ANTIGRAVITY_PARTICLE_COUNTS } from "./particle-settings";
import {
  antigravityDensityTier,
  antigravityParticleTarget,
  antigravityParticleCount,
  createAntigravityParticles,
  mountAntigravityCanvas,
  stepAntigravityPoint
} from "./antigravity-canvas";

describe("Taskedin Antigravity background", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("keeps the fallback if the canvas is unavailable", () => {
    const canvas = { getContext: () => null } as unknown as HTMLCanvasElement;
    const onPaint = vi.fn();
    expect(
      mountAntigravityCanvas({} as HTMLDivElement, canvas, false, 44, onPaint)
    ).toBeUndefined();
    expect(onPaint).not.toHaveBeenCalled();
  });

  it("reports the first painted particle frame and restores static artwork on exit", () => {
    let tick: FrameRequestCallback | undefined;
    vi.stubGlobal("window", {
      innerWidth: 390,
      requestAnimationFrame: (next: FrameRequestCallback) => {
        tick = next;
        return 1;
      },
      cancelAnimationFrame: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn()
    });
    vi.stubGlobal("getComputedStyle", () => ({ getPropertyValue: () => "" }));
    vi.stubGlobal("ResizeObserver", undefined);
    const host = {
      dataset: {},
      style: { setProperty: vi.fn(), removeProperty: vi.fn() },
      getBoundingClientRect: () => ({ width: 390, height: 670 })
    } as unknown as HTMLDivElement;
    const context = {
      setTransform: vi.fn(),
      clearRect: vi.fn(),
      save: vi.fn(),
      translate: vi.fn(),
      rotate: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      stroke: vi.fn(),
      restore: vi.fn()
    };
    const canvas = { style: {}, getContext: () => context } as unknown as HTMLCanvasElement;
    const onPaint = vi.fn();
    const stop = mountAntigravityCanvas(host, canvas, false, 44, onPaint);
    expect(onPaint).not.toHaveBeenCalled();
    tick?.(100);
    tick?.(120);
    expect(onPaint.mock.calls).toEqual([[true]]);
    expect(onPaint.mock.invocationCallOrder[0]).toBeGreaterThan(
      context.stroke.mock.invocationCallOrder[0]!
    );
    stop?.();
    expect(onPaint.mock.calls).toEqual([[true], [false]]);
  });

  it("server-renders a complete static-safe decorative layer before enhancement", () => {
    const markup = renderToStaticMarkup(<AntigravityBackground intensity={48} />);

    expect(markup).toContain('aria-hidden="true"');
    expect(markup).toContain('data-antigravity-state="static"');
    expect(markup).toContain('data-antigravity-pointer="idle"');
    expect(markup).toContain('data-antigravity-density="compact"');
    expect(markup).toContain(`data-antigravity-count="${ANTIGRAVITY_PARTICLE_COUNTS.compact}"`);
    expect(markup).toContain("<canvas");
  });

  it("adapts particle density to every Material window class", () => {
    expect([
      antigravityDensityTier(599),
      antigravityDensityTier(600),
      antigravityDensityTier(840),
      antigravityDensityTier(1200),
      antigravityDensityTier(1600)
    ]).toEqual(["compact", "medium", "expanded", "large", "extraLarge"]);
    expect([599, 600, 840, 1200, 1600].map(antigravityParticleCount)).toEqual([
      180, 240, 300, 380, 460
    ]);
  });

  it("creates a deterministic depth field of varied capsule particles", () => {
    const first = createAntigravityParticles(32, 640, 360);
    const second = createAntigravityParticles(32, 640, 360);

    expect(first).toEqual(second);
    expect(first).toHaveLength(32);
    expect(first.every((particle) => particle.size >= 0.72 && particle.size <= 2)).toBe(true);
    expect(first.every((particle) => particle.baseX >= 0 && particle.baseX <= 640)).toBe(true);
    expect(first.every((particle) => particle.baseY >= 0 && particle.baseY <= 360)).toBe(true);
    expect(first.every((particle) => particle.baseZ >= -1 && particle.baseZ <= 1)).toBe(true);
    expect(new Set(first.map((particle) => particle.colorIndex))).toEqual(new Set([0, 1]));
  });

  it("pulls only nearby field particles into the pointer-centered wave ring", () => {
    const [template] = createAntigravityParticles(1, 640, 360);
    expect(template).toBeDefined();
    const center = { x: 320, y: 180 };
    const near = {
      ...template!,
      baseX: 360,
      baseY: 180,
      currentX: 360,
      currentY: 180,
      currentZ: 0,
      ringOffset: 0
    };
    const far = { ...near, baseX: 40, baseY: 40, currentX: 40, currentY: 40 };
    const nearTarget = antigravityParticleTarget(
      near,
      center,
      { height: 360, width: 640 },
      100,
      86,
      0
    );
    const farTarget = antigravityParticleTarget(
      far,
      center,
      { height: 360, width: 640 },
      100,
      86,
      0
    );

    expect(Math.hypot(nearTarget.x - center.x, nearTarget.y - center.y)).toBeGreaterThan(90);
    expect(Math.hypot(nearTarget.x - center.x, nearTarget.y - center.y)).toBeLessThan(110);
    expect(farTarget).toMatchObject({ x: far.baseX, y: far.baseY, z: far.baseZ });
  });

  it("eases the field center toward the pointer without overshooting", () => {
    const target = { x: 440, y: 260 };
    let current = { x: 100, y: 100 };

    for (let frame = 0; frame < 240; frame += 1) {
      const next = stepAntigravityPoint(current, target, 1 / 60);
      expect(next.x).toBeGreaterThanOrEqual(current.x);
      expect(next.x).toBeLessThanOrEqual(target.x);
      expect(next.y).toBeGreaterThanOrEqual(current.y);
      expect(next.y).toBeLessThanOrEqual(target.y);
      current = next;
    }

    expect(current.x).toBeCloseTo(target.x, 1);
    expect(current.y).toBeCloseTo(target.y, 1);
  });
});
