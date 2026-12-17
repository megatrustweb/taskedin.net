"use client";

import { useEffect } from "react";

import { installDeferredPageScrollActivation } from "./deferred-page-scroll-activation";

function pageScrollCanActivate() {
  return (
    document.visibilityState === "visible" &&
    window.matchMedia("(hover: hover) and (pointer: fine)").matches &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export function SmoothScrollController() {
  useEffect(
    () =>
      installDeferredPageScrollActivation({
        activate: async () => {
          const { mountSmoothScrollEngine } = await import("./smooth-scroll-engine.client");
          return mountSmoothScrollEngine();
        },
        canActivate: pageScrollCanActivate,
        target: window
      }),
    []
  );

  return <span aria-hidden="true" data-smooth-scroll-controller="balanced" hidden />;
}
