"use client";

import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import {
  Children,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type ReactNode
} from "react";

import type { MotionSectionPreset } from "../../lib/motion-policy";
import { formatLocalizedNumber } from "../../lib/localized-number";
import { LocalizedNumber } from "../ui/localized-number";
import type { CarouselLabels } from "./interaction-labels";
import { CarouselSlides } from "./carousel-slides";
import { useCarouselPointer } from "./use-carousel-pointer.client";
import { observeShowcaseImages } from "./showcase-images.client";
import { useSliderClock, useSliderHold, type SliderPauses } from "./use-slider-playback.client";
import { useLoopVisibility } from "./use-loop-visibility.client";
import { useMotionEnvironment } from "./use-motion-environment.client";

import {
  carouselAutoplayInterval,
  carouselIndexForKey,
  carouselLogicalIndex,
  carouselSelection,
  carouselScrollSourceAfterAutoplayToggle,
  carouselStoppedAfterInteraction,
  nearestCarouselPhysicalIndex,
  nextCarouselIndex,
  shouldInitializeCarousel,
  shouldRenderAutoplayControl,
  type CarouselInteractionSource,
  type CarouselSelectionSource,
  type CarouselSelectionState
} from "./carousel-navigation";
import { carouselDeckCopies, connectCarouselRail, lastFiniteSlide } from "./carousel-rail";

function paddedCounter(index: number, length: number) {
  const digits = Math.max(2, String(length).length);
  return `${String(index + 1).padStart(digits, "0")} / ${String(length).padStart(digits, "0")}`;
}

