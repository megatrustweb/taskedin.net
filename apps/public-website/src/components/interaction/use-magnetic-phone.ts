"use client";

import { useEffect, type RefObject } from "react";

import {
  advanceMagneticPointer,
  magneticPointerHasSettled,
  type MagneticPointerPoint,
  type MagneticPointerState
} from "./magnetic-pointer-motion";
import {
  mobileShowcaseMagneticTarget,
  mobileShowcaseMaximumRotation,
  mobileShowcaseMaximumTravel
} from "./mobile-showcase-magnetic-motion";

const restingPoint: MagneticPointerPoint = { x: 0, y: 0 };
const restingState: MagneticPointerState = {
  velocityX: 0,
  velocityY: 0,
  ...restingPoint
};

export function useMagneticPhone(
  mediaRef: RefObject<HTMLDivElement | null>,
  container: string,
  enabled = true
) {
  useEffect(() => {
    const media = mediaRef.current;
    const section = media?.closest<HTMLElement>(container);
    if (!media || !section || !enabled) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    let animationFrame = 0;
    let previousTimestamp: number | null = null;
    let state = restingState;
    let target = restingPoint;
    let pointer: MagneticPointerPoint | null = null;
    let measureTarget = false;

    const motionAllowed = () =>
      finePointer.matches &&
      !reducedMotion.matches &&
      !document.hidden &&
      !media.closest(
        '[data-motion-profile="off"], [data-motion-config$=":none"], [data-motion-config^="0:"]'
      );

    const forgetPointer = () => {
      pointer = null;
      measureTarget = false;
      window.removeEventListener("scroll", scheduleMeasurement);
    };

    const writePose = () => {
      const rotation = (state.x / mobileShowcaseMaximumTravel.x) * mobileShowcaseMaximumRotation;
      media.style.setProperty("--mobile-showcase-magnetic-x", `${state.x.toFixed(3)}px`);
      media.style.setProperty("--mobile-showcase-magnetic-y", `${state.y.toFixed(3)}px`);
      media.style.setProperty("--mobile-showcase-magnetic-rotate", `${rotation.toFixed(3)}deg`);
    };

    const clearPose = () => {
      forgetPointer();
      if (animationFrame) window.cancelAnimationFrame(animationFrame);
      animationFrame = 0;
      previousTimestamp = null;
      state = restingState;
      target = restingPoint;
      media.removeAttribute("data-magnetic-active");
      media.style.removeProperty("--mobile-showcase-magnetic-x");
      media.style.removeProperty("--mobile-showcase-magnetic-y");
      media.style.removeProperty("--mobile-showcase-magnetic-rotate");
    };

    const animate = (timestamp: number) => {
      if (measureTarget && pointer) {
        measureTarget = false;
        const rect = section.getBoundingClientRect();
        const { x, y } = pointer;
        if (x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) {
          forgetPointer();
          target = restingPoint;
        } else {
          target = mobileShowcaseMagneticTarget(x, y, rect);
          media.setAttribute("data-magnetic-active", "true");
        }
      }
      const elapsedMs = previousTimestamp === null ? 1_000 / 60 : timestamp - previousTimestamp;
      previousTimestamp = timestamp;
      state = advanceMagneticPointer(state, target, elapsedMs);
      writePose();

      if (magneticPointerHasSettled(state, target)) {
        animationFrame = 0;
        previousTimestamp = null;
        if (target.x === 0 && target.y === 0) media.removeAttribute("data-magnetic-active");
        return;
      }
      animationFrame = window.requestAnimationFrame(animate);
    };

    const requestMotionFrame = () => {
      if (!animationFrame) animationFrame = window.requestAnimationFrame(animate);
    };

    function scheduleMeasurement() {
      measureTarget = true;
      requestMotionFrame();
    }

    const restorePose = () => {
      if (!pointer) return;
      forgetPointer();
      if (!motionAllowed()) {
        clearPose();
        return;
      }
      target = restingPoint;
      requestMotionFrame();
    };

    const followPointer = (event: PointerEvent) => {
      if (event.pointerType === "touch" || !motionAllowed()) return;
      if (!pointer) window.addEventListener("scroll", scheduleMeasurement, { passive: true });
      pointer = { x: event.clientX, y: event.clientY };
      scheduleMeasurement();
    };

    const handleCapabilityChange = () => {
      if (!motionAllowed()) clearPose();
    };

    section.addEventListener("pointermove", followPointer, { passive: true });
    section.addEventListener("pointerleave", restorePose, { passive: true });
    section.addEventListener("pointercancel", clearPose);
    window.addEventListener("blur", clearPose);
    document.addEventListener("visibilitychange", handleCapabilityChange);
    reducedMotion.addEventListener("change", handleCapabilityChange);
    finePointer.addEventListener("change", handleCapabilityChange);
    return () => {
      clearPose();
      section.removeEventListener("pointermove", followPointer);
      section.removeEventListener("pointerleave", restorePose);
      section.removeEventListener("pointercancel", clearPose);
      window.removeEventListener("blur", clearPose);
      document.removeEventListener("visibilitychange", handleCapabilityChange);
      reducedMotion.removeEventListener("change", handleCapabilityChange);
      finePointer.removeEventListener("change", handleCapabilityChange);
    };
  }, [container, enabled, mediaRef]);
}
