import type { MagneticPointerPoint } from "./magnetic-pointer-motion";

const restingPoint: MagneticPointerPoint = { x: 0, y: 0 };

export const mobileShowcaseMaximumTravel = { x: 5, y: 3 } as const;
export const mobileShowcaseMaximumRotation = 2.6;

function clamp(value: number, minimum: number, maximum: number) {
  return Math.min(maximum, Math.max(minimum, value));
}

export function mobileShowcaseMagneticTarget(
  clientX: number,
  clientY: number,
  bounds: Pick<DOMRect, "height" | "left" | "top" | "width">
): MagneticPointerPoint {
  if (bounds.width <= 0 || bounds.height <= 0) return restingPoint;

  const normalizedX = clamp(
    (clientX - (bounds.left + bounds.width / 2)) / (bounds.width / 2),
    -1,
    1
  );
  const normalizedY = clamp(
    (clientY - (bounds.top + bounds.height / 2)) / (bounds.height / 2),
    -1,
    1
  );

  return {
    x: normalizedX * mobileShowcaseMaximumTravel.x,
    y: normalizedY * mobileShowcaseMaximumTravel.y
  };
}
