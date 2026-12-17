import type { MotionPlaybackState } from "../../lib/motion-policy";
import { sectionEffectScale } from "./section-effect-scale";
import {
  createFallingRayPaths,
  fallingRayCountForWidth,
  fallingRayPoint,
  fallingRayPulseOpacity,
  fallingRayPulseProgress,
  type FallingRayPath
} from "./store-falling-rays";

const FRAME_INTERVAL_MS = 1000 / 30;
const MAX_PIXEL_RATIO = 1.25;
const OUTER_TRAIL_LENGTH = 0.18;
const INNER_TRAIL_LENGTH = 0.085;
const STATIC_ELAPSED_MS = 1_400;

type RayPalette = {
  halo: string;
  primary: string;
  rail: string;
  secondary: string;
};

export type StoreFallingRaysController = {
  destroy: () => void;
  setIntensity: (intensity: number) => void;
  setPlaybackState: (state: MotionPlaybackState) => void;
};

function clamp(value: number, minimum: number, maximum: number) {
  return Math.min(maximum, Math.max(minimum, value));
}

function cssToken(styles: CSSStyleDeclaration, name: string, fallback: string) {
  return styles.getPropertyValue(name).trim() || fallback;
}

function readPalette(canvas: HTMLCanvasElement): RayPalette {
  const styles = getComputedStyle(canvas);
  return {
    halo: cssToken(styles, "--home-store-ray-halo", "#c4b5fd"),
    primary: cssToken(styles, "--home-store-ray-primary", "#71509c"),
    rail: cssToken(styles, "--home-store-ray-base", "#8069a0"),
    secondary: cssToken(styles, "--home-store-ray-secondary", "#6ebbb9")
  };
}

function traceFullRay(context: CanvasRenderingContext2D, ray: FallingRayPath) {
  context.beginPath();
  context.moveTo(ray.startX, ray.startY);
  context.bezierCurveTo(
    ray.control1X,
    ray.control1Y,
    ray.control2X,
    ray.control2Y,
    ray.endX,
    ray.endY
  );
}

function tracePartialRay(
  context: CanvasRenderingContext2D,
  ray: FallingRayPath,
  fromProgress: number,
  toProgress: number
) {
  const steps = 4;
  const first = fallingRayPoint(ray, fromProgress);
  context.beginPath();
  context.moveTo(first.x, first.y);
  for (let step = 1; step <= steps; step += 1) {
    const point = fallingRayPoint(ray, fromProgress + (toProgress - fromProgress) * (step / steps));
    context.lineTo(point.x, point.y);
  }
}

function createRailCache(
  rays: FallingRayPath[],
  palette: RayPalette,
  width: number,
  height: number,
  pixelRatio: number,
  alphaScale: number
) {
  const cache = document.createElement("canvas");
  cache.width = Math.round(width * pixelRatio);
  cache.height = Math.round(height * pixelRatio);
  const context = cache.getContext("2d");
  if (!context) return cache;
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  context.globalAlpha = 0.14 * alphaScale;
  context.lineCap = "round";
  context.strokeStyle = palette.rail;
  for (const ray of rays) {
    context.lineWidth = ray.width * 0.72;
    traceFullRay(context, ray);
    context.stroke();
  }
  return cache;
}

