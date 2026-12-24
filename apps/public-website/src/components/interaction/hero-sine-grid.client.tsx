"use client";

import { useEffect, useRef } from "react";

import type { MotionPlaybackState } from "../../lib/motion-policy";

import {
  drawHeroSineGrid,
  heroSineGridLayout,
  HERO_SINE_GRID_LIGHT_PALETTE,
  type HeroSineGridPalette,
  type HeroSineGridRenderOptions,
  type HeroSineGridRgb
} from "./hero-grid-paint";
export * from "./hero-grid-paint";

export function heroSineGridState(
  inViewport: boolean,
  state: MotionPlaybackState
): MotionPlaybackState {
  return inViewport ? state : "disabled";
}

export function shouldInitializeHeroSineGrid(state: MotionPlaybackState) {
  return state !== "disabled";
}

type HeroSineGridStyleSource = {
  getPropertyValue: (name: string) => string;
};

type HeroSineGridAppearanceSubscription = {
  createMutationObserver?: (
    callback: MutationCallback
  ) => Pick<MutationObserver, "disconnect" | "observe">;
  refreshPalette: () => void;
  root: Node;
  systemScheme: Pick<MediaQueryList, "addEventListener" | "removeEventListener">;
};

function parseHeroSineGridRgb(value: string): HeroSineGridRgb | null {
  const normalized = value.trim();
  const shortHex = /^#([\da-f])([\da-f])([\da-f])$/i.exec(normalized);
  if (shortHex) {
    return shortHex.slice(1).map((channel) => Number.parseInt(`${channel}${channel}`, 16)) as [
      number,
      number,
      number
    ];
  }

  const longHex = /^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(normalized);
  if (longHex) {
    return longHex.slice(1).map((channel) => Number.parseInt(channel, 16)) as [
      number,
      number,
      number
    ];
  }

  const rgb = /^rgba?\(([^)]+)\)$/i.exec(normalized);
  if (!rgb) return null;
  const channels = rgb[1]!
    .split("/")[0]!
    .trim()
    .split(/[\s,]+/)
    .filter(Boolean)
    .slice(0, 3)
    .map(Number);
  if (channels.length !== 3 || channels.some((channel) => !Number.isFinite(channel))) return null;
  if (channels.some((channel) => channel < 0 || channel > 255)) return null;
  return channels.map(Math.round) as [number, number, number];
}

export function heroSineGridPalette(style?: HeroSineGridStyleSource): HeroSineGridPalette {
  if (!style) return HERO_SINE_GRID_LIGHT_PALETTE;

  const strokeColor = style.getPropertyValue("--home-sine-grid-stroke").trim();
  return {
    leadingColor:
      parseHeroSineGridRgb(style.getPropertyValue("--home-sine-grid-glow-leading")) ??
      HERO_SINE_GRID_LIGHT_PALETTE.leadingColor,
    peakColor:
      parseHeroSineGridRgb(style.getPropertyValue("--home-sine-grid-glow-peak")) ??
      HERO_SINE_GRID_LIGHT_PALETTE.peakColor,
    strokeColor: parseHeroSineGridRgb(strokeColor)
      ? strokeColor
      : HERO_SINE_GRID_LIGHT_PALETTE.strokeColor,
    trailingColor:
      parseHeroSineGridRgb(style.getPropertyValue("--home-sine-grid-glow-trailing")) ??
      HERO_SINE_GRID_LIGHT_PALETTE.trailingColor
  };
}

export function subscribeToHeroSineGridAppearance({
  createMutationObserver = (callback) => new MutationObserver(callback),
  refreshPalette,
  root,
  systemScheme
}: HeroSineGridAppearanceSubscription) {
  const schemeObserver = createMutationObserver(refreshPalette);
  schemeObserver.observe(root, {
    attributeFilter: ["data-public-color-scheme"],
    attributes: true
  });
  systemScheme.addEventListener("change", refreshPalette);

  return () => {
    schemeObserver.disconnect();
    systemScheme.removeEventListener("change", refreshPalette);
  };
}

