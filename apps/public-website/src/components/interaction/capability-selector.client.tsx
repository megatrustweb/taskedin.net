"use client";

import {
  Children,
  cloneElement,
  isValidElement,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactElement,
  type ReactNode
} from "react";

import type { MotionSectionPreset } from "../../lib/motion-policy";
import { pointerBorderGlowOpacity, pointerGlowPosition } from "./pointer-border-glow";
import { useMotionEnvironment } from "./use-motion-environment.client";

export {
  pointerBorderGlowOpacity as capabilityBorderGlowOpacity,
  pointerGlowPosition as capabilityAuraPosition
} from "./pointer-border-glow";

export function capabilityIndexForKey(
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

export function capabilityStackTarget({
  itemDistance,
  nextCardTop,
  stackTop
}: Readonly<{
  itemDistance: number;
  nextCardTop: number;
  stackTop: number;
}>) {
  const safeDistance = Math.max(1, itemDistance);
  const progress = Math.max(0, Math.min(1, (stackTop + safeDistance - nextCardTop) / safeDistance));
  const rounded = (value: number) => Math.round(value * 10_000) / 10_000;
  return {
    brightness: rounded(1 - progress * 0.08),
    lift: progress === 0 ? 0 : rounded(-progress * 6),
    scale: rounded(1 - progress * 0.035)
  };
}

export function capabilityStackShouldSchedule({
  inViewport,
  motionEnabled,
  stackLayout
}: Readonly<{
  inViewport: boolean;
  motionEnabled: boolean;
  stackLayout: boolean;
}>) {
  return inViewport && motionEnabled && stackLayout;
}

type CapabilityStackIntersection = Readonly<{
  isIntersecting: boolean;
  target: object;
}>;

export function createCapabilityStackFrameScheduler({
  cancelFrame,
  initiallyInViewport,
  onFrame,
  requestFrame
}: Readonly<{
  cancelFrame: (frameId: number) => void;
  initiallyInViewport: boolean;
  onFrame: () => boolean;
  requestFrame: (callback: () => void) => number;
}>) {
  let disposed = false;
  let frameId = 0;
  let inViewport = initiallyInViewport;

  const cancelPendingFrame = () => {
    if (frameId) cancelFrame(frameId);
    frameId = 0;
  };
  const scheduleIfActive = () => {
    if (disposed || !inViewport || frameId) return;
    frameId = requestFrame(runFrame);
  };
  function runFrame() {
    frameId = 0;
    if (disposed || !inViewport) return;
    if (onFrame()) scheduleIfActive();
  }
  const updateIntersections = (entries: readonly CapabilityStackIntersection[], target: object) => {
    if (disposed) return;
    const latest = [...entries].reverse().find((entry) => entry.target === target);
    if (!latest) return;
    inViewport = latest.isIntersecting;
    if (inViewport) scheduleIfActive();
    else cancelPendingFrame();
  };
  const dispose = () => {
    disposed = true;
    inViewport = false;
    cancelPendingFrame();
  };

  return { dispose, scheduleIfActive, updateIntersections };
}

export function CapabilitySelector({
  children,
  direction,
  initialIndex = 0,
  intensity,
  sectionMotion,
  widgetId
}: Readonly<{
  children: ReactNode;
  direction: "ltr" | "rtl";
  initialIndex?: number;
  intensity: number;
  sectionMotion: MotionSectionPreset;
  widgetId: string;
}>) {
  const items = Children.toArray(children);
  const safeInitialIndex = Math.max(0, Math.min(items.length - 1, Math.trunc(initialIndex)));
  const [activeIndex, setActiveIndex] = useState(safeInitialIndex);
  const containerRef = useRef<HTMLDivElement>(null);
  const { policy } = useMotionEnvironment({ intensity, sectionMotion });
  const stackLayout = policy.windowClass !== "large" && policy.windowClass !== "extraLarge";

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const cards = Array.from(container.querySelectorAll<HTMLElement>("[data-capability-index]"));
    const current = cards.map(() => ({ brightness: 1, lift: 0, scale: 1 }));

    const reset = () => {
      cards.forEach((card) => {
        card.style.setProperty("--capability-stack-brightness", "1");
        card.style.setProperty("--capability-stack-lift", "0px");
        card.style.setProperty("--capability-stack-scale", "1");
      });
    };

    if (!stackLayout || !policy.motionEnabled) {
      reset();
      return;
    }

    const render = () => {
      let needsAnotherFrame = false;
      const itemDistance = Math.max(112, Math.min(180, window.innerHeight * 0.2));

      cards.forEach((card, index) => {
        const nextCard = cards[index + 1];
        const computedTop = Number.parseFloat(getComputedStyle(card).top);
        const target = nextCard
          ? capabilityStackTarget({
              itemDistance,
              nextCardTop: nextCard.getBoundingClientRect().top,
              stackTop: Number.isFinite(computedTop) ? computedTop : 96 + index * 10
            })
          : { brightness: 1, lift: 0, scale: 1 };
        const previous = current[index] ?? { brightness: 1, lift: 0, scale: 1 };
        const next = {
          brightness: previous.brightness + (target.brightness - previous.brightness) * 0.2,
          lift: previous.lift + (target.lift - previous.lift) * 0.2,
          scale: previous.scale + (target.scale - previous.scale) * 0.2
        };
        current[index] = next;
        card.style.setProperty("--capability-stack-brightness", next.brightness.toFixed(4));
        card.style.setProperty("--capability-stack-lift", `${next.lift.toFixed(3)}px`);
        card.style.setProperty("--capability-stack-scale", next.scale.toFixed(4));
        if (
          Math.abs(target.brightness - next.brightness) > 0.001 ||
          Math.abs(target.lift - next.lift) > 0.05 ||
          Math.abs(target.scale - next.scale) > 0.001
        ) {
          needsAnotherFrame = true;
        }
      });
      return needsAnotherFrame;
    };
    const frameScheduler = createCapabilityStackFrameScheduler({
      cancelFrame: (frameId) => window.cancelAnimationFrame(frameId),
      initiallyInViewport: typeof IntersectionObserver === "undefined",
      onFrame: render,
      requestFrame: (callback) => window.requestAnimationFrame(callback)
    });
    const scheduleIfActive = frameScheduler.scheduleIfActive;
    const observer =
      typeof IntersectionObserver === "undefined"
        ? null
        : new IntersectionObserver(
            (entries) => frameScheduler.updateIntersections(entries, container),
            {
              rootMargin: "200px 0px",
              threshold: 0
            }
          );

    scheduleIfActive();
    observer?.observe(container);
    window.addEventListener("resize", scheduleIfActive);
    window.addEventListener("scroll", scheduleIfActive, { passive: true });
    return () => {
      frameScheduler.dispose();
      observer?.disconnect();
      window.removeEventListener("resize", scheduleIfActive);
      window.removeEventListener("scroll", scheduleIfActive);
      reset();
    };
  }, [items.length, policy.motionEnabled, stackLayout]);

  const select = (index: number) => setActiveIndex(index);
  const onKeyDown = (event: KeyboardEvent<HTMLElement>, current: number) => {
    const next = capabilityIndexForKey(current, event.key, items.length, direction);
    if (next === current && !["Home", "End"].includes(event.key)) return;
    event.preventDefault();
    select(next);
    const candidates =
      containerRef.current?.querySelectorAll<HTMLElement>("[data-capability-index]");
    candidates?.item(next).focus();
  };
  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    if (policy.pointer !== "fine" || !policy.motionEnabled) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const { x, y } = pointerGlowPosition(event.clientX, event.clientY, bounds);
    const borderGlowOpacity = pointerBorderGlowOpacity(event.clientX, event.clientY, bounds);
    event.currentTarget.style.setProperty("--capability-aura-x", `${x}px`);
    event.currentTarget.style.setProperty("--capability-aura-y", `${y}px`);
    event.currentTarget.style.setProperty("--capability-aura-opacity", "0.5");
    event.currentTarget.style.setProperty("--capability-border-glow-x", `${x}px`);
    event.currentTarget.style.setProperty("--capability-border-glow-y", `${y}px`);
    event.currentTarget.style.setProperty(
      "--capability-border-glow-opacity",
      borderGlowOpacity.toFixed(3)
    );
  };
  const onPointerLeave = (event: PointerEvent<HTMLElement>) => {
    event.currentTarget.style.setProperty("--capability-aura-opacity", "0");
    event.currentTarget.style.setProperty("--capability-border-glow-opacity", "0");
  };

  return (
    <div
      className="home-feature-list home-capability-selector"
      data-capability-active-index={activeIndex}
      data-capability-layout={stackLayout ? "scroll-stack" : "columns"}
      data-capability-selector={widgetId}
      ref={containerRef}
      role="list"
      style={
        {
          "--capability-condensed-space": `${Math.max(0, items.length - 1) * 130}px`,
          "--capability-transition-duration": `${policy.capabilityTransitionMs}ms`
        } as CSSProperties
      }
    >
      {items.map((child, index) => {
        if (!isValidElement(child)) return child;
        const element = child as ReactElement<Record<string, unknown> & { style?: CSSProperties }>;
        return cloneElement(element, {
          "data-capability-index": index,
          "data-capability-state": index === activeIndex ? "expanded" : "condensed",
          onClick: () => select(index),
          onFocus: () => select(index),
          onKeyDown: (event: KeyboardEvent<HTMLElement>) => onKeyDown(event, index),
          onMouseEnter: policy.pointer === "fine" ? () => select(index) : undefined,
          onPointerLeave,
          onPointerMove,
          style: {
            ...element.props.style,
            "--capability-stack-index": index
          } as CSSProperties,
          tabIndex: index === activeIndex ? 0 : -1
        });
      })}
    </div>
  );
}