export function CardCarousel({
  autoplayAtCompact = false,
  autoplay = false,
  autoplayIntervalMs,
  pauseOnHover = false,
  pauseOnHold = true,
  children,
  className,
  direction,
  draggable = false,
  footerAction,
  initialIndex = 0,
  intensity,
  labels,
  loop = false,
  pointerGlow = false,
  preloadShowcaseImages = false,
  sectionMotion,
  showArrows = true,
  showAutoplayControl = true,
  showCounter = false,
  showPagination = true,
  stopAutoplayOnInteraction = true,
  variant = "default",
  widgetId
}: Readonly<
  SliderPauses & {
    autoplay?: boolean;
    autoplayAtCompact?: boolean;
    autoplayIntervalMs?: number;
    children: ReactNode;
    className: string;
    direction: "ltr" | "rtl";
    draggable?: boolean;
    footerAction?: ReactNode;
    initialIndex?: number;
    intensity: number;
    labels: CarouselLabels;
    loop?: boolean;
    pointerGlow?: boolean;
    preloadShowcaseImages?: boolean;
    sectionMotion: MotionSectionPreset;
    showArrows?: boolean;
    showAutoplayControl?: boolean;
    showCounter?: boolean;
    showPagination?: boolean;
    stopAutoplayOnInteraction?: boolean;
    variant?: "default" | "motion" | "snap";
    widgetId: string;
  }
>) {
  const cards = Children.toArray(children);
  const looping = loop && cards.length > 1;
  const motionCarousel = variant === "motion";
  const intervalMs = carouselAutoplayInterval(autoplayIntervalMs);
  const language = direction === "rtl" ? "ar" : "en";
  const PreviousIcon = direction === "rtl" ? ChevronRight : ChevronLeft;
  const NextIcon = direction === "rtl" ? ChevronLeft : ChevronRight;
  const railRef = useRef<HTMLDivElement>(null);
  const controller = useRef<ReturnType<typeof connectCarouselRail> | null>(null);
  const [visibleSlots, setVisibleSlots] = useState(0);
  const [visited, setVisited] = useState(false);
  const [selection, setSelection] = useState<CarouselSelectionState>({
    activeIndex: initialIndex >= 0 && initialIndex < cards.length ? initialIndex : 0,
    announcementIndex: null
  });
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [focusWithin, setFocusWithin] = useState(false);
  const [hovered, setHovered] = useState(false);
  const hold = useSliderHold(pauseOnHold);
  const [userStopped, setUserStopped] = useState(false);
  const { inViewport } = useLoopVisibility(railRef);
  const { policy, ready } = useMotionEnvironment({
    allowCompactAutoplay: autoplayAtCompact,
    autoplay,
    focusWithin: focusWithin || hold.held,
    hovered: pauseOnHover && hovered,
    inViewport,
    intensity,
    sectionMotion,
    userStopped
  });
  // Keep the decks stable after the first intersection. Visibility still pauses autoplay.
  useEffect(() => {
    if (inViewport) setVisited(true);
  }, [inViewport]);
  const initializeCarousel = shouldInitializeCarousel({
    cardCount: cards.length,
    inViewport: inViewport || visited,
    ready
  });
  const enhancedLoop = looping && initializeCarousel;
  const lastIndex = loop ? cards.length - 1 : lastFiniteSlide(cards.length, visibleSlots);
  const canNavigate = lastIndex > 0;
  const autoplayState =
    !canNavigate || (!loop && selection.activeIndex >= lastIndex)
      ? "disabled"
      : policy.autoplayState;

  const copyIndexes = carouselDeckCopies(cards.length, visibleSlots, enhancedLoop);
  useEffect(() => {
    if (!preloadShowcaseImages || !railRef.current) return;
    return observeShowcaseImages(railRef.current, looping);
  }, [children, copyIndexes.length, looping, preloadShowcaseImages]);

  const stopForInteraction = (source: CarouselInteractionSource) => {
    setUserStopped((current) =>
      carouselStoppedAfterInteraction(current, stopAutoplayOnInteraction, source)
    );
  };

  const pointer = useCarouselPointer({
    draggable,
    dragPosition:
      motionCarousel || variant === "snap"
        ? (left) =>
            controller.current?.dragTo(left, policy.motionEnabled ? "smooth" : "instant") ?? left
        : undefined,
    onDragEnd: () => controller.current?.finishDrag(policy.motionEnabled ? "smooth" : "instant"),
    onPointerStart: () => {
      controller.current?.beginManualScroll();
      stopForInteraction("pointer");
    },
    pointerGlow: pointerGlow && policy.pointer === "fine" && policy.motionEnabled
  });

  useLayoutEffect(() => {
    if (!initializeCarousel || !railRef.current) return;
    const connected = connectCarouselRail(railRef.current, {
      centered: motionCarousel,
      snapDrag: variant === "snap",
      count: cards.length,
      direction,
      initialIndex: selection.activeIndex,
      isDragging: pointer.isDragging,
      loop: enhancedLoop,
      onManualScroll: () => stopForInteraction("manual-scroll"),
      onDragIndex: motionCarousel ? setDragIndex : undefined,
      onSettle: (index, source) => {
        if (motionCarousel) setDragIndex(null);
        setSelection((current) =>
          current.activeIndex === index ? current : carouselSelection(current, index, source)
        );
      },
      onVisibleSlots: preloadShowcaseImages || variant === "snap" ? setVisibleSlots : undefined
    });
    controller.current = connected;
    return () => {
      connected.disconnect();
      controller.current = null;
    };
  }, [
    cards.length,
    direction,
    enhancedLoop,
    initializeCarousel,
    motionCarousel,
    variant,
    preloadShowcaseImages,
    stopAutoplayOnInteraction
  ]);

  const selectPhysical = (physicalIndex: number, source: CarouselSelectionSource) => {
    if (!canNavigate) return;
    if (source === "manual") stopForInteraction("manual-navigation");
    const boundedPhysical = enhancedLoop
      ? Math.min(cards.length * 3 - 1, Math.max(0, physicalIndex))
      : Math.min(lastIndex, Math.max(0, physicalIndex));
    const logicalIndex = carouselLogicalIndex(boundedPhysical, cards.length);
    const behavior = policy.motionEnabled ? "smooth" : "auto";
    setSelection((current) => carouselSelection(current, logicalIndex, source));
    // A keyboard or pointer command can beat the first visibility notification.
    // The layout effect then aligns the initial deck to this selection.
    if (!controller.current) {
      setVisited(true);
      return;
    }
    controller.current.navigate(boundedPhysical, behavior, source);
  };

  const selectLogical = (logicalIndex: number, source: CarouselSelectionSource) => {
    selectPhysical(
      enhancedLoop
        ? nearestCarouselPhysicalIndex(controller.current?.index ?? 0, logicalIndex, cards.length)
        : logicalIndex,
      source
    );
  };

  const moveBy = (delta: number, source: CarouselSelectionSource) => {
    if (cards.length <= 1) return;
    if (enhancedLoop) {
      selectPhysical((controller.current?.index ?? 0) + delta, source);
      return;
    }
    selectLogical(nextCarouselIndex(selection.activeIndex, delta, cards.length, loop), source);
  };

  useSliderClock(
    `${widgetId}:${cards.length}:${selection.activeIndex}`,
    intervalMs,
    autoplayState === "playing",
    () => moveBy(1, "autoplay")
  );

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const index = carouselIndexForKey(selection.activeIndex, event.key, cards.length, direction);
    if (index === selection.activeIndex && !["Home", "End"].includes(event.key)) return;
    event.preventDefault();
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      const delta =
        event.key === "ArrowRight" ? (direction === "rtl" ? -1 : 1) : direction === "rtl" ? 1 : -1;
      moveBy(delta, "manual");
      return;
    }
    selectLogical(index, "manual");
  };
  const onBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) setFocusWithin(false);
  };
  const onAutoplayToggle = () => {
    if (carouselScrollSourceAfterAutoplayToggle(userStopped)) controller.current?.resume();
    setUserStopped((stopped) => !stopped);
  };

  return (
    <div
      className="home-carousel"
      data-autoplay={autoplay ? "true" : "false"}
      data-autoplay-compact={autoplayAtCompact ? "true" : "false"}
      data-autoplay-interval={intervalMs}
      data-autoplay-state={autoplayState}
      data-pause-on-hover={pauseOnHover}
      data-pause-on-hold={pauseOnHold}
      onPointerDownCapture={hold.onPointerDownCapture}
      data-carousel-alignment={motionCarousel ? "center" : "start"}
      data-carousel-enhanced={initializeCarousel ? "true" : "false"}
      data-carousel-variant={variant}
      data-direction={direction}
      data-draggable={draggable ? "true" : "false"}
      data-loop={looping ? "true" : "false"}
      data-pointer-glow={pointerGlow ? "true" : "false"}
      data-showcase-motion={preloadShowcaseImages && policy.motionEnabled ? "true" : undefined}
      data-show-autoplay-control={showAutoplayControl ? "true" : "false"}
      data-stop-autoplay-on-interaction={stopAutoplayOnInteraction ? "true" : "false"}
      dir={direction}
      onBlur={onBlur}
      onFocus={(event) => {
        const target = event.target as HTMLElement;
        // Dragging can focus the rail. Only keyboard focus should keep it paused after release.
        setFocusWithin(
          !target.closest(".home-carousel__autoplay") && target.matches(":focus-visible")
        );
      }}
      onKeyDownCapture={() => setFocusWithin(true)}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => {
        setHovered(false);
        pointer.clearPointerGlow();
      }}
      role="region"
      aria-label={labels.carousel}
    >
      <div
        className={className}
        data-carousel={widgetId}
        data-dragging={pointer.dragging ? "true" : "false"}
        onClickCapture={pointer.suppressDraggedClick}
        onDragStart={(event) => draggable && event.preventDefault()}
        onKeyDown={onKeyDown}
        onLostPointerCapture={pointer.finishPointerDrag}
        onPointerCancel={pointer.finishPointerDrag}
        onPointerDown={pointer.onPointerDown}
        onPointerMove={pointer.onPointerMove}
        onPointerUp={pointer.finishPointerDrag}
        onWheel={(event) => {
          if (event.deltaX !== 0 || event.shiftKey) controller.current?.beginManualScroll();
          stopForInteraction("manual-scroll");
        }}
        ref={railRef}
        role="list"
        tabIndex={0}
      >
        <CarouselSlides
          activeIndex={dragIndex ?? selection.activeIndex}
          cards={cards}
          copyIndexes={copyIndexes}
          onFocusItem={
            motionCarousel
              ? (index) => {
                  if (!pointer.isDragging()) selectLogical(index, "manual");
                }
              : undefined
          }
          preloadShowcaseImages={preloadShowcaseImages}
          widgetId={widgetId}
        />
      </div>
      <div className="home-carousel__footer">
        <div className="home-carousel__footer-action">{footerAction}</div>
        <div className="home-carousel__controls">
          {showCounter ? (
            <span aria-live="off" className="home-carousel__counter">
              <LocalizedNumber
                language={language}
                value={paddedCounter(selection.activeIndex, cards.length)}
              />
            </span>
          ) : null}
          {showArrows ? (
            <button
              aria-label={labels.previous}
              className="home-carousel__control"
              data-carousel-control="previous"
              disabled={!canNavigate || (!loop && selection.activeIndex === 0)}
              onClick={() => moveBy(-1, "manual")}
              type="button"
            >
              <PreviousIcon aria-hidden="true" size={22} strokeWidth={2.2} />
            </button>
          ) : null}
          {showPagination ? (
            <div className="home-carousel__pagination">
              {cards.map((_, index) => (
                <button
                  aria-current={index === selection.activeIndex ? "true" : undefined}
                  aria-label={`${labels.slide} ${formatLocalizedNumber(index + 1, language, { useGrouping: false })}`}
                  className="home-carousel__page"
                  data-carousel-page={index}
                  key={`${widgetId}-page-${index}`}
                  onClick={() => selectLogical(index, "manual")}
                  type="button"
                >
                  {motionCarousel ? (
                    <span aria-hidden="true" className="home-carousel__page-label">
                      {labels.slide} <LocalizedNumber language={language} value={index + 1} />
                    </span>
                  ) : null}
                </button>
              ))}
            </div>
          ) : null}
          {showArrows ? (
            <button
              aria-label={labels.next}
              className="home-carousel__control"
              data-carousel-control="next"
              disabled={!canNavigate || (!loop && selection.activeIndex === lastIndex)}
              onClick={() => moveBy(1, "manual")}
              type="button"
            >
              <NextIcon aria-hidden="true" size={22} strokeWidth={2.2} />
            </button>
          ) : null}
          {showAutoplayControl && shouldRenderAutoplayControl(autoplay, ready, autoplayState) ? (
            <button
              aria-label={userStopped ? labels.start : labels.stop}
              aria-pressed={userStopped}
              className="home-carousel__autoplay"
              onClick={onAutoplayToggle}
              title={userStopped ? labels.start : labels.stop}
              type="button"
            >
              {userStopped ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
              <span className="sr-only">{userStopped ? labels.start : labels.stop}</span>
            </button>
          ) : null}
        </div>
      </div>
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {selection.announcementIndex === null
          ? null
          : `${labels.slide} ${selection.announcementIndex + 1}`}
      </p>
    </div>
  );
}
