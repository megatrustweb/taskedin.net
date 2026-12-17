"use client";

import { useEffect, useRef, type CSSProperties } from "react";

import { featureWheelFocusEvent } from "../shell/header-motion.client";
import { capabilityStackTarget } from "./capability-selector.client";
import type { FeatureWheelItem } from "./feature-wheel-types";

type FeatureWheelStackState = {
  brightness: number;
  lift: number;
  scale: number;
};

const FEATURE_WHEEL_COMPACT_STACK_RESPONSE = 0.2;

export function featureWheelCompactStackTarget(
  input: Readonly<{
    itemDistance: number;
    nextCardTop: number;
    stackTop: number;
  }>
): FeatureWheelStackState {
  return capabilityStackTarget(input);
}

export function featureWheelCompactStackRestState(): FeatureWheelStackState {
  return { brightness: 1, lift: 0, scale: 1 };
}

export function featureWheelCompactStackNextState(
  current: FeatureWheelStackState,
  target: FeatureWheelStackState
): FeatureWheelStackState {
  const rounded = (value: number) => Math.round(value * 10_000) / 10_000;
  return {
    brightness: rounded(
      current.brightness +
        (target.brightness - current.brightness) * FEATURE_WHEEL_COMPACT_STACK_RESPONSE
    ),
    lift: rounded(
      current.lift + (target.lift - current.lift) * FEATURE_WHEEL_COMPACT_STACK_RESPONSE
    ),
    scale: rounded(
      current.scale + (target.scale - current.scale) * FEATURE_WHEEL_COMPACT_STACK_RESPONSE
    )
  };
}

export function featureWheelCompactStackHeaderLocked({
  compact,
  stackBottom,
  stackTop,
  stickyTop,
  viewportHeight
}: Readonly<{
  compact: boolean;
  stackBottom: number;
  stackTop: number;
  stickyTop: number;
  viewportHeight: number;
}>) {
  if (!compact) return false;
  const safeStickyTop = Number.isFinite(stickyTop) ? Math.max(0, stickyTop) : 0;
  const safeViewportHeight = Number.isFinite(viewportHeight) ? Math.max(1, viewportHeight) : 1;
  const releaseLine = Math.max(safeStickyTop + 160, safeViewportHeight * 0.72);
  return stackTop <= safeStickyTop && stackBottom > releaseLine;
}

function featureWheelCompactStackNeedsFrame(
  current: FeatureWheelStackState,
  target: FeatureWheelStackState
) {
  return (
    Math.abs(target.brightness - current.brightness) > 0.001 ||
    Math.abs(target.lift - current.lift) > 0.05 ||
    Math.abs(target.scale - current.scale) > 0.001
  );
}

export function featureWheelCompactStackShouldSchedule({
  inViewport,
  motionEnabled
}: Readonly<{ inViewport: boolean; motionEnabled: boolean }>) {
  return inViewport && motionEnabled;
}

export function featureWheelCompactCardHeight(
  card: Pick<HTMLElement, "offsetHeight"> | undefined,
  state: Readonly<{ compact: boolean; inViewport: boolean; motionEnabled: boolean }>,
  borderBoxHeight?: number
) {
  // Reading a descendant of a skipped content-visibility section forces layout.
  if (!card || !state.compact || !featureWheelCompactStackShouldSchedule(state)) return null;
  return Math.round(borderBoxHeight ?? card.offsetHeight);
}

