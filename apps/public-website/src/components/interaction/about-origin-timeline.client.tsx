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
import { boundedFeatureWheelIndex } from "./feature-option-wheel.client";
import { useMotionEnvironment } from "./use-motion-environment.client";
import { AboutTimelineDecoration } from "./about-timeline-decoration";
import { useAboutTimelineReplay } from "./about-timeline-replay.client";

import {
  aboutTimelineIndexForKey,
  aboutTimelineScrollProgress,
  aboutTimelineScrollTarget,
  paintMilestones
} from "./about-timeline-layout";
export {
  aboutTimelineCardShift,
  aboutTimelineIndexForKey,
  aboutTimelineScrollProgress,
  aboutTimelineScrollTarget
} from "./about-timeline-layout";

export type AboutTimelineItem = {
  date: string;
  id: string;
  label: string;
  panel: ReactNode;
  title: string;
};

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
  const previewPosition = useRef(0);
  const enhanced = ready && policy.motionEnabled && items.length > 1 && !tooTall;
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
      const height = editorPreview ? stage.clientHeight : window.innerHeight;
      if (panels.some((panel) => panel.offsetHeight > height - 36)) {
        setTooTall(true);
      }
    });
    observer.observe(stage);
    panels.forEach((panel) => observer.observe(panel));
    return () => observer.disconnect();
  }, [editorPreview, enhanced, items.length, tooTall]);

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
      const previewProgress = Math.min(1, previewPosition.current / Math.max(1, items.length - 1));
      const progress = editorPreview
        ? {
            state: "active",
            index: Math.round(previewProgress * (items.length - 1)),
            progress: previewProgress,
            selectionProgress: previewProgress
          }
        : aboutTimelineScrollProgress({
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
      paintMilestones(railRef.current, progress.selectionProgress);
      setHeaderLock(!editorPreview && progress.state === "active");
      if (activeIndexRef.current !== progress.index) updateActiveIndex(progress.index);
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    const onPreviewWheel = (event: WheelEvent) => {
      if (
        !stickyWindow.matches ||
        event.ctrlKey ||
        event.metaKey ||
        event.defaultPrevented ||
        Math.abs(event.deltaX) > Math.abs(event.deltaY)
      )
        return;
      const pixels =
        event.deltaY *
        (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? stage.clientHeight : 1);
      const next = Math.max(
        0,
        Math.min(
          items.length - 1,
          previewPosition.current + pixels / Math.max(120, stage.clientHeight * 0.4)
        )
      );
      if (next === previewPosition.current) return;
      if (event.cancelable) event.preventDefault();
      previewPosition.current = next;
      schedule();
    };
    if (editorPreview) stage.addEventListener("wheel", onPreviewWheel, { passive: false });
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
      stage.removeEventListener("wheel", onPreviewWheel);
      stickyWindow.removeEventListener("change", schedule);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("scroll", schedule);
      window.visualViewport?.removeEventListener("resize", schedule);
    };
  }, [editorPreview, enhanced, items.length, sourceId, updateActiveIndex]);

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
    if (editorPreview) {
      previewPosition.current = next;
      const progress = next / Math.max(1, items.length - 1);
      paintMilestones(railRef.current, progress);
      stage.style.setProperty("--about-timeline-scroll-progress", String(progress));
      return;
    }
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
      data-about-timeline-preview={editorPreview || undefined}
      data-about-timeline-input={editorPreview ? "preview" : "native-document"}
      data-about-timeline-ready={ready ? "true" : "false"}
      data-about-timeline-scroll-scope={editorPreview ? "preview" : "page"}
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
