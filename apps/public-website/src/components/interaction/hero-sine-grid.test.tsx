import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { HeroSineGrid } from "./hero-sine-grid.client";

vi.mock("react", async (importOriginal) => {
  const react = await importOriginal<typeof React>();
  return { ...react, useEffect: vi.fn(), useRef: vi.fn(react.useRef) };
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("Hero grid surface", () => {
  it("keeps the backing bitmap out of layout before the section stylesheet arrives", () => {
    const html = renderToStaticMarkup(<HeroSineGrid state="paused" />);
    expect(html).toContain("position:absolute");
    expect(html).toContain("inline-size:100%");
    expect(html).toContain("block-size:100%");
  });

  it("measures the host once per size, independently of high-DPI bitmap writes", () => {
    const host = { classList: { contains: () => false }, dataset: {}, removeAttribute: vi.fn() };
    const brush = {
      clearRect: vi.fn(),
      setTransform: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      quadraticCurveTo: vi.fn(),
      stroke: vi.fn(),
      createLinearGradient: () => ({ addColorStop: vi.fn() })
    };
    const canvas = {
      closest: () => host,
      dataset: {},
      getContext: () => brush,
      width: 300,
      height: 150
    };
    vi.mocked(React.useRef).mockReturnValueOnce({ current: canvas });
    const observe = vi.fn();
    const disconnect = vi.fn();
    let resize!: (width: number, height: number) => void;
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(callback: ResizeObserverCallback) {
          resize = (width, height) =>
            callback([{ contentRect: { width, height } } as ResizeObserverEntry], this);
        }
        observe = observe;
        disconnect = disconnect;
        unobserve = vi.fn();
      }
    );
    let changeTheme!: () => void;
    vi.stubGlobal(
      "MutationObserver",
      class {
        constructor(callback: () => void) {
          changeTheme = callback;
        }
        observe = vi.fn();
        disconnect = vi.fn();
      }
    );
    vi.stubGlobal("document", { documentElement: {} });
    const getComputedStyle = vi.fn(() => ({ getPropertyValue: () => "" }));
    vi.stubGlobal("window", {
      getComputedStyle,
      devicePixelRatio: 2,
      cancelAnimationFrame: vi.fn(),
      matchMedia: () => ({ addEventListener: vi.fn(), removeEventListener: vi.fn() })
    });
    renderToStaticMarkup(<HeroSineGrid state="paused" />);
    const cleanups = vi.mocked(React.useEffect).mock.calls.map(([setup]) => setup());
    expect(observe.mock.calls[0]?.[0]).toBe(host);
    changeTheme();
    expect(getComputedStyle).not.toHaveBeenCalled();
    resize(390, 680);
    expect(canvas.width).toBe(683);
    expect(canvas.height).toBe(1190);
    resize(390, 680);
    expect(brush.clearRect).toHaveBeenCalledTimes(1);
    resize(0, 0);
    changeTheme();
    expect(getComputedStyle).toHaveBeenCalledTimes(1);
    resize(680, 390);
    expect(canvas.width).toBe(1190);
    expect(brush.clearRect).toHaveBeenCalledTimes(2);
    changeTheme();
    expect(brush.clearRect).toHaveBeenCalledTimes(3);
    for (const cleanup of cleanups) cleanup?.();
    expect(disconnect).toHaveBeenCalledOnce();
  });
});
