"use client";

import { useEffect, type RefObject } from "react";

export type HeroDissonanceShape = {
  dissonanceDepth: number;
  xPx: number;
  yPx: number;
};

type DissonanceState = {
  currentScale: number;
  currentX: number;
  currentY: number;
  targetScale: number;
  targetX: number;
  targetY: number;
};

export function useHeroDissonance({
  amplitudeScale,
  enabled,
  rootRef,
  shapes
}: {
  amplitudeScale: number;
  enabled: boolean;
  rootRef: RefObject<HTMLElement | null>;
  shapes: readonly HeroDissonanceShape[];
}) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root || !enabled) return;

    const shapeElements = Array.from(root.querySelectorAll<HTMLElement>(".home-hero__shape"));
    const states: DissonanceState[] = shapeElements.map(() => ({
      currentScale: 1,
      currentX: 0,
      currentY: 0,
      targetScale: 1,
      targetX: 0,
      targetY: 0
    }));
    let animationFrame = 0;
    let pointerActive = false;

    const settle = () => {
      let settled = true;
      states.forEach((state, index) => {
        state.currentX += (state.targetX - state.currentX) * 0.11;
        state.currentY += (state.targetY - state.currentY) * 0.11;
        state.currentScale += (state.targetScale - state.currentScale) * 0.1;
        const shape = shapeElements[index];
        shape?.style.setProperty("--hero-dissonance-x", `${state.currentX.toFixed(3)}px`);
        shape?.style.setProperty("--hero-dissonance-y", `${state.currentY.toFixed(3)}px`);
        shape?.style.setProperty("--hero-dissonance-scale", state.currentScale.toFixed(4));
        if (
          Math.abs(state.targetX - state.currentX) > 0.025 ||
          Math.abs(state.targetY - state.currentY) > 0.025 ||
          Math.abs(state.targetScale - state.currentScale) > 0.001
        ) {
          settled = false;
        }
      });
      if (settled) {
        animationFrame = 0;
        root.setAttribute("data-hero-dissonance", pointerActive ? "ready" : "idle");
      } else {
        root.setAttribute("data-hero-dissonance", "active");
        animationFrame = window.requestAnimationFrame(settle);
      }
    };

    const requestSettle = () => {
      if (!animationFrame) animationFrame = window.requestAnimationFrame(settle);
    };

    const release = () => {
      pointerActive = false;
      states.forEach((state) => {
        state.targetX = 0;
        state.targetY = 0;
        state.targetScale = 1;
      });
      requestSettle();
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const hero = root.closest<HTMLElement>(".home-hero");
      const bounds = hero?.getBoundingClientRect();
      if (
        !bounds ||
        event.clientX < bounds.left ||
        event.clientX > bounds.right ||
        event.clientY < bounds.top ||
        event.clientY > bounds.bottom
      ) {
        if (pointerActive) release();
        return;
      }

      pointerActive = true;
      root.setAttribute("data-hero-dissonance", "active");
      const localX = event.clientX - bounds.left;
      const localY = event.clientY - bounds.top;
      const normalizedX = localX / bounds.width - 0.5;
      const normalizedY = localY / bounds.height - 0.5;
      const speedBoost = 1 + Math.min(0.45, Math.hypot(event.movementX, event.movementY) / 32);
      const influenceRadius = Math.max(220, Math.min(bounds.width, bounds.height) * 0.62);

      shapes.forEach((shape, index) => {
        const shapeX = (shape.xPx / 1440) * bounds.width;
        const shapeY = (shape.yPx / 885) * bounds.height;
        const deltaX = shapeX - localX;
        const deltaY = shapeY - localY;
        const distance = Math.max(1, Math.hypot(deltaX, deltaY));
        const proximity = Math.max(0, 1 - distance / influenceRadius);
        const state = states[index];
        if (!state) return;
        state.targetX =
          ((deltaX / distance) * proximity * 24 + normalizedX * 14) *
          shape.dissonanceDepth *
          amplitudeScale *
          speedBoost;
        state.targetY =
          ((deltaY / distance) * proximity * 20 + normalizedY * 12) *
          shape.dissonanceDepth *
          amplitudeScale *
          speedBoost;
        state.targetScale =
          1 + proximity * Math.abs(shape.dissonanceDepth) * amplitudeScale * 0.045;
      });
      requestSettle();
    };

    root.setAttribute("data-hero-dissonance", "idle");
    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("blur", release);
    document.documentElement.addEventListener("pointerleave", release);

    return () => {
      window.cancelAnimationFrame(animationFrame);
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("blur", release);
      document.documentElement.removeEventListener("pointerleave", release);
      root.setAttribute("data-hero-dissonance", "disabled");
      shapeElements.forEach((shape) => {
        shape.style.removeProperty("--hero-dissonance-x");
        shape.style.removeProperty("--hero-dissonance-y");
        shape.style.removeProperty("--hero-dissonance-scale");
      });
    };
  }, [amplitudeScale, enabled, rootRef, shapes]);
}
