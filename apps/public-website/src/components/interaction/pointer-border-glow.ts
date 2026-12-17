export type PointerGlowBounds = Pick<DOMRect, "height" | "left" | "top" | "width">;

export function pointerGlowPosition(clientX: number, clientY: number, bounds: PointerGlowBounds) {
  const x = Math.max(0, Math.min(bounds.width, clientX - bounds.left));
  const y = Math.max(0, Math.min(bounds.height, clientY - bounds.top));
  return { x, y };
}

export function pointerBorderGlowOpacity(
  clientX: number,
  clientY: number,
  bounds: PointerGlowBounds,
  edgeSensitivity = 48
) {
  const { x, y } = pointerGlowPosition(clientX, clientY, bounds);
  const edgeDistance = Math.min(x, y, bounds.width - x, bounds.height - y);
  if (!Number.isFinite(edgeSensitivity) || edgeSensitivity <= 0) return 0;
  return Math.max(0, Math.min(1, 1 - edgeDistance / edgeSensitivity));
}
