"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent,
  type ReactNode
} from "react";

import type { MotionSectionPreset } from "../../lib/motion-policy";
import { featureWheelFocusEvent } from "../shell/header-motion.client";
import { WheelInputClassifier } from "../shell/smooth-scroll-policy";
import {
  createFeatureWheelTickPlayer,
  type FeatureWheelTickPlayer
} from "./feature-wheel-tick-audio.client";
import { pointerBorderGlowOpacity, pointerGlowPosition } from "./pointer-border-glow";
import { useMotionEnvironment } from "./use-motion-environment.client";
import { FeatureWheelCompactStack } from "./feature-wheel-compact-stack.client";
import { featureWheelPose, observeFeatureWheelLabels } from "./feature-wheel-spacing";
import type { FeatureWheelItem } from "./feature-wheel-types";

export const IMMERSIVE_WHEEL_STEP_THRESHOLD = 64;
export const FEATURE_WHEEL_WHEEL_SETTLE_MS = 140;
export const IMMERSIVE_MOUSE_WHEEL_COOLDOWN_MS = 96;
export const IMMERSIVE_EDGE_HOLD_STEPS = 1;
const POINTER_STEP_THRESHOLD = 38;
export const FEATURE_WHEEL_BORDER_GLOW_EDGE_SENSITIVITY = 156;

export type { FeatureWheelItem } from "./feature-wheel-types";

export function shouldCaptureFeatureWheelInput({
  editorPreview,
  expanded
}: Readonly<{ editorPreview: boolean; expanded: boolean }>) {
  return editorPreview && expanded;
}

export function boundedFeatureWheelIndex(current: number, delta: number, length: number) {
  if (length <= 0) return 0;
  return Math.max(0, Math.min(length - 1, current + delta));
}

export function normalizeFeatureWheelDelta({
  deltaMode,
  deltaY,
  viewportHeight
}: Readonly<{ deltaMode: number; deltaY: number; viewportHeight: number }>) {
  if (!Number.isFinite(deltaY) || deltaY === 0) return 0;
  const unit = deltaMode === 1 ? 24 : deltaMode === 2 ? Math.max(1, viewportHeight) : 1;
  return deltaY * unit;
}

export function featureWheelStepFromDelta(delta: number) {
  if (!Number.isFinite(delta) || delta === 0) return 0;
  return delta > 0 ? 1 : -1;
}

export function immersiveMouseWheelStepAllowed(
  lastStepTimestamp: number,
  currentTimestamp: number
) {
  if (!Number.isFinite(lastStepTimestamp) || !Number.isFinite(currentTimestamp)) return true;
  return currentTimestamp - lastStepTimestamp >= IMMERSIVE_MOUSE_WHEEL_COOLDOWN_MS;
}

