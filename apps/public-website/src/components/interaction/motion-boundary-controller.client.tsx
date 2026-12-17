"use client";

import { useEffect } from "react";

import {
  motionWindowClassForWidth,
  resolveMotionPolicy,
  type MotionPolicyInput,
  type MotionSectionPreset
} from "../../lib/motion-policy";
import { motionEnvironmentStore } from "./use-motion-environment.client";
import { applyMotionBoundaryStyle } from "./motion-boundary-style";
import { markMotionControllerReady, prepareStagedHero } from "./motion-boundary-bootstrap";
import {
  initialReplayMotionBoundaryState,
  isStaticAuthoringPreview,
  motionBoundaryActivation,
  previewViewportState,
  replayMotionBoundaryState
} from "./motion-boundary-state";

const previewViewportEvent = "taskedin:preview-viewport";
const skippedBoundaryRecoveryDelayMs = 80;

type BoundaryEnvironment = Pick<
  MotionPolicyInput,
  "documentVisible" | "pointer" | "prefersReducedMotion" | "windowClass"
>;

function readBoundaryEnvironment(): BoundaryEnvironment {
  const { documentVisible, pointer, prefersReducedMotion, width } =
    motionEnvironmentStore.getSnapshot();
  return {
    documentVisible,
    pointer,
    prefersReducedMotion,
    windowClass: motionWindowClassForWidth(width)
  };
}

function boundaryPolicy(element: HTMLElement, environment: BoundaryEnvironment) {
  const shell = element.closest<HTMLElement>(".site-shell");
  const profile = shell?.dataset.motionProfile ?? document.documentElement.dataset.motionProfile;
  const [intensityValue = "0", sectionMotion = "none"] = (element.dataset.motionConfig ?? "").split(
    ":",
    2
  );
  const intensity = Number(intensityValue);
  return resolveMotionPolicy({
    ...environment,
    focusWithin: false,
    hovered: false,
    intensity: Number.isFinite(intensity) ? intensity : 0,
    profile,
    requestedAutoplay: false,
    sectionMotion: sectionMotion as MotionSectionPreset,
    userStopped: false
  });
}

function applyBoundaryPolicy(element: HTMLElement, environment: BoundaryEnvironment) {
  const policy = boundaryPolicy(element, environment);
  const hasHero = element.dataset.motionStaged === "true" || !!element.querySelector(".home-hero");
  applyMotionBoundaryStyle(element.style, policy, hasHero);
  element.dataset.motionEnhanced = policy.motionEnabled ? "true" : "false";
  if (!policy.motionEnabled) element.dataset.motionState = "visible";
  return policy.motionEnabled;
}

