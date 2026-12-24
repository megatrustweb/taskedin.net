"use client";

import type { ComponentProps } from "react";
import type { AntigravityBackground as Antigravity } from "./antigravity-background.client";
import type { StellarBackground as Stellar } from "./stellar-background.client";
import type { StoreFallingRaysLoader as Rays } from "./store-falling-rays-loader.client";
import { createRouteClientIsland } from "./route-client-island";
import { gravityEntryInset, initialLoopMargin } from "./use-loop-visibility.client";

// A sliver of the second section can be visible at first paint. Its static
// background stays in the HTML until the canvas would actually start.
const stellar = createRouteClientIsland<ComponentProps<typeof Stellar>>(
  () => import("./stellar-background.client").then((module) => module.StellarBackground),
  {
    initialMarker: "[data-stellar-background]",
    hydration: "on-approach",
    approachScope: "public",
    approachMargin: () => initialLoopMargin(gravityEntryInset)
  }
);
const antigravity = createRouteClientIsland<ComponentProps<typeof Antigravity>>(
  () => import("./antigravity-background.client").then((module) => module.AntigravityBackground),
  { initialMarker: ".taskedin-antigravity-background", hydration: "on-approach" }
);
const rays = createRouteClientIsland<ComponentProps<typeof Rays>>(
  () =>
    import("./store-falling-rays-loader.client").then((module) => module.StoreFallingRaysLoader),
  { initialMarker: ".home-store-falling-rays", hydration: "on-approach" }
);

export const StellarBackground = stellar.Component;
export const AntigravityBackground = antigravity.Component;
export const StoreFallingRaysLoader = rays.Component;
export const preloadStellarBackground = stellar.preload;
export const preloadAntigravityBackground = antigravity.preload;
export const preloadStoreFallingRays = rays.preload;
