"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { motionViewportHeight } from "./use-motion-environment.client";

type LoopIntersection = Pick<IntersectionObserverEntry, "intersectionRatio" | "isIntersecting">;

export function isLoopIntersectionVisible(entry: LoopIntersection) {
  return entry.isIntersecting === true;
}

type VisibilityListener = (visible: boolean) => void;
const listeners = new Map<Element, { callbacks: Set<VisibilityListener>; visible?: boolean }>();
let nearby: IntersectionObserver | undefined;

// Share one observer for normal loops. Reading innerHeight for every animation
// can flush pending section layout during hydration.
export function observeNearbyLoop(element: Element, notify: VisibilityListener) {
  nearby ??= new IntersectionObserver(
    (entries, source) => {
      if (source !== nearby) return;
      for (const entry of entries) {
        const group = listeners.get(entry.target);
        if (!group) continue;
        group.visible = isLoopIntersectionVisible(entry);
        for (const listener of group.callbacks) listener(group.visible);
      }
    },
    { rootMargin: "100px 0px", threshold: 0 }
  );
  let group = listeners.get(element);
  if (!group) {
    group = { callbacks: new Set() };
    listeners.set(element, group);
    nearby.observe(element);
  }
  group.callbacks.add(notify);
  if (group.visible !== undefined) notify(group.visible);
  return () => {
    if (!group.callbacks.delete(notify) || group.callbacks.size) return;
    listeners.delete(element);
    nearby?.unobserve(element);
    if (!listeners.size) {
      nearby?.disconnect();
      nearby = undefined;
    }
  };
}

export const gravityEntryInset = 112;

export function initialLoopMargin(initialInset: number) {
  const inset = Math.min(initialInset, Math.floor(motionViewportHeight() / 4));
  return `-${inset}px 0px`;
}

export function useLoopVisibility<Element extends HTMLElement>(
  targetRef?: RefObject<Element | null>,
  initialInset = 0
) {
  const ownedRef = useRef<Element>(null);
  const ref = targetRef ?? ownedRef;
  const [inViewport, setInViewport] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    if (typeof IntersectionObserver === "undefined") {
      setInViewport(true);
      return;
    }

    // Heavy canvases keep their static artwork for a narrow first glimpse.
    // After the first entry keep the normal margin in both scroll directions.
    if (initialInset <= 0) return observeNearbyLoop(element, setInViewport);
    let stop: (() => void) | undefined;
    let disposed = false;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (disposed || stop || !entry || !isLoopIntersectionVisible(entry)) return;
        observer.disconnect();
        setInViewport(true);
        stop = observeNearbyLoop(element, setInViewport);
      },
      { rootMargin: initialLoopMargin(initialInset), threshold: 0 }
    );
    observer.observe(element);
    return () => {
      disposed = true;
      observer.disconnect();
      stop?.();
    };
  }, [initialInset]);

  return { inViewport, ref };
}
