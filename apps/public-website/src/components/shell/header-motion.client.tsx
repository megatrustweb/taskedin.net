"use client";

import { useEffect, useRef } from "react";

export type HeaderScrollState = "hidden" | "nav" | "top";

export const featureWheelFocusEvent = "taskedin:feature-wheel-focus";
export const stableLayoutEvent = "taskedin:stable-layout";

const directionThreshold = 8;

type HeaderBounds = { banner: number; height: number };

export function nextHeaderScrollState(
  currentState: HeaderScrollState,
  previousY: number,
  currentY: number,
  bounds: HeaderBounds,
  featureWheelFocused = false,
  layoutShiftSuppressed = false
): HeaderScrollState {
  // The first pass belongs to the document. Only pin the navigation on the way back.
  if (currentY <= bounds.banner) return "top";
  if (currentY < bounds.height) return currentState === "top" ? "top" : "nav";
  if (currentState === "top") return "hidden";
  if (featureWheelFocused) return "hidden";
  if (layoutShiftSuppressed) return currentState;
  const delta = currentY - previousY;
  if (Math.abs(delta) < directionThreshold) return currentState;
  return delta > 0 ? "hidden" : "nav";
}

export function HeaderMotionController() {
  const controllerRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const header = controllerRef.current?.closest<HTMLElement>("[data-site-header]");
    if (!header) return;

    const banner = header.querySelector<HTMLElement>("[data-marketing-banner]");
    const bounds = { height: 0, banner: 0 };
    let measured = false;
    let previousY = 0;
    let state: HeaderScrollState = "top";
    let frame = 0;
    let stableLayoutUntil = 0;
    const focusedFeatureWheels = new Set<string>();

    const applyState = (next: HeaderScrollState) => {
      if (next === state && header.dataset.scrollState === next) return;
      header.toggleAttribute("data-flow-exit", state === "top" && next === "hidden");
      state = next;
      header.dataset.scrollState = next;
    };
    const update = () => {
      frame = 0;
      if (!measured) return;
      const currentY = Math.max(0, window.scrollY);
      const layoutShiftSuppressed = performance.now() < stableLayoutUntil;
      const next = nextHeaderScrollState(
        state,
        previousY,
        currentY,
        bounds,
        focusedFeatureWheels.size > 0,
        layoutShiftSuppressed
      );
      if (next !== state) applyState(next);
      if (
        layoutShiftSuppressed ||
        Math.abs(currentY - previousY) >= directionThreshold ||
        currentY <= bounds.height
      ) {
        previousY = currentY;
      }
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    const showNavigation = () => applyState(window.scrollY <= bounds.banner ? "top" : "nav");
    const onFocusIn = (event: FocusEvent) => {
      // A mouse press must not move a partially scrolled link before its click.
      if (event.target instanceof Element && event.target.matches(":focus-visible"))
        showNavigation();
    };
    // ResizeObserver delivers both initial sizes after layout. Reading offsets
    // while the other islands hydrate would synchronously lay out the page.
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const size = entry.borderBoxSize?.[0]?.blockSize;
        const key = entry.target === header ? "height" : "banner";
        bounds[key] = Math.round(size ?? (entry.target as HTMLElement).offsetHeight);
      }
      if (measured) return onScroll();
      measured = true;
      previousY = Math.max(0, window.scrollY);
      if (previousY < bounds.height) applyState("top");
      else applyState(focusedFeatureWheels.size ? "hidden" : "nav");
    });
    observer.observe(header, { box: "border-box" });
    if (banner) observer.observe(banner, { box: "border-box" });
    const onFeatureWheelFocus = (event: Event) => {
      if (!(event instanceof CustomEvent) || !event.detail || typeof event.detail !== "object") {
        return;
      }
      const detail = event.detail as Record<string, unknown>;
      if (typeof detail.sourceId !== "string" || typeof detail.active !== "boolean") return;
      if (detail.active) focusedFeatureWheels.add(detail.sourceId);
      else focusedFeatureWheels.delete(detail.sourceId);
      if (!measured) return;
      previousY = Math.max(0, window.scrollY);
      if (focusedFeatureWheels.size > 0 && previousY >= bounds.height) applyState("hidden");
      else if (state !== "top") showNavigation();
    };
    const onStableLayout = (event: Event) => {
      if (!(event instanceof CustomEvent) || !event.detail || typeof event.detail !== "object") {
        return;
      }
      const durationMs = Number((event.detail as Record<string, unknown>).durationMs);
      if (!Number.isFinite(durationMs)) return;
      stableLayoutUntil = Math.max(
        stableLayoutUntil,
        performance.now() + Math.min(1_000, Math.max(0, durationMs))
      );
      previousY = Math.max(0, window.scrollY);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener(featureWheelFocusEvent, onFeatureWheelFocus);
    document.addEventListener(stableLayoutEvent, onStableLayout);
    header.addEventListener("focusin", onFocusIn);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener(featureWheelFocusEvent, onFeatureWheelFocus);
      document.removeEventListener(stableLayoutEvent, onStableLayout);
      header.removeEventListener("focusin", onFocusIn);
    };
  }, []);

  return <span aria-hidden="true" className="shell-header-motion-controller" ref={controllerRef} />;
}
