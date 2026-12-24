"use client";

import type { ComponentProps } from "react";
import type { FeatureDetailTour } from "./feature-detail-tour.client";
import { createRouteClientIsland } from "./route-client-island";

const tour = createRouteClientIsland<ComponentProps<typeof FeatureDetailTour>>(
  () => import("./feature-detail-tour.client").then((module) => module.FeatureDetailTour),
  { initialMarker: ".feature-detail-tour" }
);

export const FeatureDetailTourIsland = tour.Component;
export const preloadFeatureDetailTour = tour.preload;