export function FeatureWheelCompactStack({
  items,
  motionEnabled,
  sourceId
}: Readonly<{
  items: readonly FeatureWheelItem[];
  motionEnabled: boolean;
  sourceId: string;
}>) {
  const listRef = useRef<HTMLOListElement>(null);

  // Before approach the equal-height grid can skip distant card interiors.
  // Restore all intrinsic sizes together before the first sticky measurement.
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    list.dataset.stackReady = "true";
    return () => {
      delete list.dataset.stackReady;
    };
  }, []);

  useEffect(() => {
    const list = listRef.current;
    if (!list || !motionEnabled) return;
    const cards = Array.from(
      list.querySelectorAll<HTMLElement>("[data-feature-wheel-stack-index]")
    );
    const compactWindow = window.matchMedia("(width < 840px)");
    let animationFrame = 0;
    let inViewport = typeof IntersectionObserver === "undefined";
    let stackTops: number[] = [];
    let cardHeight = 0;
    let headerLocked = false;
    const current = cards.map(featureWheelCompactStackRestState);

    const setHeaderLocked = (active: boolean) => {
      if (headerLocked === active) return;
      headerLocked = active;
      document.dispatchEvent(
        new CustomEvent(featureWheelFocusEvent, {
          detail: { active, sourceId }
        })
      );
    };

    const writeState = (card: HTMLElement, state: FeatureWheelStackState) => {
      card.style.setProperty("--features-wheel-stack-lift", `${state.lift.toFixed(3)}px`);
      card.style.setProperty("--features-wheel-stack-scale", state.scale.toFixed(4));
    };
    const reset = () => {
      cards.forEach((card, index) => {
        const state = featureWheelCompactStackRestState();
        current[index] = state;
        writeState(card, state);
      });
    };
    const render = () => {
      animationFrame = 0;
      if (!compactWindow.matches || !motionEnabled) {
        setHeaderLocked(false);
        return;
      }
      const listBounds = list.getBoundingClientRect();
      if (stackTops.length !== cards.length) {
        stackTops = cards.map((card) => Number.parseFloat(getComputedStyle(card).top) || 0);
      }
      setHeaderLocked(
        featureWheelCompactStackHeaderLocked({
          compact: compactWindow.matches,
          stackBottom: listBounds.bottom,
          stackTop: listBounds.top,
          stickyTop: stackTops[0] ?? 0,
          viewportHeight: window.innerHeight
        })
      );
      const itemDistance = Math.max(104, Math.min(164, window.innerHeight * 0.18));
      // Measure the sticky anchors without feeding the previous lift into the next frame.
      const cardTops = cards.map(
        (card, index) => card.getBoundingClientRect().top - (current[index]?.lift ?? 0)
      );
      let needsAnotherFrame = false;
      cards.forEach((card, index) => {
        const nextCard = cards[index + 1];
        const target = nextCard
          ? featureWheelCompactStackTarget({
              itemDistance,
              nextCardTop: cardTops[index + 1] ?? 0,
              stackTop: stackTops[index] ?? 0
            })
          : featureWheelCompactStackRestState();
        const previous = current[index] ?? featureWheelCompactStackRestState();
        if (previous.lift === target.lift && previous.scale === target.scale) return;
        const eased = featureWheelCompactStackNextState(previous, target);
        const next = featureWheelCompactStackNeedsFrame(eased, target) ? eased : target;
        current[index] = next;
        writeState(card, next);
        if (next !== target) needsAnotherFrame = true;
      });
      if (needsAnotherFrame) animationFrame = window.requestAnimationFrame(render);
    };
    const schedule = () => {
      if (!animationFrame) animationFrame = window.requestAnimationFrame(render);
    };
    const scheduleIfActive = () => {
      if (featureWheelCompactStackShouldSchedule({ inViewport, motionEnabled })) schedule();
    };
    const refreshLayout = (borderBoxHeight?: number) => {
      const height = featureWheelCompactCardHeight(
        cards[0],
        { compact: compactWindow.matches, inViewport, motionEnabled },
        borderBoxHeight
      );
      if (height === null) return;
      if (cardHeight !== height) {
        cardHeight = height;
        list.style.setProperty("--features-wheel-card-height", `${height}px`);
      }
      stackTops = [];
      scheduleIfActive();
    };
    const scheduleLayoutRefresh = () => {
      if (!compactWindow.matches) setHeaderLocked(false);
      else refreshLayout();
    };

    let disposed = false;
    const observer =
      typeof IntersectionObserver === "undefined"
        ? null
        : new IntersectionObserver(
            (entries) => {
              if (disposed) return;
              inViewport = entries.at(-1)?.isIntersecting === true;
              if (inViewport) {
                refreshLayout();
                return;
              }
              window.cancelAnimationFrame(animationFrame);
              animationFrame = 0;
              setHeaderLocked(false);
            },
            { rootMargin: "200px 0px", threshold: 0 }
          );

    const sizes =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(([entry]) => {
            if (!disposed) refreshLayout(entry?.borderBoxSize?.[0]?.blockSize);
          });
    if (cards[0]) sizes?.observe(cards[0]);
    if (!observer) refreshLayout();
    observer?.observe(list);
    compactWindow.addEventListener("change", scheduleLayoutRefresh);
    window.addEventListener("resize", scheduleLayoutRefresh);
    window.addEventListener("scroll", scheduleIfActive, { passive: true });
    return () => {
      disposed = true;
      window.cancelAnimationFrame(animationFrame);
      observer?.disconnect();
      sizes?.disconnect();
      list.style.removeProperty("--features-wheel-card-height");
      compactWindow.removeEventListener("change", scheduleLayoutRefresh);
      window.removeEventListener("resize", scheduleLayoutRefresh);
      window.removeEventListener("scroll", scheduleIfActive);
      setHeaderLocked(false);
      reset();
    };
  }, [items.length, motionEnabled, sourceId]);

  return (
    <ol
      className="features-wheel-compact-stack"
      data-feature-wheel-compact-stack="true"
      ref={listRef}
    >
      {items.map((item, index) => (
        <li
          className="features-wheel-compact-stack__item"
          data-feature-wheel-stack-index={index}
          data-feature-wheel-stack-item={item.kind ?? "feature"}
          key={item.id}
          style={
            {
              "--features-wheel-stack-index": index,
              "--features-wheel-stack-lift": "0px",
              "--features-wheel-stack-scale": 1
            } as CSSProperties
          }
        >
          {item.panel}
        </li>
      ))}
    </ol>
  );
}
