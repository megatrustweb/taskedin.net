"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

type LoopIntersection = Pick<IntersectionObserverEntry, "intersectionRatio" | "isIntersecting">;

export function isLoopIntersectionVisible(entry: LoopIntersection) {
  return entry.isIntersecting === true;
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
    let waiting = initialInset > 0;
    let disposed = false;
    const inset = Math.min(initialInset, Math.floor(window.innerHeight / 4));
    const observe = (): IntersectionObserver =>
      new IntersectionObserver(
        ([entry]) => {
          if (disposed) return;
          const visible = entry ? isLoopIntersectionVisible(entry) : false;
          if (waiting && visible) {
            waiting = false;
            observer.disconnect();
            observer = observe();
            observer.observe(element);
          }
          setInViewport(visible);
        },
        { rootMargin: waiting ? `-${inset}px 0px` : "100px 0px", threshold: 0 }
      );
    let observer = observe();
    observer.observe(element);
    return () => {
      disposed = true;
      observer.disconnect();
    };
  }, [initialInset]);

  return { inViewport, ref };
}
