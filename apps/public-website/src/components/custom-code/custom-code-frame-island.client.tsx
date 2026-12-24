"use client";

import { createRouteClientIsland } from "../interaction/route-client-island";
import type { CustomCodeFrameProps } from "./custom-code-frame.client";

const island = createRouteClientIsland<CustomCodeFrameProps>(
  () => import("./custom-code-frame.client").then((module) => module.CustomCodeFrame),
  { initialMarker: "[data-custom-code-section]" }
);

export const CustomCodeFrame = island.Component;
export const preloadCustomCodeFrame = island.preload;
