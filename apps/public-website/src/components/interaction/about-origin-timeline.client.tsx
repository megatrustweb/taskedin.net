"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode
} from "react";

import type { MotionSectionPreset } from "../../lib/motion-policy";
import { featureWheelFocusEvent } from "../shell/header-motion.client";
import {
  boundedFeatureWheelIndex,
  featureWheelScrollProgress
} from "./feature-option-wheel.client";
import { useMotionEnvironment } from "./use-motion-environment.client";
import { AboutTimelineDecoration } from "./about-timeline-decoration";
import { useAboutTimelineReplay } from "./about-timeline-replay.client";

const ABOUT_TIMELINE_EDGE_HOLD_STEPS = 1;

export type AboutTimelineItem = {
  date: string;
  id: string;
  label: string;
  panel: ReactNode;
  title: string;
};

export function aboutTimelineCardShift(
  index: number,
  selectionProgress: number,
  itemCount: number,
  stepPx = 176
) {
  const safeCount = Math.max(1, Math.trunc(itemCount));
  const safeProgress = Number.isFinite(selectionProgress)
    ? Math.max(0, Math.min(1, selectionProgress))
    : 0;
  const safeStep = Number.isFinite(stepPx) ? Math.max(0, stepPx) : 0;
  const selectionPosition = safeProgress * Math.max(0, safeCount - 1);
  return Math.round((index - selectionPosition) * safeStep * 1000) / 1000;
}

export function aboutTimelineIndexForKey(
  current: number,
  key: string,
  length: number,
  direction: "ltr" | "rtl"
) {
  if (key === "Home") return 0;
  if (key === "End") return Math.max(0, length - 1);
  if (key === "ArrowUp") return boundedFeatureWheelIndex(current, -1, length);
  if (key === "ArrowDown") return boundedFeatureWheelIndex(current, 1, length);
  if (key === "ArrowLeft") {
    return boundedFeatureWheelIndex(current, direction === "rtl" ? 1 : -1, length);
  }
  if (key === "ArrowRight") {
    return boundedFeatureWheelIndex(current, direction === "rtl" ? -1 : 1, length);
  }
  return current;
}

export function aboutTimelineScrollProgress({
  itemCount,
  stageHeight,
  stageTop,
  viewportHeight
}: Readonly<{
  itemCount: number;
  stageHeight: number;
  stageTop: number;
  viewportHeight: number;
}>) {
  return featureWheelScrollProgress({
    edgeHoldSteps: ABOUT_TIMELINE_EDGE_HOLD_STEPS,
    headerOffset: 0,
    itemCount,
    stageHeight,
    stageTop,
    viewportHeight
  });
}

export function aboutTimelineScrollTarget({
  index,
  itemCount,
  stageDocumentTop,
  stageHeight,
  viewportHeight
}: Readonly<{
  index: number;
  itemCount: number;
  stageDocumentTop: number;
  stageHeight: number;
  viewportHeight: number;
}>) {
  const safeCount = Math.max(1, itemCount);
  const safeIndex = Math.max(0, Math.min(safeCount - 1, Math.trunc(index)));
  const scrollRange = Math.max(1, stageHeight - viewportHeight);
  const selectionSteps = Math.max(0, safeCount - 1);
  const totalSteps = selectionSteps + ABOUT_TIMELINE_EDGE_HOLD_STEPS * 2;
  const stepRange = totalSteps > 0 ? scrollRange / totalSteps : 0;
  const selectionRange = selectionSteps * stepRange;
  const selectionOffset =
    ABOUT_TIMELINE_EDGE_HOLD_STEPS * stepRange +
    (safeIndex / Math.max(1, selectionSteps)) * selectionRange;
  return Math.round(stageDocumentTop + selectionOffset);
}

