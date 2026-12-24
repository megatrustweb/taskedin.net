"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRef, type KeyboardEvent, type PointerEvent } from "react";

import { solutionSwipeStep } from "./solution-tabs-state";
import type {
  SolutionSliderLabels,
  SolutionSlideMotionDirection,
  SolutionTabItem
} from "./solution-tabs-state";

export function SolutionTabsSlider({
  activeSlide,
  direction,
  enhanced,
  item,
  onFocusChange,
  onHoverChange,
  loop,
  onHold,
  onKeyDown,
  previousSlide,
  selectSlide,
  slideMotion,
  sliderLabels,
  tabIndex
}: Readonly<{
  activeSlide: number;
  direction: "ltr" | "rtl";
  enhanced: boolean;
  item: SolutionTabItem;
  onFocusChange?: (focused: boolean) => void;
  onHoverChange?: (hovered: boolean) => void;
  loop: boolean;
  onHold: (event: PointerEvent<HTMLElement>) => void;
  onKeyDown: (event: KeyboardEvent<HTMLDivElement>, tabIndex: number) => void;
  previousSlide: number | null;
  selectSlide: (
    tabIndex: number,
    requested: number,
    announce: boolean,
    requestedMotion?: SolutionSlideMotionDirection
  ) => void;
  slideMotion: SolutionSlideMotionDirection;
  sliderLabels: SolutionSliderLabels;
  tabIndex: number;
}>) {
  const PreviousIcon = direction === "rtl" ? ChevronRight : ChevronLeft;
  const NextIcon = direction === "rtl" ? ChevronLeft : ChevronRight;
  const swipe = useRef<{ pointerId: number; x: number; y: number } | null>(null);
  const swipeEnabled = enhanced && item.slides.length > 1;
  // Retain a user's existing focus when the region takes over the tab stop.
  const viewportTabIndex = enhanced ? -1 : 0;

  function beginSwipe(event: PointerEvent<HTMLDivElement>) {
    swipe.current =
      swipeEnabled && event.isPrimary && event.pointerType === "touch"
        ? { pointerId: event.pointerId, x: event.clientX, y: event.clientY }
        : null;
  }

  function endSwipe(event: PointerEvent<HTMLDivElement>) {
    const start = swipe.current;
    swipe.current = null;
    if (!start || start.pointerId !== event.pointerId) return;
    const step = solutionSwipeStep(event.clientX - start.x, event.clientY - start.y, direction);
    if (step) selectSlide(tabIndex, activeSlide + step, true, step === 1 ? "next" : "previous");
  }

  return (
    <div
      aria-label={`${sliderLabels.carousel}: ${item.label}`}
      className="home-solution-slider"
      data-slide-motion={slideMotion}
      data-slide-transition={previousSlide === null ? "idle" : "running"}
      data-slider-enhanced={enhanced ? "true" : "false"}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) onFocusChange?.(false);
      }}
      onFocus={(event) => onFocusChange?.(event.target.matches(":focus-visible"))}
      onMouseEnter={() => onHoverChange?.(true)}
      onMouseLeave={() => onHoverChange?.(false)}
      onPointerDownCapture={onHold}
      onKeyDown={(event) => onKeyDown(event, tabIndex)}
      role="region"
      tabIndex={enhanced ? 0 : undefined}
    >
      <div
        className="home-solution-slider__viewport"
        data-swipe={swipeEnabled || undefined}
        onPointerDown={beginSwipe}
        onPointerUp={endSwipe}
        onPointerCancel={() => {
          swipe.current = null;
        }}
        role="list"
        tabIndex={item.slides.length > 1 ? viewportTabIndex : undefined}
      >
        {item.slides.map((slide, slideIndex) => {
          const slideState =
            slideIndex === activeSlide
              ? "active"
              : slideIndex === previousSlide
                ? "outgoing"
                : "inactive";
          return (
            <figure
              aria-hidden={enhanced && slideState !== "active" ? true : undefined}
              className="home-solution-slider__slide"
              data-slide-state={slideState}
              inert={enhanced && slideState !== "active" ? true : undefined}
              key={slide.id}
              role="listitem"
            >
              {slide.media}
              {slide.label ? <figcaption className="sr-only">{slide.label}</figcaption> : null}
            </figure>
          );
        })}
      </div>
      {item.slides.length > 1 ? (
        <div className="home-solution-slider__controls">
          <button
            disabled={!loop && activeSlide === 0}
            aria-label={sliderLabels.previous}
            className="home-solution-slider__arrow"
            onClick={() => selectSlide(tabIndex, activeSlide - 1, true, "previous")}
            type="button"
          >
            <PreviousIcon aria-hidden="true" size={21} strokeWidth={2.2} />
          </button>
          <div className="home-solution-slider__dots">
            {item.slides.map((slide, slideIndex) => (
              <button
                aria-current={slideIndex === activeSlide ? "true" : undefined}
                aria-label={`${sliderLabels.slide} ${slideIndex + 1}`}
                className="home-solution-slider__dot"
                key={`${slide.id}-dot`}
                onClick={() => selectSlide(tabIndex, slideIndex, true)}
                type="button"
              />
            ))}
          </div>
          <button
            disabled={!loop && activeSlide === item.slides.length - 1}
            aria-label={sliderLabels.next}
            className="home-solution-slider__arrow"
            onClick={() => selectSlide(tabIndex, activeSlide + 1, true, "next")}
            type="button"
          >
            <NextIcon aria-hidden="true" size={21} strokeWidth={2.2} />
          </button>
        </div>
      ) : null}
    </div>
  );
}
