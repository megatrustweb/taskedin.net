"use client";

import { useEffect, useMemo, useState } from "react";
import { onPageScrollLockChange, pageScrollLocked } from "../shell/overlay-lock";
import {
  createMotionEnvironmentStore,
  serverMotionEnvironment,
  type MotionEnvironmentSnapshot
} from "./motion-environment-store";

import {
  motionWindowClassForWidth,
  resolveMotionPolicy,
  type MotionSectionPreset
} from "../../lib/motion-policy";

type MotionEnvironmentOptions = {
  allowCompactAutoplay?: boolean;
  allowCompactContinuous?: boolean;
  autoplay?: boolean;
  focusWithin?: boolean;
  hovered?: boolean;
  inViewport?: boolean;
  intensity: number;
  sectionMotion: MotionSectionPreset;
  userStopped?: boolean;
};

type MotionProfileElement = {
  dataset: { motionProfile?: string };
};

export function motionProfileFromElements(
  siteShell: MotionProfileElement | null,
  root: MotionProfileElement
) {
  return siteShell?.dataset.motionProfile?.trim() || root.dataset.motionProfile?.trim() || "";
}

function pageVisibleForMotion() {
  return (
    document.visibilityState === "visible" &&
    !pageScrollLocked() &&
    document.documentElement.dataset.thumbnailMotion !== "paused"
  );
}

export function readBrowserMotionEnvironment(): MotionEnvironmentSnapshot {
  const themeSource =
    document.querySelector<HTMLElement>(".site-shell") ?? document.documentElement;
  const profile = motionProfileFromElements(themeSource, document.documentElement);
  return {
    // A modal covers the underlying page. Pause loops without changing the
    // visitor's stop preference or restarting completed entrance animations.
    documentVisible: pageVisibleForMotion(),
    pointer: window.matchMedia("(hover: hover) and (pointer: fine)").matches ? "fine" : "coarse",
    prefersReducedMotion:
      document.documentElement.dataset.thumbnailMotion === "paused" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    profile,
    ready: true,
    width: window.innerWidth
  };
}

// Capture height before the motion controller writes section styles. Keep it
// outside React's policy snapshot so mobile toolbar changes don't render every loop.
let viewportHeight: number | undefined;
export function motionViewportHeight() {
  return viewportHeight ?? window.innerHeight;
}

export const motionEnvironmentStore = createMotionEnvironmentStore({
  read: readBrowserMotionEnvironment,
  listen(update, setVisible) {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    viewportHeight = window.innerHeight;
    const onResize = () => {
      viewportHeight = window.innerHeight;
      update();
    };
    window.addEventListener("resize", onResize);
    const unsubscribeLock = onPageScrollLockChange(() => setVisible(pageVisibleForMotion()));
    document.addEventListener("visibilitychange", update);
    window.addEventListener("taskedin:thumbnail-motion", update);
    reducedMotion.addEventListener("change", update);
    finePointer.addEventListener("change", update);
    return () => {
      unsubscribeLock();
      window.removeEventListener("resize", onResize);
      viewportHeight = undefined;
      document.removeEventListener("visibilitychange", update);
      window.removeEventListener("taskedin:thumbnail-motion", update);
      reducedMotion.removeEventListener("change", update);
      finePointer.removeEventListener("change", update);
    };
  }
});

export function useMotionEnvironment({
  allowCompactAutoplay = false,
  allowCompactContinuous = false,
  autoplay = false,
  focusWithin = false,
  hovered = false,
  inViewport = true,
  intensity,
  sectionMotion,
  userStopped = false
}: MotionEnvironmentOptions) {
  const [environment, setEnvironment] = useState(serverMotionEnvironment);
  useEffect(() => {
    const refresh = () => setEnvironment(motionEnvironmentStore.getSnapshot());
    const unsubscribe = motionEnvironmentStore.subscribe(refresh);
    refresh();
    return unsubscribe;
  }, []);

  const policy = useMemo(
    () =>
      resolveMotionPolicy({
        documentVisible: environment.documentVisible && inViewport,
        allowCompactAutoplay,
        allowCompactContinuous,
        focusWithin,
        hovered,
        intensity,
        pointer: environment.pointer,
        prefersReducedMotion: environment.prefersReducedMotion,
        profile: environment.profile,
        requestedAutoplay: autoplay,
        sectionMotion,
        userStopped,
        windowClass: motionWindowClassForWidth(environment.width)
      }),
    [
      allowCompactAutoplay,
      allowCompactContinuous,
      autoplay,
      environment,
      focusWithin,
      hovered,
      inViewport,
      intensity,
      sectionMotion,
      userStopped
    ]
  );

  return { policy, ready: environment.ready };
}
