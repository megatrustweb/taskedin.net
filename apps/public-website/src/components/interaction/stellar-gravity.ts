import { GRAVITY_STAR_COUNTS, seededRandom, stellarDensityTier } from "./particle-settings";
import { sectionEffectScale } from "./section-effect-scale";

export type GravityStar = {
  baseOpacity: number;
  glowMultiplier: number;
  mass: number;
  opacity: number;
  size: number;
  vx: number;
  vy: number;
  x: number;
  y: number;
};

export type GravityPointer = {
  active: boolean;
  x: number;
  y: number;
};

const MAX_PIXEL_RATIO = 2;
const FRAME_DURATION_MS = 1000 / 60;
const GRAVITY_GLOW_INTENSITY = 15;
const GRAVITY_INFLUENCE = 100;
const GRAVITY_STRENGTH = 75;

export function gravityStarCount(viewportWidth: number) {
  return GRAVITY_STAR_COUNTS[stellarDensityTier(viewportWidth)];
}

export function createGravityStars(
  width: number,
  height: number,
  viewportWidth = width
): GravityStar[] {
  const safeWidth = Math.max(1, width);
  const safeHeight = Math.max(1, height);
  const random = seededRandom(715_509);

  return Array.from({ length: gravityStarCount(viewportWidth) }, () => {
    const angle = random() * Math.PI * 2;
    const speed = 0.3 * (0.5 + random() * 0.5);
    return {
      baseOpacity: 0.75,
      glowMultiplier: 1,
      mass: 0.5 + random() * 0.5,
      opacity: 0.75,
      size: 1 + random() * 2,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      x: random() * safeWidth,
      y: random() * safeHeight
    };
  });
}

export function stepGravityStar(
  star: GravityStar,
  pointer: GravityPointer,
  width: number,
  height: number,
  frameScale = 1,
  jitter = 0
) {
  const dx = pointer.x - star.x;
  const dy = pointer.y - star.y;
  const distance = pointer.active ? Math.hypot(dx, dy) : 0;

  if (distance < GRAVITY_INFLUENCE && distance > 0) {
    const force = (GRAVITY_INFLUENCE - distance) / GRAVITY_INFLUENCE;
    const gravity = force * (GRAVITY_STRENGTH * 0.001) * frameScale;
    star.vx += (dx / distance) * gravity;
    star.vy += (dy / distance) * gravity;
    star.opacity = Math.min(1, star.baseOpacity + force * 0.4);
    const targetGlow = 1 + force * 2;
    star.glowMultiplier += (targetGlow - star.glowMultiplier) * Math.min(1, 0.15 * frameScale);
  } else {
    star.opacity = Math.max(star.baseOpacity * 0.3, star.opacity - 0.02 * frameScale);
    star.glowMultiplier = Math.max(
      1,
      star.glowMultiplier + (1 - star.glowMultiplier) * Math.min(1, 0.08 * frameScale)
    );
  }

  star.x += star.vx * frameScale;
  star.y += star.vy * frameScale;
  star.vx += jitter * 0.001 * frameScale;
  star.vy -= jitter * 0.001 * frameScale;
  const damping = Math.pow(0.999, frameScale);
  star.vx *= damping;
  star.vy *= damping;

  if (star.x < 0) star.x = width;
  if (star.x > width) star.x = 0;
  if (star.y < 0) star.y = height;
  if (star.y > height) star.y = 0;
}

// One small atlas per active canvas. Rasterize the same tinted discs and shadows
// together once, instead of asking the browser to blur 75–135 paths per frame.
// A star's base radius is 1–3 CSS pixels. The 120px tiles leave room for the
// halo even at 200% decoration scale and the maximum 2x backing resolution.
const TILE = 120;
const SAMPLES = 9;

function createGlowAtlas(color: string, scale: number, pixelRatio: number) {
  const atlas = document.createElement("canvas");
  atlas.width = TILE * SAMPLES;
  atlas.height = TILE;
  const brush = atlas.getContext("2d");
  if (!brush) return null;
  brush.fillStyle = color;
  brush.shadowColor = color;
  brush.shadowBlur = GRAVITY_GLOW_INTENSITY * 2;
  brush.beginPath();
  for (let i = 0; i < SAMPLES; i++) {
    const center = (i + 0.5) * TILE;
    const radius = (1 + (2 * i) / (SAMPLES - 1)) * scale * pixelRatio;
    brush.moveTo(center + radius, TILE / 2);
    brush.arc(center, TILE / 2, radius, 0, Math.PI * 2);
  }
  brush.fill();
  return atlas;
}

