"use client";

import { useLayoutEffect, useRef, useState, type RefObject } from "react";

type IndicatorGeometry = {
  inlineSize: number;
  x: number;
  y: number;
};

export function shouldMeasureSolutionTabIndicator(enhanced: boolean, inViewport: boolean) {
  return enhanced && inViewport;
}

export function useSolutionTabIndicator({
  activeIndex,
  animate,
  enhanced,
  inViewport,
  itemCount,
  tabsRef
}: Readonly<{
  activeIndex: number;
  animate: boolean;
  enhanced: boolean;
  inViewport: boolean;
  itemCount: number;
  tabsRef: RefObject<Array<HTMLButtonElement | null>>;
}>) {
  const [geometry, setGeometry] = useState<IndicatorGeometry>({
    inlineSize: 0,
    x: 0,
    y: 0
  });
  const tabListRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!shouldMeasureSolutionTabIndicator(enhanced, inViewport)) return;
    const list = tabListRef.current;
    const tab = tabsRef.current[activeIndex];
    if (!list || !tab) return;

    const measure = () => {
      const next = {
        inlineSize: tab.offsetWidth,
        x: tab.offsetLeft,
        y: tab.offsetTop + tab.offsetHeight - 2
      };
      setGeometry((current) =>
        current.x === next.x && current.y === next.y && current.inlineSize === next.inlineSize
          ? current
          : next
      );
      // offsetLeft uses the same physical origin as scrollLeft, including
      // negative offsets in RTL. Never scroll the page to center a tab.
      if (list.scrollWidth > list.clientWidth) {
        list.scrollTo({
          left: next.x + (next.inlineSize - list.clientWidth) / 2,
          behavior: animate ? "smooth" : "instant"
        });
      }
    };
    measure();

    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    tabsRef.current.forEach((button) => {
      if (button) observer.observe(button);
    });
    return () => observer.disconnect();
  }, [activeIndex, animate, enhanced, inViewport, itemCount, tabsRef]);

  return { geometry, tabListRef };
}
