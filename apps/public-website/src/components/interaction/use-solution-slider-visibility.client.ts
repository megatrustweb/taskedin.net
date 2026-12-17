"use client";

import { useEffect, useState, type RefObject } from "react";

// On stacked layouts the selected tab and its copy can fill the viewport
// before the first slide is visible. Time the slideshow from the media itself.
export function useSolutionSliderVisibility(
  root: RefObject<HTMLElement | null>,
  enhanced: boolean,
  activeIndex: number
) {
  const [visibleIndex, setVisibleIndex] = useState<number | null>(null);
  useEffect(() => {
    if (!enhanced || typeof IntersectionObserver === "undefined") return;
    const stage = root.current?.querySelector(
      '[data-tab-panel-state="active"] .home-solution-slider'
    );
    if (!stage) return;
    const threshold = 0.2;
    const observer = new IntersectionObserver(
      ([entry]) =>
        setVisibleIndex(entry && entry.intersectionRatio >= threshold ? activeIndex : null),
      { threshold }
    );
    observer.observe(stage);
    return () => observer.disconnect();
  }, [root, enhanced, activeIndex]);
  return visibleIndex === activeIndex;
}
