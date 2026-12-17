export type MotionBoundaryDirection = "down" | "up";
export type MotionBoundaryState =
  | "hero-prepared"
  | "hero-revealed"
  | "prepared"
  | "revealed"
  | "visible";

const activationInsetRatio = 0.12;

export type PreviewViewportState = {
  direction: MotionBoundaryDirection;
  scrollY: number;
  viewportHeight: number;
};

export function previewViewportState(value: unknown): value is PreviewViewportState {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return (
    (record.direction === "down" || record.direction === "up") &&
    typeof record.scrollY === "number" &&
    Number.isFinite(record.scrollY) &&
    record.scrollY >= 0 &&
    typeof record.viewportHeight === "number" &&
    Number.isFinite(record.viewportHeight) &&
    record.viewportHeight > 0
  );
}

export function motionBoundaryActivation(input: {
  bottom: number;
  top: number;
  viewportHeight: number;
}) {
  const viewportHeight = Math.max(1, input.viewportHeight);
  const activationTop = viewportHeight * activationInsetRatio;
  const activationBottom = viewportHeight * (1 - activationInsetRatio);
  const intersects = input.bottom > activationTop && input.top < activationBottom;
  const direction: MotionBoundaryDirection =
    input.bottom <= activationTop
      ? "up"
      : input.top >= activationBottom
        ? "down"
        : (input.top + input.bottom) / 2 >= viewportHeight / 2
          ? "down"
          : "up";
  return { direction, intersects };
}

export function shouldPrepareMotionBoundary({
  motionEnabled,
  observerAvailable,
  top,
  viewportHeight
}: {
  motionEnabled: boolean;
  observerAvailable: boolean;
  top: number;
  viewportHeight: number;
}) {
  return motionEnabled && observerAvailable && top > viewportHeight;
}

export function replayMotionBoundaryState(input: {
  armed?: boolean;
  bottom: number;
  currentState?: Extract<MotionBoundaryState, "prepared" | "revealed" | "visible">;
  isIntersecting: boolean;
  scrollDirection: MotionBoundaryDirection;
  top: number;
  viewportHeight: number;
}): Extract<MotionBoundaryState, "prepared" | "revealed" | "visible"> {
  const viewportHeight = Math.max(1, input.viewportHeight);
  if (input.top >= viewportHeight) return "prepared";

  const activation = motionBoundaryActivation(input);
  if (!input.isIntersecting && activation.direction === "up") return "visible";

  if (input.armed === false) {
    if (input.scrollDirection === "up") return "visible";
    return input.currentState === "revealed" ? "revealed" : "visible";
  }

  if (input.isIntersecting) {
    return input.scrollDirection === "down" ? "revealed" : "visible";
  }

  return input.armed ? "prepared" : "visible";
}

export function initialReplayMotionBoundaryState(input: {
  bottom: number;
  top: number;
  viewportHeight: number;
}) {
  if (input.bottom <= input.top) {
    const aboveViewport = input.bottom < 0;
    return {
      direction: aboveViewport ? ("up" as const) : ("down" as const),
      intersects: false,
      state: aboveViewport ? ("visible" as const) : ("prepared" as const)
    };
  }
  const activation = motionBoundaryActivation(input);
  return {
    direction: activation.direction,
    intersects: activation.intersects,
    state: activation.intersects
      ? ("revealed" as const)
      : replayMotionBoundaryState({
          ...input,
          isIntersecting: false,
          scrollDirection: activation.direction
        })
  };
}

export function isStaticAuthoringPreview(element: Pick<Element, "closest">): boolean {
  return Boolean(element.closest('[data-admin-preview-static-motion="true"]'));
}
