"use client";

import type { ComponentProps } from "react";

import type { OnboardingLibrary } from "./onboarding-library.client";
import { createRouteClientIsland } from "./route-client-island";

const island = createRouteClientIsland<ComponentProps<typeof OnboardingLibrary>>(() =>
  import("./onboarding-library.client").then((module) => module.OnboardingLibrary)
);

export const OnboardingLibraryIsland = island.Component;
export const preloadOnboardingLibraryIsland = island.preload;
