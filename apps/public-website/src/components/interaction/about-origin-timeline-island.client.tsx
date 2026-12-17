"use client";

import type { ComponentProps } from "react";

import type { AboutOriginTimeline } from "./about-origin-timeline.client";
import { createRouteClientIsland } from "./route-client-island";

const island = createRouteClientIsland<ComponentProps<typeof AboutOriginTimeline>>(() =>
  import("./about-origin-timeline.client").then((module) => module.AboutOriginTimeline)
);

export const AboutOriginTimelineIsland = island.Component;
export const preloadAboutOriginTimelineIsland = island.preload;