export function createStoreFallingRaysEngine(
  canvas: HTMLCanvasElement,
  options: Readonly<{ intensity: number; playbackState: MotionPlaybackState }>
): StoreFallingRaysController {
  const context = canvas.getContext("2d");
  if (!context) {
    canvas.dataset.fallingRaysLoadState = "unavailable";
    return { destroy() {}, setIntensity() {}, setPlaybackState() {} };
  }

  let alphaScale = clamp(options.intensity / 52, 0.56, 1.08);
  let elapsedMs = STATIC_ELAPSED_MS;
  let frame = 0;
  let height = 1;
  let lastFrameTime: number | null = null;
  let lastPaintTime = -FRAME_INTERVAL_MS;
  let palette = readPalette(canvas);
  const layerScale = sectionEffectScale(getComputedStyle(canvas));
  let pixelRatio = 1;
  let playbackState = options.playbackState;
  let railCache = document.createElement("canvas");
  let rays: FallingRayPath[] = [];
  let width = 1;

  const paint = () => {
    context.clearRect(0, 0, width, height);
    context.drawImage(railCache, 0, 0, width, height);
    context.lineCap = "round";
    rays.forEach((ray, index) => {
      const progress = fallingRayPulseProgress(elapsedMs, ray.durationMs, ray.phase);
      const opacity = fallingRayPulseOpacity(progress) * alphaScale;
      if (opacity <= 0.002) return;
      const color = index % 3 === 1 ? palette.secondary : palette.primary;

      context.globalAlpha = opacity * 0.2;
      context.strokeStyle = palette.halo;
      context.lineWidth = ray.width * 4.8;
      tracePartialRay(context, ray, Math.max(0, progress - OUTER_TRAIL_LENGTH), progress);
      context.stroke();

      context.globalAlpha = opacity * 0.86;
      context.strokeStyle = color;
      context.lineWidth = ray.width * 1.45;
      tracePartialRay(context, ray, Math.max(0, progress - INNER_TRAIL_LENGTH), progress);
      context.stroke();
    });
    context.globalAlpha = 1;
  };

  const rebuildCaches = () => {
    railCache = createRailCache(rays, palette, width, height, pixelRatio, alphaScale);
  };

  const resize = () => {
    const bounds = canvas.getBoundingClientRect();
    const nextWidth = Math.max(1, bounds.width);
    const nextHeight = Math.max(1, bounds.height);
    const nextPixelRatio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
    if (width === nextWidth && height === nextHeight && pixelRatio === nextPixelRatio) return;
    width = nextWidth;
    height = nextHeight;
    pixelRatio = nextPixelRatio;
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    rays = createFallingRayPaths(fallingRayCountForWidth(window.innerWidth), width, height);
    if (layerScale !== 1) {
      rays = rays.map((ray) => ({ ...ray, width: ray.width * layerScale }));
    }
    canvas.dataset.fallingRaysCount = String(rays.length);
    rebuildCaches();
    paint();
  };

  const refreshPalette = () => {
    palette = readPalette(canvas);
    rebuildCaches();
    paint();
  };

  const renderFrame = (time: number) => {
    if (lastFrameTime !== null) elapsedMs += Math.min(100, time - lastFrameTime);
    lastFrameTime = time;
    if (time - lastPaintTime >= FRAME_INTERVAL_MS) {
      lastPaintTime = time;
      paint();
    }
    frame = window.requestAnimationFrame(renderFrame);
  };

  const setPlaybackState = (nextState: MotionPlaybackState) => {
    canvas.dataset.fallingRaysState = nextState;
    if (playbackState === nextState && (nextState !== "running" || frame !== 0)) return;
    playbackState = nextState;
    window.cancelAnimationFrame(frame);
    frame = 0;
    lastFrameTime = null;
    if (nextState === "running") frame = window.requestAnimationFrame(renderFrame);
  };

  resize();
  canvas.dataset.fallingRaysLoadState = "loaded";
  canvas.dataset.fallingRaysReady = "true";
  setPlaybackState(playbackState);

  const resizeObserver = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(resize);
  resizeObserver?.observe(canvas);
  const schemeObserver =
    typeof MutationObserver === "undefined" ? null : new MutationObserver(refreshPalette);
  schemeObserver?.observe(document.documentElement, {
    attributeFilter: ["data-public-color-scheme"],
    attributes: true
  });
  const systemScheme = window.matchMedia("(prefers-color-scheme: dark)");
  systemScheme.addEventListener("change", refreshPalette);
  window.addEventListener("resize", resize);

  return {
    destroy() {
      window.cancelAnimationFrame(frame);
      resizeObserver?.disconnect();
      schemeObserver?.disconnect();
      systemScheme.removeEventListener("change", refreshPalette);
      window.removeEventListener("resize", resize);
    },
    setIntensity(intensity) {
      const nextAlphaScale = clamp(intensity / 52, 0.56, 1.08);
      if (nextAlphaScale === alphaScale) return;
      alphaScale = nextAlphaScale;
      rebuildCaches();
      paint();
    },
    setPlaybackState
  };
}
