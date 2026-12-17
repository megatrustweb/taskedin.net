"use client";

import { useEffect, useState, type RefObject } from "react";

import {
  motionBoundaryActivation,
  replayMotionBoundaryState,
  type MotionBoundaryDirection,
  type MotionBoundaryState
} from "./motion-boundary-state";

export function useAboutTimelineReplay({
  elementRef,
  enabled
}: Readonly<{
  elementRef: RefObject<HTMLElement | null>;
  enabled: boolean;
}>) {
  const [direction, setDirection] = useState<MotionBoundaryDirection>("down");
  const [state, setState] = useState<MotionBoundaryState>("visible");

  useEffect(() => {
    const element = elementRef.current;
    if (!element || !enabled || typeof IntersectionObserver === "undefined") {
      setDirection("down");
      setState("visible");
      return;
    }

    const initialBounds = element.getBoundingClientRect();
    const initial = motionBoundaryActivation({
      bottom: initialBounds.bottom,
      top: initialBounds.top,
      viewportHeight: window.innerHeight
    });
    let intersecting = initial.intersects;
    let scrollDirection = initial.direction;
    let previousScrollY = window.scrollY;

    const readDirection = () => {
      const currentScrollY = window.scrollY;
      if (Math.abs(currentScrollY - previousScrollY) > 0.5) {
        scrollDirection = currentScrollY > previousScrollY ? "down" : "up";
        setDirection(scrollDirection);
        if (scrollDirection === "up" && intersecting) setState("visible");
      }
      previousScrollY = currentScrollY;
      return scrollDirection;
    };

    setDirection(initial.direction);
    setState(
      initial.intersects
        ? "visible"
        : replayMotionBoundaryState({
            bottom: initialBounds.bottom,
            isIntersecting: false,
            scrollDirection: initial.direction,
            top: initialBounds.top,
            viewportHeight: window.innerHeight
          })
    );
    window.addEventListener("scroll", readDirection, { passive: true });

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const nextDirection = readDirection();
          if (entry.isIntersecting === intersecting) continue;
          intersecting = entry.isIntersecting;
          setState(
            replayMotionBoundaryState({
              bottom: entry.boundingClientRect.bottom,
              isIntersecting: entry.isIntersecting,
              scrollDirection: nextDirection,
              top: entry.boundingClientRect.top,
              viewportHeight: window.innerHeight
            })
          );
        }
      },
      { rootMargin: "-12% 0px -12%", threshold: 0 }
    );
    observer.observe(element);
    return () => {
      window.removeEventListener("scroll", readDirection);
      observer.disconnect();
    };
  }, [elementRef, enabled]);

  return { direction, state };
}
