export type VisualPreviewScrollDirection = "down" | "up";

export interface VisualPreviewViewportPayload {
  direction: VisualPreviewScrollDirection;
  scrollY: number;
  viewportHeight: number;
}

export function resolveVisualPreviewViewport({
  currentWindowScrollY,
  previousDirection,
  previousWindowScrollY,
  stageTop,
  viewportHeight,
  zoom
}: Readonly<{
  currentWindowScrollY: number;
  previousDirection: VisualPreviewScrollDirection;
  previousWindowScrollY: number;
  stageTop: number;
  viewportHeight: number;
  zoom: number;
}>): VisualPreviewViewportPayload {
  const safeZoom = Number.isFinite(zoom) && zoom > 0 ? zoom : 1;
  const direction =
    currentWindowScrollY > previousWindowScrollY
      ? "down"
      : currentWindowScrollY < previousWindowScrollY
        ? "up"
        : previousDirection;

  return {
    direction,
    scrollY: Math.max(0, -stageTop / safeZoom),
    viewportHeight: Math.max(1, viewportHeight)
  };
}
