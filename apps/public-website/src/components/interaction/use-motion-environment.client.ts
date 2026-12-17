"use client";

import { useEffect, useMemo, useState } from "react";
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

export function readBrowserMotionEnvironment(): MotionEnvironmentSnapshot {
  const themeSource =
    document.querySelector<HTMLElement>(".site-shell") ?? document.documentElement;
  const profile = motionProfileFromElements(themeSource, document.documentElement);
  return {
    documentVisible: document.visibilityState === "visible",
    pointer: window.matchMedia("(hover: hover) and (pointer: fine)").matches ? "fine" : "coarse",
    prefersReducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    profile,
    ready: true,
    width: window.innerWidth
  };
}

export const motionEnvironmentStore = createMotionEnvironmentStore({
  read: readBrowserMotionEnvironment,
  listen(update) {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    window.addEventListener("resize", update);
    document.addEventListener("visibilitychange", update);
    reducedMotion.addEventListener("change", update);
    finePointer.addEventListener("change", update);
    return () => {
      window.removeEventListener("resize", update);
      document.removeEventListener("visibilitychange", update);
      reducedMotion.removeEventListener("change", update);
      finePointer.removeEventListener("change", update);
    };
  }
});

export function useMotionEnvironment({
  allowCompactAutoplay = false,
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
