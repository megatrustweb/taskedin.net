import {
  ANTIGRAVITY_PARTICLE_COUNTS,
  seededRandom,
  type AntigravityDensityTier
} from "./particle-settings";
import { sectionEffectScale } from "./section-effect-scale";

export type AntigravityParticle = {
  baseX: number;
  baseY: number;
  baseZ: number;
  colorIndex: number;
  currentX: number;
  currentY: number;
  currentZ: number;
  phase: number;
  ringOffset: number;
  size: number;
  speed: number;
};

export type AntigravityPoint = {
  x: number;
  y: number;
};

const MAX_PIXEL_RATIO = 1.5;
const POINTER_FOLLOW_RATE = 3.1;
const POINTER_IDLE_DELAY_MS = 2000;
const PARTICLE_LERP_PER_FRAME = 0.05;

function clamp(value: number, minimum: number, maximum: number) {
  return Math.min(maximum, Math.max(minimum, value));
}

export function antigravityDensityTier(viewportWidth: number): AntigravityDensityTier {
  if (viewportWidth >= 1600) return "extraLarge";
  if (viewportWidth >= 1200) return "large";
  if (viewportWidth >= 840) return "expanded";
  if (viewportWidth >= 600) return "medium";
  return "compact";
}

export function antigravityParticleCount(viewportWidth: number) {
  return ANTIGRAVITY_PARTICLE_COUNTS[antigravityDensityTier(viewportWidth)];
}

export function createAntigravityParticles(
  count: number,
  width: number,
  height: number
): AntigravityParticle[] {
  const random = seededRandom(715_611);
  const safeWidth = Math.max(1, width);
  const safeHeight = Math.max(1, height);
  return Array.from({ length: Math.max(0, count) }, () => {
    const baseX = random() * safeWidth;
    const baseY = random() * safeHeight;
    const baseZ = (random() - 0.5) * 2;
    return {
      baseX,
      baseY,
      baseZ,
      colorIndex: random() > 0.82 ? 1 : 0,
      currentX: baseX,
      currentY: baseY,
      currentZ: baseZ,
      phase: random() * Math.PI * 2,
      ringOffset: (random() - 0.5) * 2,
      size: 0.72 + random() * 1.28,
      speed: 0.28 + random() * 0.22
    };
  });
}

export function stepAntigravityPoint(
  current: AntigravityPoint,
  target: AntigravityPoint,
  elapsedSeconds: number
): AntigravityPoint {
  const progress = 1 - Math.exp(-POINTER_FOLLOW_RATE * clamp(elapsedSeconds, 0, 1 / 20));
  return {
    x: current.x + (target.x - current.x) * progress,
    y: current.y + (target.y - current.y) * progress
  };
}

function cssToken(styles: CSSStyleDeclaration, name: string, fallback: string) {
  return styles.getPropertyValue(name).trim() || fallback;
}

function drawCapsule(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  length: number,
  width: number,
  rotation: number,
  color: string,
  opacity: number
) {
  context.save();
  context.globalAlpha = opacity;
  context.lineCap = "round";
  context.lineWidth = width;
  context.strokeStyle = color;
  context.translate(x, y);
  context.rotate(rotation);
  context.beginPath();
  context.moveTo(-length / 2, 0);
  context.lineTo(length / 2, 0);
  context.stroke();
  context.restore();
}

export function antigravityParticleTarget(
  particle: AntigravityParticle,
  center: AntigravityPoint,
  surface: { height: number; width: number },
  ringRadius: number,
  magnetRadius: number,
  elapsedSeconds: number
) {
  const depthProjection = 1 - particle.currentZ * 0.22;
  const projectedCenter = {
    x: surface.width / 2 + (center.x - surface.width / 2) * depthProjection,
    y: surface.height / 2 + (center.y - surface.height / 2) * depthProjection
  };
  const dx = particle.baseX - projectedCenter.x;
  const dy = particle.baseY - projectedCenter.y;
  const distance = Math.hypot(dx, dy);

  if (distance >= magnetRadius) {
    return {
      projectedCenter,
      x: particle.baseX,
      y: particle.baseY,
      z: particle.baseZ
    };
  }

  const angle = Math.atan2(dy, dx);
  const wave = Math.sin(elapsedSeconds * 0.4 + particle.phase + angle) * ringRadius * 0.07;
  const deviation = particle.ringOffset * ringRadius * 0.035;
  const radius = ringRadius + wave + deviation;
  return {
    projectedCenter,
    x: projectedCenter.x + radius * Math.cos(angle),
    y: projectedCenter.y + radius * Math.sin(angle),
    z: particle.baseZ + Math.sin(elapsedSeconds * particle.speed + particle.phase) * 0.28
  };
}

