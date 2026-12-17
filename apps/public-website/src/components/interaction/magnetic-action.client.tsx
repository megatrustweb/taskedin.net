"use client";

import { useEffect, useRef, type ReactNode } from "react";

import {
  advanceMagneticPointer,
  magneticPointerHasSettled,
  type MagneticPointerPoint,
  type MagneticPointerState
} from "./magnetic-pointer-motion";

const restingPoint: MagneticPointerPoint = { x: 0, y: 0 };
const restingState: MagneticPointerState = {
  velocityX: 0,
  velocityY: 0,
  ...restingPoint
};

export const magneticActionPadding = 72;
export const magneticActionStrength = 6;
export const magneticActionMaximumTravel = { x: 12, y: 9 } as const;

function clamp(value: number, minimum: number, maximum: number) {
  return Math.min(maximum, Math.max(minimum, value));
}

export function magneticActionTarget(
  clientX: number,
  clientY: number,
  bounds: Pick<DOMRect, "height" | "left" | "top" | "width">
) {
  if (bounds.width <= 0 || bounds.height <= 0) return null;

  const right = bounds.left + bounds.width;
  const bottom = bounds.top + bounds.height;
  if (
    clientX < bounds.left - magneticActionPadding ||
    clientX > right + magneticActionPadding ||
    clientY < bounds.top - magneticActionPadding ||
    clientY > bottom + magneticActionPadding
  ) {
    return null;
  }

  const centerX = bounds.left + bounds.width / 2;
  const centerY = bounds.top + bounds.height / 2;
  return {
    x: clamp(
      (clientX - centerX) / magneticActionStrength,
      -magneticActionMaximumTravel.x,
      magneticActionMaximumTravel.x
    ),
    y: clamp(
      (clientY - centerY) / magneticActionStrength,
      -magneticActionMaximumTravel.y,
      magneticActionMaximumTravel.y
    )
  };
}

export function MagneticAction({ children }: Readonly<{ children: ReactNode }>) {
  const rootRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    let animationFrame = 0;
    let previousTimestamp: number | null = null;
    let state = restingState;
    let target = restingPoint;

    const writePose = () => {
      root.style.setProperty("--feature-action-magnetic-x", `${state.x.toFixed(3)}px`);
      root.style.setProperty("--feature-action-magnetic-y", `${state.y.toFixed(3)}px`);
    };

    const clearPose = () => {
      if (animationFrame) window.cancelAnimationFrame(animationFrame);
      animationFrame = 0;
      previousTimestamp = null;
      state = restingState;
      target = restingPoint;
      root.removeAttribute("data-magnetic-active");
      root.style.removeProperty("--feature-action-magnetic-x");
      root.style.removeProperty("--feature-action-magnetic-y");
      root.style.removeProperty("--feature-action-glow-x");
      root.style.removeProperty("--feature-action-glow-y");
    };

    const motionAllowed = () => finePointer.matches && !reducedMotion.matches;

    const animate = (timestamp: number) => {
      const elapsedMs = previousTimestamp === null ? 1_000 / 60 : timestamp - previousTimestamp;
      previousTimestamp = timestamp;
      state = advanceMagneticPointer(state, target, elapsedMs);
      writePose();

      if (magneticPointerHasSettled(state, target)) {
        animationFrame = 0;
        previousTimestamp = null;
        if (target.x === 0 && target.y === 0) root.removeAttribute("data-magnetic-active");
        return;
      }
      animationFrame = window.requestAnimationFrame(animate);
    };

    const requestMotionFrame = () => {
      if (!animationFrame) animationFrame = window.requestAnimationFrame(animate);
    };

    const restorePose = () => {
      target = restingPoint;
      requestMotionFrame();
    };

    const followPointer = (event: PointerEvent) => {
      if (!motionAllowed() || event.pointerType === "touch") return;
      const bounds = root.getBoundingClientRect();
      const nextTarget = magneticActionTarget(event.clientX, event.clientY, bounds);
      if (!nextTarget) {
        restorePose();
        return;
      }

      target = nextTarget;
      root.style.setProperty(
        "--feature-action-glow-x",
        `${clamp(((event.clientX - bounds.left) / bounds.width) * 100, 0, 100).toFixed(2)}%`
      );
      root.style.setProperty(
        "--feature-action-glow-y",
        `${clamp(((event.clientY - bounds.top) / bounds.height) * 100, 0, 100).toFixed(2)}%`
      );
      root.setAttribute("data-magnetic-active", "true");
      requestMotionFrame();
    };

    const handleCapabilityChange = () => {
      if (!motionAllowed()) clearPose();
    };

    window.addEventListener("pointermove", followPointer, { passive: true });
    window.addEventListener("blur", restorePose);
    reducedMotion.addEventListener("change", handleCapabilityChange);
    finePointer.addEventListener("change", handleCapabilityChange);
    return () => {
      clearPose();
      window.removeEventListener("pointermove", followPointer);
      window.removeEventListener("blur", restorePose);
      reducedMotion.removeEventListener("change", handleCapabilityChange);
      finePointer.removeEventListener("change", handleCapabilityChange);
    };
  }, []);

  return (
    <span className="features-wheel-card__magnetic-action" ref={rootRef}>
      {children}
    </span>
  );
}
