"use client";

import { useEffect, useRef } from "react";

import {
  advanceMagneticPointer,
  magneticPointerHasSettled,
  type MagneticPointerPoint,
  type MagneticPointerState
} from "../interaction/magnetic-pointer-motion";
import type { BackgroundDecorationPreset } from "./background-decoration";

const restingPoint: MagneticPointerPoint = { x: 0, y: 0 };
const restingState: MagneticPointerState = {
  velocityX: 0,
  velocityY: 0,
  ...restingPoint
};

export function MagneticBackgroundDecoration({
  preset,
  shapeCount
}: Readonly<{ preset: BackgroundDecorationPreset; shapeCount: number }>) {
  const decorationRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const decoration = decorationRef.current;
    const shape = decoration?.querySelector<HTMLElement>(".background-decoration__shape");
    const section = decoration?.closest<HTMLElement>(".section-shell, .section-surface");
    if (!decoration || !shape || !section) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    let animationFrame = 0;
    let previousTimestamp: number | null = null;
    let state = restingState;
    let target = restingPoint;

    const writePosition = () => {
      shape.style.setProperty("--background-decoration-magnetic-x", `${state.x.toFixed(3)}px`);
      shape.style.setProperty("--background-decoration-magnetic-y", `${state.y.toFixed(3)}px`);
    };

    const clearMotion = () => {
      if (animationFrame) window.cancelAnimationFrame(animationFrame);
      animationFrame = 0;
      previousTimestamp = null;
      state = restingState;
      target = restingPoint;
      decoration.removeAttribute("data-magnetic-active");
      shape.style.removeProperty("--background-decoration-magnetic-x");
      shape.style.removeProperty("--background-decoration-magnetic-y");
    };

    const motionAllowed = () => finePointer.matches && !reducedMotion.matches;

    const animate = (timestamp: number) => {
      const elapsedMs = previousTimestamp === null ? 1_000 / 60 : timestamp - previousTimestamp;
      previousTimestamp = timestamp;
      state = advanceMagneticPointer(state, target, elapsedMs);
      writePosition();

      if (magneticPointerHasSettled(state, target)) {
        animationFrame = 0;
        previousTimestamp = null;
        decoration.removeAttribute("data-magnetic-active");
        return;
      }
      animationFrame = window.requestAnimationFrame(animate);
    };

    const requestMotionFrame = () => {
      decoration.setAttribute("data-magnetic-active", "true");
      if (!animationFrame) animationFrame = window.requestAnimationFrame(animate);
    };

    const followPointer = (event: PointerEvent) => {
      if (!motionAllowed() || event.pointerType === "touch") return;
      const shapeBounds = shape.getBoundingClientRect();
      const baseCenterX = shapeBounds.left + shapeBounds.width / 2 - state.x;
      const baseCenterY = shapeBounds.top + shapeBounds.height / 2 - state.y;
      target = {
        x: event.clientX - baseCenterX,
        y: event.clientY - baseCenterY
      };
      requestMotionFrame();
    };

    const restoreAnchor = () => {
      if (!motionAllowed()) {
        clearMotion();
        return;
      }
      target = restingPoint;
      requestMotionFrame();
    };

    const handleCapabilityChange = () => {
      if (!motionAllowed()) clearMotion();
    };

    section.addEventListener("pointermove", followPointer, { passive: true });
    section.addEventListener("pointerleave", restoreAnchor, { passive: true });
    reducedMotion.addEventListener("change", handleCapabilityChange);
    finePointer.addEventListener("change", handleCapabilityChange);
    return () => {
      clearMotion();
      section.removeEventListener("pointermove", followPointer);
      section.removeEventListener("pointerleave", restoreAnchor);
      reducedMotion.removeEventListener("change", handleCapabilityChange);
      finePointer.removeEventListener("change", handleCapabilityChange);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="background-decoration"
      data-decoration={preset}
      data-interaction="magnetic-pointer"
      ref={decorationRef}
    >
      {Array.from({ length: shapeCount }, (_, index) => (
        <span className="background-decoration__shape" key={index} />
      ))}
    </div>
  );
}
