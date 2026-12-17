import { afterEach, describe, expect, it, vi } from "vitest";

import { createStoreFallingRaysEngine } from "./store-falling-rays-engine.client";

function createCanvasContext() {
  const gradient = { addColorStop: vi.fn() };
  return {
    beginPath: vi.fn(),
    bezierCurveTo: vi.fn(),
    clearRect: vi.fn(),
    createRadialGradient: vi.fn(() => gradient),
    drawImage: vi.fn(),
    fillRect: vi.fn(),
    lineTo: vi.fn(),
    moveTo: vi.fn(),
    setTransform: vi.fn(),
    stroke: vi.fn()
  } as unknown as CanvasRenderingContext2D;
}

function createCanvas(context: CanvasRenderingContext2D, width = 1024, height = 640) {
  return {
    dataset: {} as DOMStringMap,
    getBoundingClientRect: () => ({ height, width }),
    getContext: () => context,
    height: 0,
    width: 0
  } as unknown as HTMLCanvasElement;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Store Download falling-rays canvas engine", () => {
  it("renders moving rays as trails without circular glow-head images", () => {
    const targetContext = createCanvasContext();
    const targetCanvas = createCanvas(targetContext);

    vi.stubGlobal("getComputedStyle", () => ({ getPropertyValue: () => "" }));
    vi.stubGlobal("document", {
      createElement: () => createCanvas(createCanvasContext(), 0, 0),
      documentElement: {}
    });
    vi.stubGlobal(
      "ResizeObserver",
      class {
        disconnect = vi.fn();
        observe = vi.fn();
      }
    );
    vi.stubGlobal(
      "MutationObserver",
      class {
        disconnect = vi.fn();
        observe = vi.fn();
      }
    );
    vi.stubGlobal("window", {
      addEventListener: vi.fn(),
      cancelAnimationFrame: vi.fn(),
      devicePixelRatio: 1,
      innerWidth: 1024,
      matchMedia: () => ({ addEventListener: vi.fn(), removeEventListener: vi.fn() }),
      removeEventListener: vi.fn(),
      requestAnimationFrame: vi.fn(() => 1)
    });

    const controller = createStoreFallingRaysEngine(targetCanvas, {
      intensity: 52,
      playbackState: "disabled"
    });

    expect(targetContext.drawImage).toHaveBeenCalledTimes(1);
    controller.destroy();
  });
});
