export interface FixedToolbarMeasurements {
  boundaryBottom: number;
  boundaryTop: number;
  containerLeft: number;
  containerWidth: number;
  offsetTop: number;
  toolbarHeight: number;
}

export type FixedToolbarState =
  | { mode: "flow"; height: number }
  | { mode: "fixed"; height: number; left: number; top: number; width: number }
  | { mode: "bounded"; height: number };

export function fixedToolbarOffsets(offsetTop: number, toolbarHeight: number) {
  return { top: offsetTop, bottom: offsetTop + toolbarHeight };
}

export function resolveFixedToolbarTop({
  adminHeaderHeight
}: Readonly<{ adminHeaderHeight: number }>): number {
  return Math.max(0, adminHeaderHeight);
}

export function resolveFixedToolbarState(
  measurements: FixedToolbarMeasurements
): FixedToolbarState {
  const { boundaryBottom, boundaryTop, containerLeft, containerWidth, offsetTop, toolbarHeight } =
    measurements;
  if (containerWidth <= 0 || boundaryTop >= offsetTop) {
    return { mode: "flow", height: toolbarHeight };
  }
  if (boundaryBottom <= offsetTop + toolbarHeight) {
    return { mode: "bounded", height: toolbarHeight };
  }
  return {
    mode: "fixed",
    height: toolbarHeight,
    left: containerLeft,
    top: offsetTop,
    width: containerWidth
  };
}