function paintStar(
  context: CanvasRenderingContext2D,
  star: GravityStar,
  atlas: HTMLCanvasElement | null,
  tileSize: number,
  scale: number,
  color: string
) {
  context.globalAlpha = star.opacity;
  if (atlas && star.glowMultiplier <= 1.01) {
    const tile = Math.round(((star.size - 1) * (SAMPLES - 1)) / 2);
    context.drawImage(
      atlas,
      tile * TILE,
      0,
      TILE,
      TILE,
      star.x - tileSize / 2,
      star.y - tileSize / 2,
      tileSize,
      tileSize
    );
    return;
  }

  // Only a star reacting to the pointer needs a continuously varying halo.
  context.save();
  context.shadowColor = color;
  context.shadowBlur = GRAVITY_GLOW_INTENSITY * star.glowMultiplier * 2;
  context.fillStyle = color;
  context.beginPath();
  context.arc(star.x, star.y, star.size * scale, 0, Math.PI * 2);
  context.fill();
  context.restore();
}

export function mountGravityCanvas(
  host: HTMLDivElement,
  canvas: HTMLCanvasElement,
  interactive: boolean,
  onPaint: (ready: boolean) => void
) {
  const context = canvas.getContext("2d");
  if (!context) return;
  let scale = 1;
  let color = "#71509c";
  const pointer = { active: false, x: 0, y: 0 };
  const interval = interactive ? FRAME_DURATION_MS : 2 * FRAME_DURATION_MS;
  let frameId = 0;
  let lastTime: number | undefined;
  let stars: GravityStar[] = [];
  let width = 0;
  let height = 0;
  let pixelRatio = 0;
  let atlas: HTMLCanvasElement | null = null;
  let visible = false;
  let disposed = false;
  let painted = false;

  function renderFrame(time: number) {
    if (!visible || !context) return;
    frameId = window.requestAnimationFrame(renderFrame);
    const elapsed = lastTime === undefined ? FRAME_DURATION_MS : time - lastTime;
    if (!stars.length || (lastTime !== undefined && elapsed < interval - 1)) return;
    lastTime = time;
    // Integrate elapsed time at the original speed even when skipping frames.
    const frameScale = Math.min(50, elapsed) / FRAME_DURATION_MS;
    context.clearRect(0, 0, width, height);
    for (const star of stars) {
      stepGravityStar(star, pointer, width, height, frameScale, Math.random() - 0.5);
      paintStar(context, star, atlas, TILE / pixelRatio, scale, color);
    }
    if (!painted) {
      painted = true;
      onPaint(true);
    }
  }

  const resize = (size: Pick<DOMRectReadOnly, "width" | "height">) => {
    if (disposed) return;
    const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
    const tier = stellarDensityTier(window.innerWidth);
    if (
      size.width === width &&
      size.height === height &&
      ratio === pixelRatio &&
      host.dataset.stellarDensity === tier
    )
      return;
    width = size.width;
    height = size.height;
    if (width <= 0 || height <= 0) {
      stars = [];
      return;
    }
    // Read the theme after layout, with the first real canvas dimensions.
    // Reading it on mount forces a style pass during React's commit.
    if (pixelRatio !== ratio) {
      const styles = getComputedStyle(host);
      scale = sectionEffectScale(styles);
      color = styles.getPropertyValue("--color-primary").trim() || "#71509c";
      atlas = createGlowAtlas(color, scale, ratio);
    }
    pixelRatio = ratio;
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    stars = createGravityStars(width, height, window.innerWidth);
    host.dataset.stellarCount = String(stars.length);
    host.dataset.stellarDensity = tier;
    pointer.active = false;
  };

  const onPointerMove = (event: PointerEvent) => {
    if (!visible) return;
    const bounds = host.getBoundingClientRect();
    pointer.x = event.clientX - bounds.left;
    pointer.y = event.clientY - bounds.top;
    pointer.active =
      pointer.x >= 0 && pointer.x <= bounds.width && pointer.y >= 0 && pointer.y <= bounds.height;
    host.dataset.stellarPointer = pointer.active ? "active" : "idle";
  };

  const onResize = () => resize(sizes ? { width, height } : host.getBoundingClientRect());
  const sizes =
    typeof ResizeObserver === "undefined"
      ? null
      : new ResizeObserver(([entry]) => {
          if (entry) resize(entry.contentRect);
        });
  if (sizes) sizes.observe(host);
  else onResize();
  window.addEventListener("resize", onResize);
  if (interactive) window.addEventListener("pointermove", onPointerMove, { passive: true });

  // The outer motion hook prewarms sections 100px ahead of the viewport.
  // Wait for actual intersection before starting the animation loop.
  const setVisible = (next: boolean) => {
    if (disposed || visible === next) return;
    visible = next;
    lastTime = undefined;
    if (visible) frameId = window.requestAnimationFrame(renderFrame);
    else {
      pointer.active = false;
      window.cancelAnimationFrame(frameId);
    }
  };
  const visibility =
    typeof IntersectionObserver === "undefined"
      ? null
      : new IntersectionObserver(([entry]) => setVisible(!!entry?.isIntersecting));
  if (visibility) visibility.observe(host);
  else setVisible(true);

  return () => {
    disposed = true;
    if (painted) onPaint(false);
    visible = false;
    window.cancelAnimationFrame(frameId);
    visibility?.disconnect();
    sizes?.disconnect();
    window.removeEventListener("resize", onResize);
    window.removeEventListener("pointermove", onPointerMove);
  };
}