function setupMotionBoundaries() {
  const elements = [...document.querySelectorAll<HTMLElement>("[data-motion-boundary]")];
  const environment = readBoundaryEnvironment();
  let lastScrollY = window.scrollY;
  delete document.documentElement.dataset.motionControllerReady;
  const cleanups: Array<() => void> = [];
  const replayElements: HTMLElement[] = [];
  const armedReplayElements = new Set<HTMLElement>();
  const revealElements: HTMLElement[] = [];
  const stagedHeroElements: HTMLElement[] = [];
  const previewElements: HTMLElement[] = [];
  const observerAvailable = typeof IntersectionObserver !== "undefined";
  let viewportHeight = window.innerHeight;
  const syncHeight = () => {
    viewportHeight = window.innerHeight;
  };
  window.addEventListener("resize", syncHeight);
  cleanups.push(() => window.removeEventListener("resize", syncHeight));

  for (const element of elements) {
    const wasEnhanced = element.dataset.motionEnhanced === "true";
    const motionEnabled = applyBoundaryPolicy(element, environment);
    if (isStaticAuthoringPreview(element) || !motionEnabled) {
      element.dataset.motionDirection = "down";
      element.dataset.motionState = "visible";
      continue;
    }

    const immediate = element.dataset.motionEntrance === "immediate";
    const replay = element.dataset.motionReplay === "true";
    const staged = element.dataset.motionStaged === "true";
    if (immediate && staged) {
      if (prepareStagedHero(element, document.documentElement.dataset.motionBootstrap)) {
        stagedHeroElements.push(element);
      }
      continue;
    }
    if (replay && element.closest('[data-admin-preview="true"]')) {
      previewElements.push(element);
      continue;
    }
    if (replay && observerAvailable) {
      if (!wasEnhanced) {
        element.dataset.motionDirection = "down";
        element.dataset.motionState = "prepared";
      }
      if (element.dataset.motionState === "prepared") armedReplayElements.add(element);
      replayElements.push(element);
      continue;
    }
    if (!immediate && observerAvailable) {
      element.dataset.motionDirection = "down";
      element.dataset.motionState = "prepared";
      revealElements.push(element);
      continue;
    }
    element.dataset.motionState = "visible";
  }

  for (const element of previewElements) {
    const syncPreviewViewport = (event: Event) => {
      const viewport = (event as CustomEvent<unknown>).detail;
      if (!previewViewportState(viewport)) return;
      const bounds = element.getBoundingClientRect();
      const top = bounds.top - viewport.scrollY;
      const bottom = top + bounds.height;
      const activation = motionBoundaryActivation({
        bottom,
        top,
        viewportHeight: viewport.viewportHeight
      });
      element.dataset.motionDirection = viewport.direction;
      element.dataset.motionState = replayMotionBoundaryState({
        bottom,
        isIntersecting: activation.intersects,
        scrollDirection: viewport.direction,
        top,
        viewportHeight: viewport.viewportHeight
      });
    };
    window.addEventListener(previewViewportEvent, syncPreviewViewport);
    cleanups.push(() => window.removeEventListener(previewViewportEvent, syncPreviewViewport));
  }

  const activationIntersecting = new Set<HTMLElement>();
  const revealInitialized = new WeakSet<Element>();
  let heroRevealFrame = 0;
  let replayObserver: IntersectionObserver | null = null;
  let replayViewportObserver: IntersectionObserver | null = null;
  let revealObserver: IntersectionObserver | null = null;
  let recoveryFrame = 0;
  let recoveryTimeout = 0;
  let scrollDirection: "down" | "up" = "down";

  if (stagedHeroElements.length > 0) {
    heroRevealFrame = window.requestAnimationFrame(() => {
      for (const element of stagedHeroElements) {
        if (element.dataset.motionState === "hero-prepared") {
          element.dataset.motionState = "hero-revealed";
        }
      }
    });
    cleanups.push(() => window.cancelAnimationFrame(heroRevealFrame));
  }

  const boundaryLayoutBounds = (element: HTMLElement) =>
    (element.closest<HTMLElement>(".section-shell") ?? element).getBoundingClientRect();

  const currentReplayState = (element: HTMLElement) => {
    const state = element.dataset.motionState;
    return state === "prepared" || state === "revealed" || state === "visible" ? state : "visible";
  };

  const syncReplayBoundary = (
    element: HTMLElement,
    bounds: Pick<DOMRect, "bottom" | "top">,
    isIntersecting = motionBoundaryActivation({
      bottom: bounds.bottom,
      top: bounds.top,
      viewportHeight
    }).intersects
  ) => {
    const nextState = replayMotionBoundaryState({
      armed: armedReplayElements.has(element),
      bottom: bounds.bottom,
      currentState: currentReplayState(element),
      isIntersecting,
      scrollDirection,
      top: bounds.top,
      viewportHeight
    });
    if (nextState === "prepared") armedReplayElements.add(element);
    else armedReplayElements.delete(element);
    element.dataset.motionDirection = scrollDirection;
    if (element.dataset.motionState !== nextState) element.dataset.motionState = nextState;
  };

  const reconcileSkippedBoundaries = () => {
    const candidates = scrollDirection === "up" ? replayElements : [...armedReplayElements];

    // Read all section bounds before changing motion attributes, including on a fast jump.
    const measure = (element: HTMLElement) => ({ element, bounds: boundaryLayoutBounds(element) });
    const replay = candidates.map(measure);
    const reveal = revealElements
      .filter((element) => element.dataset.motionState === "prepared")
      .map(measure);
    for (const { element, bounds } of replay) {
      if (bounds.bottom > bounds.top) syncReplayBoundary(element, bounds);
    }

    for (const { element, bounds } of reveal) {
      if (bounds.bottom <= bounds.top) continue;
      revealInitialized.add(element);
      const initial = initialReplayMotionBoundaryState({
        bottom: bounds.bottom,
        top: bounds.top,
        viewportHeight
      });
      element.dataset.motionDirection = initial.direction;
      if (element.dataset.motionState !== initial.state) {
        element.dataset.motionState = initial.state;
      }
      if (initial.state !== "prepared") revealObserver?.unobserve(element);
    }
  };

  const trackDirectionAndRecover = () => {
    const nextScrollY = window.scrollY;
    const previousDirection = scrollDirection;
    if (nextScrollY > lastScrollY) scrollDirection = "down";
    else if (nextScrollY < lastScrollY) scrollDirection = "up";
    lastScrollY = nextScrollY;
    if (scrollDirection !== previousDirection) {
      for (const element of activationIntersecting) {
        element.dataset.motionDirection = scrollDirection;
        if (
          scrollDirection === "up" &&
          !armedReplayElements.has(element) &&
          element.dataset.motionState !== "visible"
        ) {
          element.dataset.motionState = "visible";
        }
      }
    }
    window.clearTimeout(recoveryTimeout);
    recoveryTimeout = window.setTimeout(() => {
      window.cancelAnimationFrame(recoveryFrame);
      recoveryFrame = window.requestAnimationFrame(reconcileSkippedBoundaries);
    }, skippedBoundaryRecoveryDelayMs);
  };

  if (observerAvailable && (replayElements.length > 0 || revealElements.length > 0)) {
    window.addEventListener("scroll", trackDirectionAndRecover, { passive: true });
    cleanups.push(() => {
      window.cancelAnimationFrame(recoveryFrame);
      window.clearTimeout(recoveryTimeout);
      window.removeEventListener("scroll", trackDirectionAndRecover);
    });
  }

  if (replayElements.length > 0) {
    // Both observers track the same shell. The browser has already measured it,
    // including its padding, and a skipped descendant can have an empty rectangle.
    const viewportTargets = new Map<Element, HTMLElement[]>();
    replayObserver = new IntersectionObserver(
      (entries) => {
        for (const { target, boundingClientRect: bounds } of entries) {
          if (bounds.bottom <= bounds.top) continue;
          const { intersects } = motionBoundaryActivation({
            bottom: bounds.bottom,
            top: bounds.top,
            viewportHeight
          });
          for (const element of viewportTargets.get(target) ?? []) {
            if (intersects) activationIntersecting.add(element);
            else activationIntersecting.delete(element);
            syncReplayBoundary(element, bounds, intersects);
          }
        }
      },
      { rootMargin: "-12% 0px -12%", threshold: 0 }
    );
    cleanups.push(() => replayObserver?.disconnect());
    replayViewportObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) continue;
        if (
          entry.boundingClientRect.top >= viewportHeight ||
          entry.boundingClientRect.bottom <= 0
        ) {
          for (const element of viewportTargets.get(entry.target) ?? []) {
            syncReplayBoundary(element, entry.boundingClientRect);
          }
        }
      }
    });
    for (const element of replayElements) {
      const target = element.closest<HTMLElement>(".section-shell") ?? element;
      const targetElements = viewportTargets.get(target) ?? [];
      targetElements.push(element);
      viewportTargets.set(target, targetElements);
      replayObserver.observe(target);
      replayViewportObserver.observe(target);
    }
    cleanups.push(() => replayViewportObserver?.disconnect());
  }

  if (revealElements.length > 0) {
    revealObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const element = entry.target as HTMLElement;
          if (!revealInitialized.has(element)) {
            if (entry.boundingClientRect.bottom <= entry.boundingClientRect.top) continue;
            revealInitialized.add(element);
            const initial = initialReplayMotionBoundaryState({
              bottom: entry.boundingClientRect.bottom,
              top: entry.boundingClientRect.top,
              viewportHeight
            });
            element.dataset.motionDirection = initial.direction;
            element.dataset.motionState = initial.state;
            if (initial.state !== "prepared") revealObserver?.unobserve(element);
            continue;
          }
          if (!entry.isIntersecting) continue;
          element.dataset.motionState = "revealed";
          revealObserver?.unobserve(element);
        }
      },
      { rootMargin: "0px 0px -8%", threshold: 0.08 }
    );
    for (const element of revealElements) revealObserver.observe(element);
    cleanups.push(() => revealObserver?.disconnect());
  }

  markMotionControllerReady(document.documentElement);

  return () => {
    delete document.documentElement.dataset.motionControllerReady;
    for (const cleanup of cleanups) cleanup();
  };
}

export function MotionBoundaryController({ pageKey }: Readonly<{ pageKey: string }>) {
  useEffect(() => {
    // Subscribe before applying boundary styles so the rest of the page can reuse
    // this viewport snapshot without forcing style recalculation during hydration.
    let current: BoundaryEnvironment;
    let updateFrame = 0;
    const unsubscribe = motionEnvironmentStore.subscribe(() => {
      const next = readBoundaryEnvironment();
      if (
        next.windowClass === current.windowClass &&
        next.prefersReducedMotion === current.prefersReducedMotion &&
        next.pointer === current.pointer
      )
        return;
      current = next;
      window.cancelAnimationFrame(updateFrame);
      updateFrame = window.requestAnimationFrame(() => {
        cleanupBoundaries();
        cleanupBoundaries = setupMotionBoundaries();
      });
    });
    current = readBoundaryEnvironment();
    let cleanupBoundaries = setupMotionBoundaries();
    return () => {
      window.cancelAnimationFrame(updateFrame);
      unsubscribe();
      cleanupBoundaries();
    };
  }, [pageKey]);

  return null;
}
