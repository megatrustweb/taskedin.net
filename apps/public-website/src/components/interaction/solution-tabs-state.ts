import type { ReactNode } from "react";

export type SolutionSlide = { id: string; label: string; media: ReactNode };
export type SolutionTabItem = {
  content: ReactNode;
  id: string;
  label: string;
  slides: SolutionSlide[];
  tone: "teal" | "purple" | "blue" | "rose" | "green" | `#${string}`;
};

export type SolutionSliderLabels = {
  carousel: string;
  next: string;
  previous: string;
  slide: string;
};

export type SolutionSlideMotionDirection = "next" | "previous";

function safeId(value: string) {
  const normalized =
    value
      .trim()
      .replace(/[^A-Za-z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "") || "item";
  return /^[A-Za-z_]/.test(normalized) ? normalized : `item-${normalized}`;
}

export function stableTabIds(widgetId: string, index: number) {
  const stableWidgetId = safeId(widgetId);
  return {
    panelId: `${stableWidgetId}-panel-${index}`,
    tabId: `${stableWidgetId}-tab-${index}`
  };
}

export function tabIndexForKey(
  current: number,
  key: string,
  length: number,
  direction: "ltr" | "rtl"
) {
  if (key === "Home") return 0;
  if (key === "End") return Math.max(0, length - 1);
  const logicalDelta = key === "ArrowRight" ? 1 : key === "ArrowLeft" ? -1 : 0;
  if (logicalDelta === 0 || length <= 0) return current;
  const delta = direction === "rtl" ? -logicalDelta : logicalDelta;
  return (((current + delta) % length) + length) % length;
}

export function solutionSlideIndex(current: number, delta: number, length: number) {
  if (length <= 0) return 0;
  return (((current + delta) % length) + length) % length;
}

export function solutionSwipeStep(deltaX: number, deltaY: number, direction: "ltr" | "rtl") {
  if (Math.abs(deltaX) < 40 || Math.abs(deltaX) <= Math.abs(deltaY) * 1.5) return 0;
  const forward = direction === "rtl" ? deltaX > 0 : deltaX < 0;
  return forward ? 1 : -1;
}

export function solutionSlideIndexForKey(
  current: number,
  key: string,
  length: number,
  direction: "ltr" | "rtl"
) {
  if (key === "Home") return 0;
  if (key === "End") return Math.max(0, length - 1);
  if (key === "ArrowRight") {
    return solutionSlideIndex(current, direction === "rtl" ? -1 : 1, length);
  }
  if (key === "ArrowLeft") {
    return solutionSlideIndex(current, direction === "rtl" ? 1 : -1, length);
  }
  return current;
}

export function solutionSlideMotionForKey(
  current: number,
  next: number,
  key: string,
  direction: "ltr" | "rtl"
): SolutionSlideMotionDirection {
  if (key === "ArrowRight") return direction === "ltr" ? "next" : "previous";
  if (key === "ArrowLeft") return direction === "ltr" ? "previous" : "next";
  return next >= current ? "next" : "previous";
}

export function tabPanelState({
  activeIndex,
  enhanced,
  index,
  previousIndex
}: {
  activeIndex: number;
  enhanced: boolean;
  index: number;
  previousIndex: number | null;
}) {
  if (!enhanced) return "visible" as const;
  if (index === activeIndex) return "active" as const;
  if (index === previousIndex) return "outgoing" as const;
  return "inactive" as const;
}

export type TabPanelState = ReturnType<typeof tabPanelState>;

export function tabPanelAccessibility(enhanced: boolean, state: TabPanelState) {
  const isolated = enhanced && state !== "active";
  return {
    ariaHidden: isolated ? (true as const) : undefined,
    inert: isolated,
    tabIndex: isolated ? -1 : 0
  };
}