export function AboutOriginTimeline({
  ariaLabel,
  direction,
  editorPreview = false,
  heading,
  intensity,
  items,
  sectionMotion,
  widgetId
}: Readonly<{
  ariaLabel: string;
  direction: "ltr" | "rtl";
  editorPreview?: boolean;
  heading: ReactNode;
  intensity: number;
  items: readonly AboutTimelineItem[];
  sectionMotion: MotionSectionPreset;
  widgetId: string;
}>) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [tooTall, setTooTall] = useState(false);
  const activeIndexRef = useRef(0);
  const stageRef = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLOListElement>(null);
  const { policy, ready } = useMotionEnvironment({ intensity, sectionMotion });
  const enhanced = ready && !editorPreview && policy.motionEnabled && items.length > 1 && !tooTall;
  const replay = useAboutTimelineReplay({
    elementRef: stageRef,
    enabled: ready && !editorPreview && policy.motionEnabled
  });
  const sourceId = `${widgetId}-about-origin`;
  const revealTranslation = Math.round((policy.maxTranslationPx / 70) * 24 * 1000) / 1000;
  const headingTranslation = Math.round(revealTranslation * -0.6 * 1000) / 1000;

  const updateActiveIndex = useCallback(
    (next: number) => {
      const bounded = boundedFeatureWheelIndex(
        activeIndexRef.current,
        next - activeIndexRef.current,
        items.length
      );
      activeIndexRef.current = bounded;
      setActiveIndex(bounded);
      return bounded;
    },
    [items.length]
  );

  useEffect(() => {
    if (activeIndex < items.length) return;
    updateActiveIndex(Math.max(0, items.length - 1));
  }, [activeIndex, items.length, updateActiveIndex]);

  useEffect(() => {
    // Measure all milestones, including the hidden ones. Only retry after a viewport
    // change so switching back to the wider document-flow layout cannot loop.
    if (tooTall) {
      const retry = () => setTooTall(false);
      window.addEventListener("resize", retry);
      return () => window.removeEventListener("resize", retry);
    }
    const stage = stageRef.current;
    if (!stage || !enhanced) return;
    const stickyWindow = window.matchMedia("(min-width: 840px)");
    const panels = Array.from(
      stage.querySelectorAll<HTMLElement>(
        ".about-origin-timeline__intro, .about-origin-timeline__rail > li"
      )
    );
    const observer = new ResizeObserver(() => {
      if (!stickyWindow.matches) return;
      if (panels.some((panel) => panel.offsetHeight > window.innerHeight - 36)) {
        setTooTall(true);
      }
    });
    observer.observe(stage);
    panels.forEach((panel) => observer.observe(panel));
    return () => observer.disconnect();
  }, [enhanced, items.length, tooTall]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || !enhanced) return;

    const stickyWindow = window.matchMedia("(min-width: 840px)");
    let frame = 0;
    let headerLocked = false;
    const setHeaderLock = (active: boolean) => {
      if (headerLocked === active) return;
      headerLocked = active;
      document.dispatchEvent(
        new CustomEvent(featureWheelFocusEvent, { detail: { active, sourceId } })
      );
    };
    const update = () => {
      frame = 0;
      if (!stickyWindow.matches) {
        stage.dataset.aboutTimelineState = "disabled";
        stage.style.setProperty("--about-timeline-scroll-progress", "0");
        setHeaderLock(false);
        return;
      }
      const bounds = stage.getBoundingClientRect();
      const progress = aboutTimelineScrollProgress({
        itemCount: items.length,
        stageHeight: bounds.height,
        stageTop: bounds.top,
        viewportHeight: window.innerHeight
      });
      stage.dataset.aboutTimelineState = progress.state;
      stage.style.setProperty("--about-timeline-scroll-progress", progress.progress.toFixed(4));
      stage.style.setProperty(
        "--about-timeline-selection-progress",
        progress.selectionProgress.toFixed(4)
      );
      const markerStep = Math.min(176, Math.max(52, (window.innerHeight - 72) / 8));
      Array.from(railRef.current?.children ?? []).forEach((item, index) => {
        (item as HTMLElement).style.setProperty(
          "--about-timeline-card-shift",
          `${aboutTimelineCardShift(index, progress.selectionProgress, items.length, markerStep)}px`
        );
      });
      setHeaderLock(progress.state === "active");
      if (activeIndexRef.current !== progress.index) updateActiveIndex(progress.index);
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    const resizeObserver = new ResizeObserver(schedule);
    resizeObserver.observe(stage);
    stickyWindow.addEventListener("change", schedule);
    window.addEventListener("resize", schedule);
    window.addEventListener("scroll", schedule, { passive: true });
    window.visualViewport?.addEventListener("resize", schedule);
    update();
    return () => {
      setHeaderLock(false);
      window.cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      stickyWindow.removeEventListener("change", schedule);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("scroll", schedule);
      window.visualViewport?.removeEventListener("resize", schedule);
    };
  }, [enhanced, items.length, sourceId, updateActiveIndex]);

  const select = (index: number, focus = false) => {
    const next = updateActiveIndex(index);
    const pinned = enhanced && window.matchMedia("(min-width: 840px)").matches;
    if (focus) {
      window.requestAnimationFrame(() => {
        railRef.current
          ?.querySelector<HTMLButtonElement>(`[data-about-timeline-marker="${next}"]`)
          ?.focus({ preventScroll: pinned });
      });
    }
    if (!pinned) return;
    const stage = stageRef.current;
    if (!stage) return;
    const bounds = stage.getBoundingClientRect();
    window.scrollTo({
      behavior: policy.motionEnabled ? "smooth" : "auto",
      top: aboutTimelineScrollTarget({
        index: next,
        itemCount: items.length,
        stageDocumentTop: window.scrollY + bounds.top,
        stageHeight: bounds.height,
        viewportHeight: window.innerHeight
      })
    });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLOListElement>) => {
    if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const next = aboutTimelineIndexForKey(
      activeIndexRef.current,
      event.key,
      items.length,
      direction
    );
    if (next === activeIndexRef.current && !["Home", "End"].includes(event.key)) return;
    event.preventDefault();
    select(next, true);
  };

  return (
    <div
      className="about-origin-timeline"
      data-about-origin-timeline={widgetId}
      data-about-timeline-enhanced={enhanced ? "true" : "false"}
      data-about-timeline-input="native-document"
      data-about-timeline-ready={ready ? "true" : "false"}
      data-about-timeline-scroll-scope="page"
      data-about-timeline-state={enhanced ? "before" : "static"}
      data-motion-direction={replay.direction}
      data-motion-enhanced={ready && policy.motionEnabled ? "true" : "false"}
      data-motion-replay="true"
      data-motion-state={replay.state}
      ref={stageRef}
      style={
        {
          "--about-timeline-active-index": activeIndex,
          "--about-timeline-item-count": items.length,
          "--about-timeline-stage-height": `${Math.max(3, items.length + 1) * 100}dvh`,
          "--about-timeline-transition-duration": `${policy.capabilityTransitionMs}ms`,
          "--motion-boundary-translation": `${revealTranslation}px`,
          "--motion-heading-translation-negative": `${headingTranslation}px`
        } as CSSProperties
      }
    >
      <div className="about-origin-timeline__viewport">
        <AboutTimelineDecoration />
        <div className="about-origin-timeline__intro">
          {heading}
          <div aria-hidden="true" className="about-origin-timeline__progress">
            <span />
          </div>
          <p aria-live="polite" className="about-origin-timeline__count">
            <span>{String(activeIndex + 1).padStart(2, "0")}</span>
            <span aria-hidden="true"> / </span>
            <span>{String(items.length).padStart(2, "0")}</span>
          </p>
        </div>
        <ol
          aria-label={ariaLabel}
          className="about-origin-timeline__rail"
          onKeyDown={onKeyDown}
          ref={railRef}
          tabIndex={0}
        >
          {items.map((item, index) => (
            <li
              data-about-timeline-active={index === activeIndex ? "true" : "false"}
              data-about-timeline-side={index % 2 === 0 ? "start" : "end"}
              key={item.id}
              style={
                {
                  "--about-timeline-card-shift": `${aboutTimelineCardShift(
                    index,
                    activeIndex / Math.max(1, items.length - 1),
                    items.length
                  )}px`
                } as CSSProperties
              }
            >
              <button
                aria-current={index === activeIndex ? "step" : undefined}
                aria-label={`${item.label}: ${item.title}`}
                className="about-origin-timeline__marker"
                data-about-timeline-marker={index}
                onClick={() => select(index)}
                tabIndex={index === activeIndex ? 0 : -1}
                type="button"
              >
                <span>{String(index + 1).padStart(2, "0")}</span>
              </button>
              <article>{item.panel}</article>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
