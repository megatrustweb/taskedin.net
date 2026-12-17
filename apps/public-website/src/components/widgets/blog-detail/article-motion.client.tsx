"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { pointerGlowPosition } from "../../interaction/pointer-border-glow";
import { useMotionEnvironment } from "../../interaction/use-motion-environment.client";

function followPointer(frame: HTMLElement, amplitude: number) {
  let pending: number | undefined;
  function reset() {
    if (pending !== undefined) cancelAnimationFrame(pending);
    pending = undefined;
    frame.style.removeProperty("--article-x");
    frame.style.removeProperty("--article-y");
    delete frame.dataset.tracking;
  }
  function move(event: PointerEvent) {
    if (event.pointerType !== "mouse") return;
    if (pending !== undefined) cancelAnimationFrame(pending);
    pending = requestAnimationFrame(() => {
      pending = undefined;
      const bounds = frame.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      const { x, y } = pointerGlowPosition(event.clientX, event.clientY, bounds);
      frame.style.setProperty("--article-x", `${(x / bounds.width - 0.5) * amplitude}px`);
      frame.style.setProperty("--article-y", `${(y / bounds.height - 0.5) * amplitude}px`);
      frame.dataset.tracking = "true";
    });
  }
  frame.addEventListener("pointermove", move);
  frame.addEventListener("pointerleave", reset);
  frame.addEventListener("pointercancel", reset);
  return () => {
    reset();
    frame.removeEventListener("pointermove", move);
    frame.removeEventListener("pointerleave", reset);
    frame.removeEventListener("pointercancel", reset);
  };
}

export function ArticleMotion({
  children,
  className,
  disabled
}: Readonly<{ children: ReactNode; className: string; disabled?: boolean }>) {
  const root = useRef<HTMLDivElement>(null);
  const { policy, ready } = useMotionEnvironment({ intensity: 45, sectionMotion: "interactive" });
  useEffect(() => {
    const container = root.current;
    if (!container || disabled || !ready || !policy.motionEnabled) return;
    const targets = container.querySelectorAll<HTMLElement>(
      "[data-article-reveal],.article-prose > *"
    );
    if (!("IntersectionObserver" in window)) return;
    const initiallyOutside = new WeakSet<Element>();
    const observer = new IntersectionObserver(
      (entries) => {
        let order = 0;
        for (const entry of entries) {
          if (!entry.isIntersecting) {
            initiallyOutside.add(entry.target);
            continue;
          }
          observer.unobserve(entry.target);
          // Never hide text that has already been painted before hydration.
          if (
            !initiallyOutside.has(entry.target) ||
            !(entry.target instanceof HTMLElement) ||
            entry.target.matches(":focus-within")
          )
            continue;
          entry.target.style.setProperty("--article-delay", `${Math.min(order++, 4) * 65}ms`);
          entry.target.dataset.entered = "true";
        }
      },
      { rootMargin: "0px 0px 8px" }
    );
    targets.forEach((target) => observer.observe(target));
    return () => {
      observer.disconnect();
      targets.forEach((target) => {
        target.style.removeProperty("--article-delay");
        delete target.dataset.entered;
      });
    };
  }, [disabled, ready, policy.motionEnabled]);
  useEffect(() => {
    if (
      !root.current ||
      disabled ||
      !ready ||
      !policy.spatialTransitions ||
      policy.pointer !== "fine"
    )
      return;
    const cleanups = Array.from(
      root.current.querySelectorAll<HTMLElement>("[data-article-media]"),
      (frame) => followPointer(frame, Math.min(10, policy.maxTranslationPx / 3))
    );
    return () => cleanups.forEach((cleanup) => cleanup());
  }, [disabled, ready, policy.spatialTransitions, policy.pointer, policy.maxTranslationPx]);
  return (
    <div className={className} ref={root}>
      {children}
    </div>
  );
}
