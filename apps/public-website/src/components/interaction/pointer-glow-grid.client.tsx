"use client";

import { useEffect, useRef, type ComponentPropsWithoutRef } from "react";
import { pointerBorderGlowOpacity, pointerGlowPosition } from "./pointer-border-glow";
import { observeNearbyLoop } from "./use-loop-visibility.client";

export function PointerGlowGrid({
  selector,
  ...props
}: ComponentPropsWithoutRef<"div"> & {
  selector:
    | ":scope"
    | ".feature-detail-problem-card"
    | ".feature-detail-process-step"
    | ".feature-detail-benefit-card"
    | ".feature-detail-team-card"
    | ".features-card"
    | ".about-card--aboutReasons";
}) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const grid = root.current;
    if (!grid || grid.closest('[data-motion-profile="off"]')) return;
    const enabled = window.matchMedia(
      "(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)"
    );
    let card: HTMLElement | null = null;
    let frame = 0;
    function reset() {
      cancelAnimationFrame(frame);
      card?.style.removeProperty("--card-light-x");
      card?.style.removeProperty("--card-light-y");
      card?.style.removeProperty("--card-light-glow");
      card = null;
    }
    function move({ target, pointerType, clientX, clientY }: PointerEvent) {
      if (!enabled.matches || pointerType !== "mouse" || !(target instanceof Element)) return;
      const current = selector === ":scope" ? grid : target.closest<HTMLElement>(selector);
      if (current !== card) reset();
      if (!current) return;
      card = current;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const box = current.getBoundingClientRect();
        if (!box.width || !box.height) return;
        const { x, y } = pointerGlowPosition(clientX, clientY, box);
        current.style.setProperty("--card-light-x", (x / box.width) * 100 + "%");
        current.style.setProperty("--card-light-y", (y / box.height) * 100 + "%");
        current.style.setProperty(
          "--card-light-glow",
          String(pointerBorderGlowOpacity(clientX, clientY, box, 128))
        );
      });
    }
    let listening = false;
    const stopPointer = () => {
      if (!listening) return;
      listening = false;
      reset();
      grid.removeEventListener("pointermove", move);
      grid.removeEventListener("pointerleave", reset);
      grid.removeEventListener("pointercancel", reset);
    };
    const syncPointer = () => {
      if (!enabled.matches || grid.dataset.borderLoop === "paused") return stopPointer();
      if (listening) return;
      listening = true;
      grid.addEventListener("pointermove", move);
      grid.addEventListener("pointerleave", reset);
      grid.addEventListener("pointercancel", reset);
    };

    // One visibility change pauses every stroke without resetting card phases.
    const hasBorderLoop = selector === ".feature-detail-problem-card";
    let stopObserving: (() => void) | undefined;
    if (hasBorderLoop && typeof IntersectionObserver !== "undefined") {
      grid.dataset.borderLoop = "paused";
      stopObserving = observeNearbyLoop(grid, (nearby) => {
        grid.dataset.borderLoop = nearby ? "running" : "paused";
        syncPointer();
      });
    } else if (hasBorderLoop) {
      grid.dataset.borderLoop = "running";
    }
    syncPointer();
    enabled.addEventListener("change", syncPointer);
    return () => {
      stopObserving?.();
      if (hasBorderLoop) delete grid.dataset.borderLoop;
      stopPointer();
      enabled.removeEventListener("change", syncPointer);
    };
  }, [selector]);
  return <div ref={root} {...props} />;
}

export function AboutAccentGrid(props: ComponentPropsWithoutRef<"div">) {
  return <PointerGlowGrid selector=".about-card--aboutReasons" {...props} />;
}
