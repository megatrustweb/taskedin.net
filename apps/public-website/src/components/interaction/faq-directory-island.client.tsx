"use client";

import type { ComponentProps } from "react";
import type { FaqDirectory } from "./faq-directory.client";
import { createRouteClientIsland } from "./route-client-island";

// The listing and the Home accordion share a route but have distinct controls.
const directory = createRouteClientIsland<ComponentProps<typeof FaqDirectory>>(() =>
  import("./faq-directory.client").then((module) => module.FaqDirectory)
);

export const FaqDirectoryIsland = directory.Component;
export const preloadFaqDirectoryIsland = directory.preload;