export function HeroSineGrid({
  color,
  state,
  scale = 1
}: Readonly<{ state: MotionPlaybackState; scale?: number; color?: string }>) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const initialized = useRef(false);
  const wideDensity = heroSineGridLayout(1440, 885, scale);
  const options = useRef({ scale, color });
  const repaint = useRef<(() => void) | null>(null);

  // An editor slider must not unmount the canvas or reveal its fallback
  // between samples. Repaint the existing surface even when paused.
  useEffect(() => {
    options.current = { scale, color };
    repaint.current?.();
  }, [scale, color]);

  useEffect(() => {
    if (!shouldInitializeHeroSineGrid(state)) return;
    const canvas = canvasRef.current;
    const backdrop = canvas?.closest<HTMLElement>(".home-hero__backdrop, .section-art__runtime");
    if (!canvas || !backdrop || typeof ResizeObserver === "undefined") return;

    let animationFrame = 0;
    let lastFrameMs = -Infinity;
    const renderOptions: HeroSineGridRenderOptions = {
      scale: options.current.scale,
      deviceScale: 1,
      height: 0,
      palette: HERO_SINE_GRID_LIGHT_PALETTE,
      width: 0
    };
    const draw = (timeMs: number) => {
      lastFrameMs = timeMs;
      if (
        drawHeroSineGrid(canvas, timeMs, renderOptions) &&
        backdrop.dataset.heroSineEnhanced !== "true"
      ) {
        backdrop.dataset.heroSineEnhanced = "true";
      }
    };
    const tick = (timeMs: number) => {
      if (timeMs - lastFrameMs >= 32) draw(timeMs);
      animationFrame = window.requestAnimationFrame(tick);
    };
    // Use the first observed size instead of forcing layout and immediately
    // drawing the grid again when ResizeObserver delivers its initial entry.
    const resizeObserver = new ResizeObserver(([entry]) => {
      if (!entry) return;
      const { width, height } = entry.contentRect;
      const deviceScale = Math.min(window.devicePixelRatio || 1, 1.75);
      if (
        width === renderOptions.width &&
        height === renderOptions.height &&
        deviceScale === renderOptions.deviceScale
      )
        return;
      Object.assign(renderOptions, { width, height, deviceScale });
      if (width < 1 || height < 1) {
        window.cancelAnimationFrame(animationFrame);
        animationFrame = 0;
        return;
      }
      refreshPalette();
      if (state === "running" && !animationFrame)
        animationFrame = window.requestAnimationFrame(tick);
    });
    const refreshPalette = () => {
      if (renderOptions.width < 1 || renderOptions.height < 1) return;
      renderOptions.scale = options.current.scale;
      renderOptions.palette = heroSineGridPalette(window.getComputedStyle(canvas));
      const tint = options.current.color;
      if (tint && parseHeroSineGridRgb(tint)) {
        renderOptions.palette.strokeColor = tint;
      }
      draw(state === "paused" && Number.isFinite(lastFrameMs) ? lastFrameMs : performance.now());
    };
    repaint.current = refreshPalette;
    const systemScheme = window.matchMedia("(prefers-color-scheme: dark)");

    // The Device Hero already has a server-rendered grid. Let the first
    // frame settle before initializing its canvas. Keep live edits immediate.
    const idle =
      backdrop.classList.contains("home-hero__backdrop") &&
      !initialized.current &&
      !backdrop.closest('[data-admin-preview="true"]') &&
      typeof window.requestIdleCallback === "function" &&
      typeof window.cancelIdleCallback === "function";
    const start = () => {
      initialized.current = true;
      // The bitmap is DPR-scaled. Measure its host so a delayed or missing
      // stylesheet can't feed the growing bitmap back into the next resize.
      resizeObserver.observe(backdrop);
    };
    const pending = idle ? window.requestIdleCallback(start, { timeout: 700 }) : undefined;
    if (!idle) start();
    const unsubscribeAppearance = subscribeToHeroSineGridAppearance({
      refreshPalette,
      root: document.documentElement,
      systemScheme
    });

    return () => {
      if (pending !== undefined) window.cancelIdleCallback(pending);
      repaint.current = null;
      window.cancelAnimationFrame(animationFrame);
      resizeObserver.disconnect();
      unsubscribeAppearance();
      backdrop.removeAttribute("data-hero-sine-enhanced");
    };
  }, [state]);

  return (
    <canvas
      className="home-hero__sine-grid"
      style={{
        position: "absolute",
        inset: 0,
        inlineSize: "100%",
        blockSize: "100%",
        pointerEvents: "none"
      }}
      data-hero-sine-grid-cell-wave="half"
      data-hero-sine-grid-horizontal={wideDensity.horizontal}
      data-hero-sine-grid-state={state}
      data-hero-sine-grid-vertical={wideDensity.vertical}
      ref={canvasRef}
    />
  );
}
