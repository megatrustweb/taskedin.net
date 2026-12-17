export type FallingRayPath = {
  control1X: number;
  control1Y: number;
  control2X: number;
  control2Y: number;
  durationMs: number;
  endX: number;
  endY: number;
  phase: number;
  startX: number;
  startY: number;
  width: number;
};

export const FALLING_RAY_COUNTS = {
  compact: 11,
  medium: 13,
  expanded: 15,
  large: 17,
  extraLarge: 19
} as const;

function clamp(value: number, minimum: number, maximum: number) {
  return Math.min(maximum, Math.max(minimum, value));
}

export function fallingRayCountForWidth(viewportWidth: number) {
  if (viewportWidth >= 1600) return FALLING_RAY_COUNTS.extraLarge;
  if (viewportWidth >= 1200) return FALLING_RAY_COUNTS.large;
  if (viewportWidth >= 840) return FALLING_RAY_COUNTS.expanded;
  if (viewportWidth >= 600) return FALLING_RAY_COUNTS.medium;
  return FALLING_RAY_COUNTS.compact;
}

export function createFallingRayPaths(count: number, width: number, height: number) {
  const safeCount = Math.max(0, Math.floor(count));
  const safeWidth = Number.isFinite(width) && width > 0 ? width : 1;
  const safeHeight = Number.isFinite(height) && height > 0 ? height : 1;
  const centerX = safeWidth / 2;
  const denominator = Math.max(1, safeCount - 1);

  return Array.from({ length: safeCount }, (_, index): FallingRayPath => {
    const normalized = safeCount === 1 ? 0 : (index / denominator) * 2 - 1;
    const signedCurve = Math.sign(normalized) * Math.pow(Math.abs(normalized), 1.18);
    const startX = centerX + signedCurve * safeWidth * 0.16;
    const endX = centerX + signedCurve * safeWidth * 0.45;
    return {
      control1X: startX,
      control1Y: safeHeight * 0.3,
      control2X: startX + (endX - startX) * 0.24,
      control2Y: safeHeight * 0.66,
      durationMs: 4400 + ((index * 811) % 2401),
      endX,
      endY: safeHeight * 1.08,
      phase: (0.13 + index * 0.618_033_988_75) % 1,
      startX,
      startY: safeHeight * -0.08,
      width: 1.05 + (1 - Math.abs(normalized)) * 0.8
    };
  });
}

export function fallingRayPoint(ray: FallingRayPath, progress: number) {
  const t = clamp(progress, 0, 1);
  const inverse = 1 - t;
  const startWeight = inverse * inverse * inverse;
  const control1Weight = 3 * inverse * inverse * t;
  const control2Weight = 3 * inverse * t * t;
  const endWeight = t * t * t;
  return {
    x:
      startWeight * ray.startX +
      control1Weight * ray.control1X +
      control2Weight * ray.control2X +
      endWeight * ray.endX,
    y:
      startWeight * ray.startY +
      control1Weight * ray.control1Y +
      control2Weight * ray.control2Y +
      endWeight * ray.endY
  };
}

export function fallingRayPulseProgress(elapsedMs: number, durationMs: number, phase: number) {
  const safeDuration = Number.isFinite(durationMs) && durationMs > 0 ? durationMs : 1;
  const cycle = elapsedMs / safeDuration + phase;
  return ((cycle % 1) + 1) % 1;
}

function smoothstep(edgeStart: number, edgeEnd: number, value: number) {
  const progress = clamp((value - edgeStart) / (edgeEnd - edgeStart), 0, 1);
  return progress * progress * (3 - 2 * progress);
}

export function fallingRayPulseOpacity(progress: number) {
  const normalized = clamp(progress, 0, 1);
  const fadeIn = smoothstep(0, 0.12, normalized);
  const fadeOut = 1 - smoothstep(0.84, 1, normalized);
  return Math.min(fadeIn, fadeOut);
}
