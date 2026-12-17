"use client";

import type { ComponentProps } from "react";

import type { FeatureFilter } from "./feature-filter.client";
import { createRouteClientIsland } from "./route-client-island";

const island = createRouteClientIsland<ComponentProps<typeof FeatureFilter>>(() =>
  import("./feature-filter.client").then((module) => module.FeatureFilter)
);

export const FeatureFilterIsland = island.Component;
export const preloadFeatureFilterIsland = island.preload;
