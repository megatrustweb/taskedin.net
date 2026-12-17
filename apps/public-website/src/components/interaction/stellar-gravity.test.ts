import { afterEach, describe, expect, it, vi } from "vitest";

import { gravityStarCount, mountGravityCanvas } from "./stellar-gravity";

afterEach(() => {
  vi.unstubAllGlobals();
});

function field(interactive = false, canCache = true, observed = false) {
  function brush() {
    return {
      setTransform: vi.fn(),
      clearRect: vi.fn(),
      drawImage: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      arc: vi.fn(),
      fill: vi.fn(),
      save: vi.fn(),
      restore: vi.fn()
    };
  }

  const main = brush();
  const atlas = brush();
  const bounds = { width: 390, height: 670, left: 0, top: 0 };
  const host = { dataset: {}, getBoundingClientRect: () => bounds } as unknown as HTMLDivElement;
  const canvas = { getContext: () => main } as unknown as HTMLCanvasElement;
  let draw: FrameRequestCallback | undefined;
  let observe: (entries: { isIntersecting: boolean }[]) => void;
  const disconnect = vi.fn();
  const resize = vi.fn();
  const browser = {
    innerWidth: bounds.width,
    devicePixelRatio: 2,
    addEventListener: vi.fn((event: string, callback: () => void) => {
      if (event === "resize") resize.mockImplementation(callback);
    }),
    removeEventListener: vi.fn(),
    requestAnimationFrame: vi.fn((callback: FrameRequestCallback) => {
      draw = callback;
      return 1;
    }),
    cancelAnimationFrame: vi.fn(() => {
      draw = undefined;
    })
  };
  vi.stubGlobal("window", browser);
  vi.stubGlobal("document", {
    createElement: () => ({ getContext: () => (canCache ? atlas : null) })
  });
  const styles = vi.fn(() => ({ getPropertyValue: () => "" }));
  vi.stubGlobal("getComputedStyle", styles);
  let measure: () => void;
  class Sizes {
    constructor(callback: ResizeObserverCallback) {
      measure = () => callback([{ contentRect: bounds } as ResizeObserverEntry], this);
    }
    observe = vi.fn();
    unobserve = vi.fn();
    disconnect = vi.fn();
  }
  vi.stubGlobal("ResizeObserver", observed ? Sizes : undefined);
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(callback: typeof observe) {
        observe = callback;
      }
      observe = vi.fn();
      disconnect = disconnect;
    }
  );
  const onPaint = vi.fn();
  const cleanup = mountGravityCanvas(host, canvas, interactive, onPaint);
  return {
    onPaint,
    main,
    atlas,
    browser,
    disconnect,
    cleanup,
    styles,
    measure: () => measure(),
    resize,
    tick: (time: number) => draw?.(time),
    visible: (isIntersecting: boolean) => observe([{ isIntersecting }])
  };
}

describe("Gravity canvas", () => {
  it("keeps the static pattern through startup, then restores it on cleanup", () => {
    const f = field(false, true, true);
    f.visible(true);
    f.tick(0);
    expect(f.onPaint).not.toHaveBeenCalled();
    f.measure();
    f.tick(40);
    f.tick(80);
    expect(f.onPaint.mock.calls).toEqual([[true]]);
    expect(f.onPaint.mock.invocationCallOrder[0]).toBeGreaterThan(
      f.main.drawImage.mock.invocationCallOrder[0]!
    );
    f.cleanup?.();
    expect(f.onPaint.mock.calls).toEqual([[true], [false]]);
  });

  it("waits for measured dimensions before reading styles or building the atlas", () => {
    const f = field(false, true, true);
    expect(f.styles).not.toHaveBeenCalled();
    f.measure();
    f.measure();
    expect(f.styles).toHaveBeenCalledOnce();
    expect(f.atlas.fill).toHaveBeenCalledOnce();
    f.cleanup?.();
    f.browser.devicePixelRatio = 1;
    f.measure();
    expect(f.styles).toHaveBeenCalledOnce();
  });

  it("paints one glow atlas, respects mobile frame timing and suspends outside the viewport", () => {
    const f = field();
    expect(f.browser.requestAnimationFrame).not.toHaveBeenCalled();
    f.visible(true);
    f.tick(0);
    f.tick(1000 / 60);
    f.tick(1000 / 30);
    expect(f.main.clearRect).toHaveBeenCalledTimes(2);
    expect(f.main.drawImage).toHaveBeenCalledTimes(gravityStarCount(390) * 2);
    expect(f.main.fill).not.toHaveBeenCalled();
    f.resize();
    expect(f.atlas.fill).toHaveBeenCalledOnce();
    f.browser.devicePixelRatio = 1;
    f.resize();
    expect(f.atlas.fill).toHaveBeenCalledTimes(2);
    f.visible(false);
    f.tick(200);
    expect(f.main.clearRect).toHaveBeenCalledTimes(2);
    f.visible(true);
    f.tick(220);
    expect(f.main.clearRect).toHaveBeenCalledTimes(3);
    f.cleanup?.();
    expect(f.disconnect).toHaveBeenCalledOnce();
    f.visible(true);
    f.tick(300);
    expect(f.main.clearRect).toHaveBeenCalledTimes(3);
  });

  it("keeps the original fine-pointer cadence and falls back to paths if caching fails", () => {
    const f = field(true, false);
    f.visible(true);
    f.tick(0);
    f.tick(1000 / 60);
    expect(f.main.fill).toHaveBeenCalledTimes(gravityStarCount(390) * 2);
    expect(f.main.drawImage).not.toHaveBeenCalled();
    f.cleanup?.();
  });
});