export function mountAntigravityCanvas(
  host: HTMLDivElement,
  canvas: HTMLCanvasElement,
  interactive: boolean,
  intensity: number,
  onPaint: (ready: boolean) => void
) {
  const context = canvas.getContext("2d");
  if (!context) return;

  let painted = false;
  let frameId = 0;
  let lastTime = performance.now();
  let width = 1;
  let height = 1;
  let particles: AntigravityParticle[] = [];
  let center: AntigravityPoint = { x: 0.5, y: 0.5 };
  let pointerTarget: AntigravityPoint = center;
  let pointerActive = false;
  let lastPointerMoveTime = performance.now() - POINTER_IDLE_DELAY_MS;
  const styles = getComputedStyle(host);
  const layerScale = sectionEffectScale(styles);
  const colors = [
    cssToken(styles, "--color-primary", "#71509c"),
    cssToken(styles, "--color-secondary", "#6ebbb9")
  ];
  const alphaScale = clamp(intensity / 52, 0.58, 1);

  const resize = () => {
    const bounds = host.getBoundingClientRect();
    width = Math.max(1, bounds.width);
    height = Math.max(1, bounds.height);
    const pixelRatio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

    const density = antigravityDensityTier(window.innerWidth);
    particles = createAntigravityParticles(ANTIGRAVITY_PARTICLE_COUNTS[density], width, height);
    host.dataset.antigravityCount = String(particles.length);
    host.dataset.antigravityDensity = density;
    center = { x: width / 2, y: height / 2 };
    pointerTarget = center;
  };

  const onPointerMove = (event: PointerEvent) => {
    const bounds = host.getBoundingClientRect();
    pointerActive =
      event.clientX >= bounds.left &&
      event.clientX <= bounds.right &&
      event.clientY >= bounds.top &&
      event.clientY <= bounds.bottom;
    host.dataset.antigravityPointer = pointerActive ? "active" : "idle";
    if (pointerActive) {
      lastPointerMoveTime = performance.now();
      pointerTarget = {
        x: event.clientX - bounds.left,
        y: event.clientY - bounds.top
      };
    }
  };

  const renderFrame = (time: number) => {
    const elapsedSeconds = clamp((time - lastTime) / 1000, 0.001, 0.034);
    const elapsed = time / 1000;
    lastTime = time;

    const autoTarget = {
      x: width * (0.5 + Math.sin(elapsed * 0.5) * 0.25),
      y: height * (0.5 + Math.cos(elapsed) * 0.25)
    };
    const pointerIsRecent = time - lastPointerMoveTime <= POINTER_IDLE_DELAY_MS;
    center = stepAntigravityPoint(
      center,
      pointerIsRecent ? pointerTarget : autoTarget,
      elapsedSeconds
    );

    context.clearRect(0, 0, width, height);
    const shortestSide = Math.min(width, height);
    const ringRadius = clamp(shortestSide * 0.29, 86, 208);
    const magnetRadius = ringRadius * 0.86;
    const visibilityBand = ringRadius * 1.42;
    const particleProgress = 1 - Math.pow(1 - PARTICLE_LERP_PER_FRAME, elapsedSeconds * 60);

    for (const particle of particles) {
      const target = antigravityParticleTarget(
        particle,
        center,
        { height, width },
        ringRadius,
        magnetRadius,
        elapsed
      );
      particle.currentX += (target.x - particle.currentX) * particleProgress;
      particle.currentY += (target.y - particle.currentY) * particleProgress;
      particle.currentZ += (target.z - particle.currentZ) * particleProgress;

      const dx = particle.currentX - target.projectedCenter.x;
      const dy = particle.currentY - target.projectedCenter.y;
      const distanceFromCenter = Math.hypot(dx, dy);
      const distanceFromRing = Math.abs(distanceFromCenter - ringRadius);
      const ringVisibility = clamp(1 - distanceFromRing / visibilityBand, 0, 1);
      if (ringVisibility <= 0.025) continue;

      const perspective = 1 / (1 - particle.currentZ * 0.22);
      const pulse = 0.8 + Math.sin(elapsed * 3 + particle.phase) * 0.2;
      const scale = ringVisibility * pulse * perspective;
      const particleWidth = layerScale * clamp(particle.size * scale * 1.7, 0.6, 4.8);
      const particleLength = particleWidth * (2.5 + perspective * 1.7);
      const opacity = clamp((0.14 + ringVisibility * 0.72) * perspective * alphaScale, 0, 0.9);
      const rotation = Math.atan2(dy, dx);
      const renderX = width / 2 + (particle.currentX - width / 2) * perspective;
      const renderY = height / 2 + (particle.currentY - height / 2) * perspective;

      drawCapsule(
        context,
        renderX,
        renderY,
        particleLength,
        particleWidth,
        rotation,
        colors[particle.colorIndex] ?? colors[0]!,
        opacity
      );
    }

    if (!painted) {
      painted = true;
      onPaint(true);
    }
    host.style.setProperty("--antigravity-center-x", `${center.x.toFixed(2)}px`);
    host.style.setProperty("--antigravity-center-y", `${center.y.toFixed(2)}px`);
    frameId = window.requestAnimationFrame(renderFrame);
  };

  resize();
  const resizeObserver = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(resize);
  resizeObserver?.observe(host);
  window.addEventListener("resize", resize);
  if (interactive) {
    window.addEventListener("pointermove", onPointerMove, { passive: true });
  }
  frameId = window.requestAnimationFrame(renderFrame);

  return () => {
    if (painted) onPaint(false);
    window.cancelAnimationFrame(frameId);
    resizeObserver?.disconnect();
    window.removeEventListener("resize", resize);
    window.removeEventListener("pointermove", onPointerMove);
    host.style.removeProperty("--antigravity-center-x");
    host.style.removeProperty("--antigravity-center-y");
    host.dataset.antigravityPointer = "idle";
  };
}
