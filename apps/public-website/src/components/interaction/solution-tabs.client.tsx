"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent
} from "react";

import type { MotionSectionPreset } from "../../lib/motion-policy";
import {
  solutionSlideIndex,
  solutionSlideIndexForKey,
  solutionSlideMotionForKey,
  stableTabIds,
  tabIndexForKey,
  tabPanelAccessibility,
  tabPanelState,
  type SolutionSliderLabels,
  type SolutionSlideMotionDirection,
  type SolutionTabItem
} from "./solution-tabs-state";
import { SolutionTabsSlider } from "./solution-tabs-slider.client";
import { useSliderClock, useSliderHold, type SliderPauses } from "./use-slider-playback.client";
import { useLoopVisibility } from "./use-loop-visibility.client";
import { useMotionEnvironment } from "./use-motion-environment.client";
import { useSolutionTabIndicator } from "./use-solution-tab-indicator.client";
import { useSolutionSliderVisibility } from "./use-solution-slider-visibility.client";

export {
  solutionSlideIndex,
  solutionSlideIndexForKey,
  solutionSlideMotionForKey,
  stableTabIds,
  tabIndexForKey,
  tabPanelAccessibility,
  tabPanelState
} from "./solution-tabs-state";

export function SolutionTabs({
  autoplay = true,
  loop = true,
  pauseOnHover = false,
  pauseOnHold = true,
  autoplayIntervalMs = 5_000,
  direction,
  intensity,
  items,
  label,
  sectionMotion,
  sliderLabels,
  widgetId
}: Readonly<
  SliderPauses & {
    loop?: boolean;
    autoplay?: boolean;
    autoplayIntervalMs?: number;
    direction: "ltr" | "rtl";
    intensity: number;
    items: SolutionTabItem[];
    label: string;
    sectionMotion: MotionSectionPreset;
    sliderLabels: SolutionSliderLabels;
    widgetId: string;
  }
>) {
  const [activeId, setActiveId] = useState(items[0]?.id);
  const activeIndex = Math.max(
    0,
    items.findIndex((item) => item.id === activeId)
  );
  const activeTone = items[activeIndex]?.tone ?? "teal";
  const [previousIndex, setPreviousIndex] = useState<number | null>(null);
  const [slideMotion, setSlideMotion] = useState<SolutionSlideMotionDirection>("next");
  const [slideIndexes, setSlideIndexes] = useState(() => items.map(() => 0));
  const [previousSlides, setPreviousSlides] = useState<Array<number | null>>(() =>
    items.map(() => null)
  );
  const [announcement, setAnnouncement] = useState("");
  const [enhanced, setEnhanced] = useState(false);
  const [focusWithin, setFocusWithin] = useState(false);
  const [hovered, setHovered] = useState(false);
  const hold = useSliderHold(pauseOnHold);
  const tabsRef = useRef<Array<HTMLButtonElement | null>>([]);
  const rootRef = useRef<HTMLDivElement>(null);
  const { inViewport } = useLoopVisibility(rootRef);
  const sliderVisible = useSolutionSliderVisibility(rootRef, enhanced, activeIndex);
  const { policy, ready } = useMotionEnvironment({
    allowCompactAutoplay: true,
    autoplay:
      autoplay &&
      (items[activeIndex]?.slides.length ?? 0) > 1 &&
      (loop || (slideIndexes[activeIndex] ?? 0) < (items[activeIndex]?.slides.length ?? 0) - 1),
    focusWithin: focusWithin || hold.held,
    hovered: pauseOnHover && hovered,
    inViewport: sliderVisible,
    intensity,
    sectionMotion
  });
  const { geometry: indicatorGeometry, tabListRef } = useSolutionTabIndicator({
    activeIndex,
    animate: policy.motionEnabled,
    enhanced,
    inViewport,
    itemCount: items.length,
    tabsRef
  });
  const transitionMs = Math.max(1, policy.solutionTabTransitionMs);
  const intervalMs = Math.min(60_000, Math.max(3_000, autoplayIntervalMs));
  useEffect(() => setEnhanced(true), []);
  useEffect(() => {
    if (!enhanced || previousIndex === null) return;
    const timeoutId = window.setTimeout(() => setPreviousIndex(null), transitionMs);
    return () => window.clearTimeout(timeoutId);
  }, [enhanced, previousIndex, transitionMs]);
  useEffect(() => {
    if (!previousSlides.some((index) => index !== null)) return;
    const timeoutId = window.setTimeout(
      () => setPreviousSlides(items.map(() => null)),
      transitionMs
    );
    return () => window.clearTimeout(timeoutId);
  }, [items, previousSlides, transitionMs]);

  const selectSlide = useCallback(
    (
      tabIndex: number,
      requested: number,
      announce: boolean,
      requestedMotion?: SolutionSlideMotionDirection
    ) => {
      const slides = items[tabIndex]?.slides ?? [];
      if (slides.length <= 1 || (!loop && (requested < 0 || requested >= slides.length))) return;
      const next = solutionSlideIndex(requested, 0, slides.length);
      const previous = slideIndexes[tabIndex] ?? 0;
      if (next === previous) return;
      setSlideMotion(requestedMotion ?? (requested >= previous ? "next" : "previous"));
      setPreviousSlides(
        items.map((_, index) => (policy.motionEnabled && index === tabIndex ? previous : null))
      );
      setSlideIndexes((current) =>
        items.map((_, index) => (index === tabIndex ? next : (current[index] ?? 0)))
      );
      if (announce) setAnnouncement(`${sliderLabels.slide} ${next + 1}`);
    },
    [items, loop, policy.motionEnabled, slideIndexes, sliderLabels.slide]
  );

  const current = slideIndexes[activeIndex] ?? 0;
  useSliderClock(
    `${widgetId}:${activeIndex}:${current}`,
    intervalMs,
    enhanced && ready && policy.autoplayState === "playing",
    () => selectSlide(activeIndex, current + 1, false, "next")
  );

  const selectTab = (index: number) => {
    if (index === activeIndex) return;
    setPreviousIndex(policy.motionEnabled ? activeIndex : null);
    setPreviousSlides(items.map(() => null));
    setActiveId(items[index]?.id);
    setHovered(false);
    setFocusWithin(false);
    setAnnouncement("");
  };

  const onTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, current: number) => {
    const next = tabIndexForKey(current, event.key, items.length, direction);
    if (next === current && !["Home", "End"].includes(event.key)) return;
    event.preventDefault();
    selectTab(next);
    tabsRef.current[next]?.focus({ preventScroll: true });
  };

  const onSliderKeyDown = (event: KeyboardEvent<HTMLDivElement>, tabIndex: number) => {
    const slides = items[tabIndex]?.slides ?? [];
    const current = slideIndexes[tabIndex] ?? 0;
    const next = solutionSlideIndexForKey(current, event.key, slides.length, direction);
    if (next === current && !["Home", "End"].includes(event.key)) return;
    event.preventDefault();
    if (!loop && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
      const forward = (event.key === "ArrowRight") === (direction === "ltr");
      if (forward ? current === slides.length - 1 : current === 0) return;
    }
    selectSlide(
      tabIndex,
      next,
      true,
      solutionSlideMotionForKey(current, next, event.key, direction)
    );
  };

  return (
    <div
      className="home-tabs"
      data-active-tone={activeTone}
      data-autoplay-state={policy.autoplayState}
      data-pause-on-hover={pauseOnHover}
      data-pause-on-hold={pauseOnHold}
      data-loop={loop}
      data-tab-transition={enhanced && previousIndex !== null ? "running" : "idle"}
      data-tabs-enhanced={enhanced ? "true" : "false"}
      ref={rootRef}
      style={
        {
          "--solution-section-orb": activeTone.startsWith("#") ? activeTone : undefined,
          "--solution-slide-interval": `${intervalMs}ms`,
          "--solution-tabs-duration": `${transitionMs}ms`
        } as CSSProperties
      }
    >
      <div aria-label={label} className="home-tabs__list" ref={tabListRef} role="tablist">
        {items.map((item, index) => {
          const ids = stableTabIds(widgetId, index);
          return (
            <button
              aria-controls={ids.panelId}
              aria-selected={index === activeIndex}
              className="home-tabs__tab"
              id={ids.tabId}
              key={item.id}
              onClick={() => selectTab(index)}
              onKeyDown={(event) => onTabKeyDown(event, index)}
              ref={(element) => {
                tabsRef.current[index] = element;
              }}
              role="tab"
              tabIndex={index === activeIndex ? 0 : -1}
              type="button"
            >
              {item.label}
            </button>
          );
        })}
        <span
          aria-hidden="true"
          className="home-tabs__indicator"
          data-ready={enhanced && indicatorGeometry.inlineSize > 0 ? "true" : "false"}
          role="presentation"
          style={
            {
              "--solution-tab-indicator-inline-size": `${indicatorGeometry.inlineSize}px`,
              "--solution-tab-indicator-x": `${indicatorGeometry.x}px`,
              "--solution-tab-indicator-y": `${indicatorGeometry.y}px`
            } as CSSProperties
          }
        />
      </div>
      <div className="home-tabs__panels">
        {items.map((item, tabIndex) => {
          const ids = stableTabIds(widgetId, tabIndex);
          const state = tabPanelState({ activeIndex, enhanced, index: tabIndex, previousIndex });
          const accessibility = tabPanelAccessibility(enhanced, state);
          const activeSlide = solutionSlideIndex(
            slideIndexes[tabIndex] ?? 0,
            0,
            item.slides.length
          );
          const previousSlide = previousSlides[tabIndex] ?? null;
          return (
            <div
              aria-hidden={accessibility.ariaHidden}
              aria-labelledby={ids.tabId}
              className="home-tabs__panel"
              data-tab-panel-state={state}
              id={ids.panelId}
              inert={accessibility.inert ? true : undefined}
              key={item.id}
              role="tabpanel"
              tabIndex={accessibility.tabIndex}
            >
              <article
                className="home-solution-panel"
                data-solution-tone={item.tone}
                style={
                  item.tone.startsWith("#")
                    ? ({ "--solution-accent": item.tone } as CSSProperties)
                    : undefined
                }
              >
                <div className="home-solution-panel__copy">{item.content}</div>
                <SolutionTabsSlider
                  activeSlide={activeSlide}
                  direction={direction}
                  enhanced={enhanced}
                  item={item}
                  onFocusChange={setFocusWithin}
                  onHoverChange={setHovered}
                  loop={loop}
                  onHold={hold.onPointerDownCapture}
                  onKeyDown={onSliderKeyDown}
                  previousSlide={previousSlide}
                  selectSlide={selectSlide}
                  slideMotion={slideMotion}
                  sliderLabels={sliderLabels}
                  tabIndex={tabIndex}
                />
              </article>
            </div>
          );
        })}
      </div>
      <p aria-atomic="true" aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </div>
  );
}
