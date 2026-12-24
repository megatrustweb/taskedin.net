"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

import type { MotionPlaybackState, MotionSectionPreset } from "../../lib/motion-policy";
import { FALLING_RAY_COUNTS } from "./store-falling-rays";
import type { StoreFallingRaysController } from "./store-falling-rays-engine.client";
import { useMotionEnvironment } from "./use-motion-environment.client";
import { createDeferredMotionActivation } from "./deferred-motion-activation";

type StoreFallingRaysProps = Readonly<{
  intensity: number;
  sectionMotion: MotionSectionPreset;
}>;

const ACTIVE_ROOT_MARGIN_PX = 100;
const PRELOAD_ROOT_MARGIN_PX = 400;

export function isStoreFallingRaysNearViewport(
  bounds: Readonly<Pick<DOMRect, "bottom" | "top">>,
  viewportHeight: number
) {
  return (
    bounds.bottom >= -ACTIVE_ROOT_MARGIN_PX && bounds.top <= viewportHeight + ACTIVE_ROOT_MARGIN_PX
  );
}

export function shouldReadStoreFallingRaysBounds(observerAvailable: boolean) {
  return !observerAvailable;
}

function playbackState(
  ready: boolean,
  continuous: MotionPlaybackState,
  autoplay: "disabled" | "paused" | "playing" | "stopped"
): MotionPlaybackState {
  if (!ready) return "disabled";
  if (continuous === "running" || autoplay === "playing") return "running";
  if (continuous === "paused" || autoplay === "paused") return "paused";
  return "disabled";
}

function useStoreFallingRaysVisibility(
  targetRef: RefObject<HTMLCanvasElement | null>,
  requestPreloadRef: RefObject<(urgent?: boolean) => void>
) {
  const [inViewport, setInViewport] = useState(false);

  useEffect(() => {
    const target = targetRef.current;
    if (!target) return;
    const observerAvailable = typeof IntersectionObserver !== "undefined";

    const refreshFromBounds = () => {
      setInViewport(
        isStoreFallingRaysNearViewport(target.getBoundingClientRect(), window.innerHeight)
      );
    };
    const preloadObserver = !observerAvailable
      ? null
      : new IntersectionObserver(
          ([entry]) => {
            if (entry?.isIntersecting) requestPreloadRef.current(true);
          },
          { rootMargin: `${PRELOAD_ROOT_MARGIN_PX}px 0px`, threshold: 0 }
        );
    const activeObserver = !observerAvailable
      ? null
      : new IntersectionObserver(
          ([entry]) => {
            setInViewport(Boolean(entry?.isIntersecting));
          },
          {
            rootMargin: `${ACTIVE_ROOT_MARGIN_PX}px 0px`,
            threshold: 0
          }
        );

    preloadObserver?.observe(target);
    activeObserver?.observe(target);
    if (shouldReadStoreFallingRaysBounds(observerAvailable)) {
      refreshFromBounds();
      window.addEventListener("resize", refreshFromBounds);
    }
    return () => {
      preloadObserver?.disconnect();
      activeObserver?.disconnect();
      window.removeEventListener("resize", refreshFromBounds);
    };
  }, [requestPreloadRef, targetRef]);

  return inViewport;
}

export function StoreFallingRaysLoader({ intensity, sectionMotion }: StoreFallingRaysProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const controllerRef = useRef<StoreFallingRaysController | null>(null);
  const desiredIntensityRef = useRef(intensity);
  const desiredStateRef = useRef<MotionPlaybackState>("disabled");
  const requestPreloadRef = useRef<(urgent?: boolean) => void>(() => undefined);
  const inViewport = useStoreFallingRaysVisibility(canvasRef, requestPreloadRef);
  const { policy, ready } = useMotionEnvironment({
    allowCompactAutoplay: true,
    allowCompactContinuous: true,
    autoplay: true,
    inViewport,
    intensity,
    sectionMotion
  });
  const state = playbackState(ready, policy.continuousState, policy.autoplayState);
  desiredIntensityRef.current = intensity;
  desiredStateRef.current = state;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const activation = createDeferredMotionActivation({
      load: () => import("./store-falling-rays-engine.client"),
      mount: ({ createStoreFallingRaysEngine }) => {
        controllerRef.current = createStoreFallingRaysEngine(canvas, {
          intensity: desiredIntensityRef.current,
          playbackState: desiredStateRef.current
        });
        return () => {
          controllerRef.current?.destroy();
          controllerRef.current = null;
        };
      },
      unavailable: () => {
        canvas.dataset.fallingRaysLoadState = "unavailable";
      }
    });

    requestPreloadRef.current = activation.activate;
    return () => {
      requestPreloadRef.current = () => undefined;
      activation.dispose();
    };
  }, []);

  useEffect(() => {
    if (inViewport) requestPreloadRef.current(true);
  }, [inViewport]);

  useEffect(() => {
    controllerRef.current?.setIntensity(intensity);
  }, [intensity]);

  useEffect(() => {
    controllerRef.current?.setPlaybackState(state);
  }, [state]);

  return (
    <canvas
      aria-hidden="true"
      className="home-store-falling-rays"
      data-falling-rays-count={FALLING_RAY_COUNTS.compact}
      data-falling-rays-load-state="deferred"
      data-falling-rays-ready="false"
      data-falling-rays-state={state}
      ref={canvasRef}
    />
  );
}
