"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  Children,
  type ComponentProps,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent
} from "react";
import type { CapabilitySelector } from "./capability-selector.client";
import { carouselIndexForKey, nearestCarouselPhysicalIndex } from "./carousel-navigation";
import { carouselDeckCopies, connectCarouselRail, lastFiniteSlide } from "./carousel-rail";
import { useCapabilityCycle } from "./use-capability-cycle.client";
import { useCarouselPointer } from "./use-carousel-pointer.client";
import { useSliderHold, type SliderPauses } from "./use-slider-playback.client";
import { useLoopVisibility } from "./use-loop-visibility.client";
import { useMotionEnvironment } from "./use-motion-environment.client";

type Props = ComponentProps<typeof CapabilitySelector> &
  SliderPauses & {
    autoplay?: boolean;
    loop?: boolean;
    interval?: number;
  };

export function AboutCapabilityRail({
  children,
  direction,
  intensity,
  sectionMotion,
  widgetId,
  autoplay = true,
  pauseOnHover = false,
  pauseOnHold = true,
  loop = true,
  interval = 5000
}: Props) {
  const cards = Children.toArray(children);
  const count = cards.length;
  const track = useRef<HTMLDivElement>(null);
  const controller = useRef<ReturnType<typeof connectCarouselRail> | null>(null);
  const [active, setActive] = useState(0);
  const [slots, setSlots] = useState(0);
  const [visited, setVisited] = useState(false);
  const [hoverCard, setHoverCard] = useState<number | null>(null);
  const [keyboardFocus, setKeyboardFocus] = useState(false);
  const hold = useSliderHold(pauseOnHold);
  const { inViewport } = useLoopVisibility(track);
  const { policy, ready } = useMotionEnvironment({
    intensity,
    sectionMotion,
    autoplay,
    allowCompactAutoplay: true,
    inViewport,
    focusWithin: keyboardFocus || hold.held,
    hovered: pauseOnHover && hoverCard !== null
  });
  const rtl = direction === "rtl";
  const enhanced = ready && (inViewport || visited);
  const looping = enhanced && loop && count > 1;
  const copies = carouselDeckCopies(count, slots, looping);
  const last = loop ? count - 1 : lastFiniteSlide(count, slots);
  const behavior = policy.motionEnabled ? "smooth" : "instant";
  const id = "about-rail-" + widgetId;
  const pointer = useCarouselPointer({
    draggable: last > 0,
    pointerGlow: false,
    dragPosition: (left) => controller.current?.dragTo(left, behavior) ?? left,
    onDragEnd: () => controller.current?.finishDrag(behavior),
    onPointerStart: () => {
      controller.current?.beginManualScroll();
    }
  });
  const autoplayState = !last || (!loop && active >= last) ? "disabled" : policy.autoplayState;
  const playing = autoplayState === "playing";
  const {
    step,
    interrupt,
    move: transitionTo
  } = useCapabilityCycle(controller, active, playing && enhanced, interval);
  useEffect(() => {
    if (inViewport) setVisited(true);
  }, [inViewport]);

  useLayoutEffect(() => {
    const node = track.current;
    if (!node || !enhanced || !count) return;
    const rail = connectCarouselRail(node, {
      centered: false,
      snapDrag: true,
      count,
      direction,
      initialIndex: active,
      loop: looping,
      isDragging: pointer.isDragging,
      onManualScroll: interrupt,
      onVisibleSlots: setSlots,
      onSettle: (index) => {
        setActive(index);
        interrupt();
      }
    });
    controller.current = rail;
    return () => {
      rail.disconnect();
      controller.current = null;
    };
  }, [enhanced, looping, count, direction, copies.length]);

  // Keep the original set keyboard reachable. A visible seam copy can still
  // receive a pointer click, without doubling the links in the tab sequence.
  useLayoutEffect(() => {
    const node = track.current;
    if (!node) return;
    Array.from(node.children).forEach((slot, physical) => {
      const card = slot.querySelector("details");
      if (!card) return;
      const original = slot.getAttribute("role") === "listitem";
      if (!original)
        card.querySelectorAll<HTMLElement>("summary,a").forEach((el) => {
          el.tabIndex = -1;
        });
      const incoming =
        step &&
        (physical === step.target || (original && physical % count === step.target % count));
      card.open =
        (original && physical % count === active && !step?.closeCurrent) ||
        physical === hoverCard ||
        Boolean(incoming);
    });
  }, [active, count, copies.length, hoverCard, children, step]);

  function move(delta: number) {
    const rail = controller.current;
    setHoverCard(null);
    if (rail && !step?.closeCurrent) transitionTo(rail.index + delta, behavior);
  }

  function handleKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    const rail = controller.current;
    if (!rail) return;
    event.preventDefault();
    interrupt();
    setHoverCard(null);
    const index = carouselIndexForKey(active, event.key, count, direction);
    const physical = looping ? nearestCarouselPhysicalIndex(rail.index, index, count) : index;
    const slot = event.currentTarget.children.item((looping ? count : 0) + index);
    slot?.querySelector("summary")?.focus({ preventScroll: true });
    transitionTo(physical, behavior);
  }

  return (
    <div
      className="about-capabilities"
      dir={direction}
      data-loop={looping}
      data-cycle={step ? (step.closeCurrent ? "closing" : "opening") : undefined}
      data-autoplay-state={autoplayState}
      data-pause-on-hover={pauseOnHover}
      data-pause-on-hold={pauseOnHold}
      onPointerDownCapture={hold.onPointerDownCapture}
      onFocus={(event) =>
        setKeyboardFocus(
          event.target.matches(":focus-visible") &&
            !event.target.closest(".about-capabilities__controls")
        )
      }
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setKeyboardFocus(false);
      }}
    >
      {last > 0 ? (
        <div className="about-capabilities__controls">
          <span dir="ltr" aria-live={playing ? "off" : "polite"} aria-atomic="true">
            {String(active + 1).padStart(2, "0")} / {String(count).padStart(2, "0")}
          </span>
          <button
            type="button"
            aria-label={rtl ? "الميزة السابقة" : "Previous feature"}
            aria-controls={id}
            disabled={!loop && active === 0}
            onClick={() => move(-1)}
          >
            {rtl ? <ChevronRight aria-hidden /> : <ChevronLeft aria-hidden />}
          </button>
          <button
            type="button"
            aria-label={rtl ? "الميزة التالية" : "Next feature"}
            aria-controls={id}
            disabled={!loop && active >= last}
            onClick={() => move(1)}
          >
            {rtl ? <ChevronLeft aria-hidden /> : <ChevronRight aria-hidden />}
          </button>
        </div>
      ) : null}
      <div
        className="about-capabilities__track"
        id={id}
        ref={track}
        role="list"
        data-capability-selector={widgetId}
        data-active-index={active}
        aria-label={rtl ? "مميزات المنصة" : "Platform features"}
        tabIndex={0}
        onKeyDown={handleKey}
        data-dragging={pointer.dragging}
        onClickCapture={(event) => {
          pointer.suppressDraggedClick(event);
          if (event.defaultPrevented || !(event.target instanceof Element)) return;
          const summary = event.target.closest("summary");
          if (!summary) return;
          event.preventDefault();
          const slot = summary.closest("[data-physical-index]");
          const index = slot?.getAttribute("data-physical-index");
          interrupt();
          if (index) transitionTo(Number(index), behavior);
        }}
        onDragStart={(event) => event.preventDefault()}
        onLostPointerCapture={pointer.finishPointerDrag}
        onPointerCancel={pointer.finishPointerDrag}
        onPointerDown={pointer.onPointerDown}
        onPointerMove={pointer.onPointerMove}
        onPointerUp={pointer.finishPointerDrag}
      >
        {copies.flatMap((copy, deck) =>
          cards.map((child, index) => {
            const physical = deck * count + index;
            return (
              <div
                className="about-capabilities__slot"
                data-physical-index={physical}
                key={copy + "-" + index}
                role={copy === 1 ? "listitem" : "presentation"}
                aria-hidden={copy !== 1 || undefined}
                onPointerEnter={(event) => {
                  if (event.pointerType === "mouse" && !pointer.isDragging())
                    setHoverCard(physical);
                }}
                onPointerLeave={(event) => {
                  if (event.pointerType === "mouse") setHoverCard(null);
                }}
              >
                {child}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