export function featureWheelIndexForKey(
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

export function reconcileFeatureWheelScrollSelection({
  pendingIndex,
  scrollIndex,
  state
}: Readonly<{
  pendingIndex: number | null;
  scrollIndex: number;
  state: "active" | "after" | "before";
}>) {
  if (pendingIndex === null || state !== "active") {
    return { index: scrollIndex, pendingIndex: null, resyncScroll: false } as const;
  }
  if (pendingIndex === scrollIndex) {
    return { index: pendingIndex, pendingIndex: null, resyncScroll: false } as const;
  }
  return { index: pendingIndex, pendingIndex, resyncScroll: true } as const;
}

export { featureWheelPose };

export function featureWheelScrollProgress({
  edgeHoldSteps = 0,
  headerOffset,
  itemCount,
  stageHeight,
  stageTop,
  viewportHeight
}: Readonly<{
  edgeHoldSteps?: number;
  headerOffset: number;
  itemCount: number;
  stageHeight: number;
  stageTop: number;
  viewportHeight: number;
}>) {
  const availableHeight = Math.max(1, viewportHeight - Math.max(0, headerOffset));
  const scrollRange = Math.max(1, stageHeight - availableHeight);
  const scrollOffset = Math.max(0, Math.min(scrollRange, headerOffset - stageTop));
  const progress = scrollOffset / scrollRange;
  const selectionSteps = Math.max(0, itemCount - 1);
  const safeEdgeHoldSteps =
    selectionSteps > 0 && Number.isFinite(edgeHoldSteps) ? Math.max(0, edgeHoldSteps) : 0;
  const totalSteps = selectionSteps + safeEdgeHoldSteps * 2;
  const stepRange = totalSteps > 0 ? scrollRange / totalSteps : 0;
  const startHoldRange = safeEdgeHoldSteps * stepRange;
  const endHoldRange = safeEdgeHoldSteps * stepRange;
  const selectionRange = selectionSteps * stepRange;
  const selectionProgress =
    selectionRange > 0
      ? Math.max(0, Math.min(1, (scrollOffset - startHoldRange) / selectionRange))
      : 0;
  const index = Math.max(
    0,
    Math.min(selectionSteps, Math.round(selectionProgress * selectionSteps))
  );
  const state =
    stageTop > headerOffset + 1 ? "before" : scrollRange - scrollOffset <= 1 ? "after" : "active";
  return {
    availableHeight,
    endHoldRange,
    index,
    progress,
    scrollOffset,
    scrollRange,
    selectionProgress,
    selectionRange,
    startHoldRange,
    state
  } as const;
}

export function FeatureOptionWheel({
  ariaLabel,
  direction,
  editorPreview = false,
  initialIndex = 0,
  intensity,
  items,
  heading,
  sectionMotion,
  widgetId
}: Readonly<{
  ariaLabel: string;
  direction: "ltr" | "rtl";
  editorPreview?: boolean;
  initialIndex?: number;
  intensity: number;
  items: readonly FeatureWheelItem[];
  heading?: ReactNode;
  sectionMotion: MotionSectionPreset;
  widgetId: string;
}>) {
  const safeInitialIndex = boundedFeatureWheelIndex(0, Math.trunc(initialIndex), items.length);
  const [activeIndex, setActiveIndex] = useState(safeInitialIndex);
  const [transitionDirection, setTransitionDirection] = useState<"down" | "up">("down");
  const activeIndexRef = useRef(safeInitialIndex);
  const layoutRef = useRef<HTMLDivElement>(null);
  const requestedTickIndexRef = useRef<number | null>(null);
  const tickPlayerRef = useRef<FeatureWheelTickPlayer | null>(null);
  const wheelRef = useRef<HTMLDivElement>(null);
  const wheelAccumulator = useRef(0);
  const wheelInputClassifier = useRef(new WheelInputClassifier());
  const lastMouseWheelStepAt = useRef(Number.NEGATIVE_INFINITY);
  const nativeKeyboardHandlerRef = useRef<(event: globalThis.KeyboardEvent) => void>(
    () => undefined
  );
  const nativeWheelHandlerRef = useRef<(event: WheelEvent) => void>(() => undefined);
  const pendingDirectSelectionIndexRef = useRef<number | null>(null);
  const stickyActiveRef = useRef(false);
  const wheelSettleTimer = useRef<number | null>(null);
  const pointerStart = useRef<{ index: number; pointerId: number; y: number } | null>(null);
  const { policy, ready } = useMotionEnvironment({ intensity, sectionMotion });
  const headerOffset = 0;
  const edgeHoldSteps = !editorPreview && items.length > 1 ? IMMERSIVE_EDGE_HOLD_STEPS : 0;
  const scrollSteps = Math.max(0, items.length - 1) + edgeHoldSteps * 2;
  const activeItem = items[activeIndex];
  const instanceId = `${widgetId}-immersive`;

  useLayoutEffect(
    () => observeFeatureWheelLabels(wheelRef.current, activeIndex),
    [activeIndex, items]
  );

  const playWheelTick = useCallback(() => {
    if (editorPreview || !policy.motionEnabled || document.visibilityState !== "visible") {
      return;
    }
    tickPlayerRef.current ??= createFeatureWheelTickPlayer();
    tickPlayerRef.current.arm();
    tickPlayerRef.current.play();
  }, [editorPreview, policy.motionEnabled]);

  useEffect(() => {
    if (activeIndex < items.length) return;
    const next = Math.max(0, items.length - 1);
    activeIndexRef.current = next;
    setActiveIndex(next);
  }, [activeIndex, items.length]);

  useEffect(
    () => () => {
      if (wheelSettleTimer.current !== null) window.clearTimeout(wheelSettleTimer.current);
      wheelInputClassifier.current.reset();
      tickPlayerRef.current?.dispose();
      tickPlayerRef.current = null;
    },
    []
  );

  useEffect(() => {
    if (!ready || editorPreview || !policy.motionEnabled) return;
    tickPlayerRef.current ??= createFeatureWheelTickPlayer();
    tickPlayerRef.current.arm();
  }, [editorPreview, policy.motionEnabled, ready]);

  useEffect(() => {
    if (requestedTickIndexRef.current !== activeIndex) return;
    requestedTickIndexRef.current = null;
    playWheelTick();
  }, [activeIndex, playWheelTick]);

  useEffect(() => {
    const stage = layoutRef.current;
    if (!stage || items.length < 2) return;

    if (editorPreview) {
      stickyActiveRef.current = false;
      stage.dataset.featureWheelStickyState = "preview";
      stage.style.setProperty("--features-wheel-scroll-progress", "0");
      return;
    }

    const stickyWindow = window.matchMedia("(min-width: 840px)");
    let frame = 0;
    let focusLocked = false;
    let initialized = false;
    const setFocusLock = (active: boolean) => {
      stickyActiveRef.current = active;
      if (focusLocked === active) return;
      if (!active && focusLocked && stage.contains(document.activeElement)) {
        (document.activeElement as HTMLElement).blur();
      }
      focusLocked = active;
      document.dispatchEvent(
        new CustomEvent(featureWheelFocusEvent, {
          detail: { active, sourceId: instanceId }
        })
      );
    };
    const update = () => {
      frame = 0;
      if (!stickyWindow.matches) {
        setFocusLock(false);
        stage.dataset.featureWheelStickyState = "disabled";
        stage.style.setProperty("--features-wheel-scroll-progress", "0");
        return;
      }
      const bounds = stage.getBoundingClientRect();
      const progress = featureWheelScrollProgress({
        edgeHoldSteps,
        headerOffset,
        itemCount: items.length,
        stageHeight: bounds.height,
        stageTop: bounds.top,
        viewportHeight: window.innerHeight
      });
      const reconciledSelection = reconcileFeatureWheelScrollSelection({
        pendingIndex: pendingDirectSelectionIndexRef.current,
        scrollIndex: progress.index,
        state: progress.state
      });
      pendingDirectSelectionIndexRef.current = reconciledSelection.pendingIndex;
      if (reconciledSelection.resyncScroll) {
        const stageDocumentTop = window.scrollY + bounds.top;
        const selectionOffset =
          progress.startHoldRange +
          (reconciledSelection.index / Math.max(1, items.length - 1)) * progress.selectionRange;
        window.scrollTo({
          behavior: "instant",
          top: stageDocumentTop - headerOffset + selectionOffset
        });
      }
      setFocusLock(progress.state === "active");
      stage.dataset.featureWheelStickyState = progress.state;
      stage.style.setProperty("--features-wheel-scroll-progress", progress.progress.toFixed(4));
      const current = activeIndexRef.current;
      if (current !== reconciledSelection.index) {
        setTransitionDirection(reconciledSelection.index > current ? "down" : "up");
        activeIndexRef.current = reconciledSelection.index;
        if (initialized && progress.state === "active") {
          requestedTickIndexRef.current = reconciledSelection.index;
        }
        setActiveIndex(reconciledSelection.index);
      }
      initialized = true;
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
      setFocusLock(false);
      window.cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      stickyWindow.removeEventListener("change", schedule);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("scroll", schedule);
      window.visualViewport?.removeEventListener("resize", schedule);
    };
  }, [edgeHoldSteps, editorPreview, headerOffset, instanceId, items.length]);

  const select = (nextIndex: number, focus = false) => {
    const current = activeIndexRef.current;
    const next = boundedFeatureWheelIndex(current, nextIndex - current, items.length);
    if (next === current) return false;
    setTransitionDirection(next > current ? "down" : "up");
    activeIndexRef.current = next;
    requestedTickIndexRef.current = next;
    setActiveIndex(next);
    if (focus) {
      // The tab already exists. Delayed focus could pull a fast exit back into the wheel.
      wheelRef.current
        ?.querySelector<HTMLButtonElement>(`[data-feature-wheel-index="${next}"]`)
        ?.focus({ preventScroll: true });
    }
    pendingDirectSelectionIndexRef.current = null;
    if (!editorPreview && window.matchMedia("(min-width: 840px)").matches) {
      const stage = layoutRef.current;
      if (stage && items.length > 1) {
        // Synchronize the sticky anchor in the same frame. Global smooth scrolling would
        // leave pending selections competing with a subsequent PageDown or fast exit.
        pendingDirectSelectionIndexRef.current = next;
        const bounds = stage.getBoundingClientRect();
        const progress = featureWheelScrollProgress({
          edgeHoldSteps,
          headerOffset,
          itemCount: items.length,
          stageHeight: bounds.height,
          stageTop: bounds.top,
          viewportHeight: window.innerHeight
        });
        const stageDocumentTop = window.scrollY + bounds.top;
        const selectionOffset =
          progress.startHoldRange +
          (next / Math.max(1, items.length - 1)) * progress.selectionRange;
        window.scrollTo({
          behavior: "instant",
          top: stageDocumentTop - headerOffset + selectionOffset
        });
      }
    }
    return true;
  };

  const selectForKey = (key: string, focus = false) => {
    const current = activeIndexRef.current;
    const next = featureWheelIndexForKey(current, key, items.length, direction);
    if (next === current && !["Home", "End"].includes(key)) return false;
    select(next, focus);
    return true;
  };

  const onKeyDown = (event: ReactKeyboardEvent<HTMLElement>) => {
    if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (!editorPreview && !stickyActiveRef.current) return;
    if (!selectForKey(event.key, true)) return;
    event.preventDefault();
  };

  nativeKeyboardHandlerRef.current = (event) => {
    if (
      editorPreview ||
      !stickyActiveRef.current ||
      event.defaultPrevented ||
      event.repeat ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey
    ) {
      return;
    }
    const stage = layoutRef.current;
    const target = event.target;
    const targetIsPage = target === document.body || target === document.documentElement;
    const targetIsInside = target instanceof Node && Boolean(stage?.contains(target));
    if (!targetIsPage && !targetIsInside) return;
    if (!selectForKey(event.key, true)) return;
    event.preventDefault();
  };

  useEffect(() => {
    if (editorPreview) return;
    const handleKeyDown = (event: globalThis.KeyboardEvent) =>
      nativeKeyboardHandlerRef.current(event);
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [editorPreview]);

  const onWheel = (event: WheelEvent) => {
    const wide = window.matchMedia("(min-width: 840px)").matches;
    if (!shouldCaptureFeatureWheelInput({ editorPreview, expanded: wide })) return;
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (Math.abs(event.deltaY) < Math.abs(event.deltaX)) return;
    const normalizedDelta = normalizeFeatureWheelDelta({
      deltaMode: event.deltaMode,
      deltaY: event.deltaY,
      viewportHeight: window.innerHeight
    });
    if (normalizedDelta === 0) return;

    const current = activeIndexRef.current;
    const directionDelta = featureWheelStepFromDelta(normalizedDelta);
    const next = boundedFeatureWheelIndex(current, directionDelta, items.length);

    if (!editorPreview && wide && current === 0 && directionDelta > 0) {
      const stage = layoutRef.current;
      if (stage) {
        const bounds = stage.getBoundingClientRect();
        const progress = featureWheelScrollProgress({
          edgeHoldSteps,
          headerOffset,
          itemCount: items.length,
          stageHeight: bounds.height,
          stageTop: bounds.top,
          viewportHeight: window.innerHeight
        });
        if (progress.state === "before") return;
        if (progress.scrollOffset < progress.startHoldRange - 1) {
          event.preventDefault();
          wheelAccumulator.current = 0;
          lastMouseWheelStepAt.current = event.timeStamp;
          const stageDocumentTop = window.scrollY + bounds.top;
          window.scrollTo({
            behavior: "instant",
            top: stageDocumentTop - headerOffset + progress.startHoldRange
          });
          return;
        }
      }
    }

    if (next === current) {
      wheelAccumulator.current = 0;
      if (editorPreview) {
        event.preventDefault();
        window.dispatchEvent(
          new CustomEvent("taskedin:preview-wheel-release", {
            detail: { deltaY: normalizedDelta }
          })
        );
      }
      return;
    }

    const inputKind = wheelInputClassifier.current.classify({
      ctrlKey: event.ctrlKey,
      deltaMode: event.deltaMode,
      deltaX: event.deltaX,
      deltaY: event.deltaY,
      metaKey: event.metaKey,
      shiftKey: event.shiftKey,
      timeStamp: event.timeStamp,
      wheelDeltaY: (event as WheelEvent & { wheelDeltaY?: number }).wheelDeltaY
    });
    const threshold = IMMERSIVE_WHEEL_STEP_THRESHOLD;
    if (inputKind === "mouse") {
      if (!immersiveMouseWheelStepAllowed(lastMouseWheelStepAt.current, event.timeStamp)) {
        event.preventDefault();
        return;
      }
      wheelAccumulator.current = normalizedDelta;
    } else {
      if (
        wheelAccumulator.current !== 0 &&
        Math.sign(wheelAccumulator.current) !== Math.sign(normalizedDelta)
      ) {
        wheelAccumulator.current = 0;
      }
      wheelAccumulator.current += normalizedDelta;
    }

    if (wheelSettleTimer.current !== null) window.clearTimeout(wheelSettleTimer.current);
    wheelSettleTimer.current = window.setTimeout(() => {
      wheelAccumulator.current = 0;
      wheelInputClassifier.current.reset();
      wheelSettleTimer.current = null;
    }, FEATURE_WHEEL_WHEEL_SETTLE_MS);

    event.preventDefault();
    if (inputKind !== "mouse" && Math.abs(wheelAccumulator.current) < threshold) return;
    const delta = featureWheelStepFromDelta(wheelAccumulator.current);
    wheelAccumulator.current = 0;
    if (inputKind === "mouse") {
      lastMouseWheelStepAt.current = event.timeStamp;
    }
    select(boundedFeatureWheelIndex(current, delta, items.length));
  };

  nativeWheelHandlerRef.current = onWheel;

  useEffect(() => {
    if (!editorPreview) return;
    const target = layoutRef.current;
    if (!target) return;
    const handleWheel = (event: WheelEvent) => nativeWheelHandlerRef.current(event);
    target.addEventListener("wheel", handleWheel, { passive: false });
    return () => target.removeEventListener("wheel", handleWheel);
  }, [editorPreview, items.length]);

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (policy.pointer !== "fine" || event.button !== 0) return;
    pointerStart.current = {
      index: activeIndexRef.current,
      pointerId: event.pointerId,
      y: event.clientY
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const pointer = pointerStart.current;
    if (!pointer || pointer.pointerId !== event.pointerId) return;
    const steps = Math.trunc((pointer.y - event.clientY) / POINTER_STEP_THRESHOLD);
    if (steps === 0) return;
    select(boundedFeatureWheelIndex(pointer.index, steps, items.length));
  };

  const releasePointer = (event: PointerEvent<HTMLDivElement>) => {
    if (pointerStart.current?.pointerId !== event.pointerId) return;
    pointerStart.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const onPanelPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (policy.pointer !== "fine" || !policy.motionEnabled) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const { x, y } = pointerGlowPosition(event.clientX, event.clientY, bounds);
    const opacity = pointerBorderGlowOpacity(
      event.clientX,
      event.clientY,
      bounds,
      FEATURE_WHEEL_BORDER_GLOW_EDGE_SENSITIVITY
    );
    event.currentTarget.style.setProperty("--features-wheel-border-glow-x", `${x}px`);
    event.currentTarget.style.setProperty("--features-wheel-border-glow-y", `${y}px`);
    event.currentTarget.style.setProperty(
      "--features-wheel-border-glow-opacity",
      opacity.toFixed(3)
    );
  };

  const onPanelPointerLeave = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.style.setProperty("--features-wheel-border-glow-opacity", "0");
  };

  if (!activeItem) return null;

  return (
    <div
      aria-label={ariaLabel}
      className="features-wheel-layout features-wheel-layout--immersive"
      data-feature-wheel-ready={ready}
      data-feature-wheel-edge-hold={edgeHoldSteps > 0 ? "first-and-last" : "none"}
      data-feature-wheel-editor-preview={editorPreview ? "true" : "false"}
      data-feature-wheel-scroll-scope="section"
      data-feature-wheel-sound={!editorPreview && policy.motionEnabled ? "soft-tick" : "off"}
      data-feature-wheel-variant="immersive"
      data-feature-wheel-version="v2"
      data-feature-wheel-wheel-input="single-step"
      dir={direction}
      onKeyDown={onKeyDown}
      ref={layoutRef}
      style={
        {
          "--features-wheel-header-offset": `${headerOffset}px`,
          "--features-wheel-motion-duration": policy.motionEnabled ? "620ms" : "0ms",
          "--features-wheel-selector-duration": policy.motionEnabled ? "620ms" : "0ms",
          "--features-wheel-v2-copy-delay": policy.motionEnabled ? "70ms" : "0ms",
          "--features-wheel-v2-media-delay": policy.motionEnabled ? "28ms" : "0ms",
          "--features-wheel-scroll-steps": scrollSteps
        } as CSSProperties
      }
    >
      <div className="features-wheel-layout__viewport">
        <div className="features-wheel-layout__surface">
          {heading ? <div className="features-wheel-layout__heading">{heading}</div> : null}
          <FeatureWheelCompactStack
            items={items}
            motionEnabled={policy.motionEnabled}
            sourceId={`${instanceId}-compact-stack`}
          />
          <div className="features-wheel-layout__body">
            <div className="features-option-wheel__frame">
              <div
                aria-label={ariaLabel}
                aria-orientation="vertical"
                className="features-option-wheel"
                onPointerCancel={releasePointer}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={releasePointer}
                ref={wheelRef}
                role="tablist"
              >
                <span aria-hidden="true" className="features-option-wheel__axis" />
                {items.map((item, index) => {
                  const pose = featureWheelPose(index, activeIndex);
                  const selected = index === activeIndex;
                  return (
                    <button
                      aria-controls={`${instanceId}-panel`}
                      aria-selected={selected}
                      className="features-option-wheel__option"
                      data-feature-wheel-index={index}
                      data-feature-wheel-item={item.kind ?? "feature"}
                      data-feature-wheel-outer={Math.abs(index - activeIndex) > 1 || undefined}
                      data-feature-wheel-visible={pose.visible}
                      id={`${instanceId}-tab-${index}`}
                      key={item.id}
                      onClick={() => select(index)}
                      onFocus={() => select(index)}
                      role="tab"
                      style={
                        {
                          "--wheel-blur": `${pose.blurPx}px`,
                          "--wheel-opacity": pose.opacity,
                          "--wheel-orbit": `${direction === "rtl" ? -pose.orbitDeg : pose.orbitDeg}deg`,
                          "--wheel-rotate": `${direction === "rtl" ? -pose.rotateDeg : pose.rotateDeg}deg`,
                          "--wheel-scale": pose.scale,
                          "--wheel-x": `${direction === "rtl" ? -pose.xPx : pose.xPx}px`,
                          "--wheel-y": `${pose.yPx}px`
                        } as CSSProperties
                      }
                      tabIndex={selected ? 0 : -1}
                      type="button"
                    >
                      <span aria-hidden="true" className="features-option-wheel__marker" />
                      <span dir={direction}>{item.label}</span>
                    </button>
                  );
                })}
              </div>
              <p aria-live="polite" className="shell-visually-hidden">
                {activeItem.label}
              </p>
            </div>

            <div
              aria-labelledby={`${instanceId}-tab-${activeIndex}`}
              className="features-wheel-panel"
              data-transition-direction={transitionDirection}
              dir={direction}
              id={`${instanceId}-panel`}
              key={`${instanceId}-${activeItem.id}`}
              onPointerLeave={onPanelPointerLeave}
              onPointerMove={onPanelPointerMove}
              role="tabpanel"
              tabIndex={0}
            >
              {activeItem.panel}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
