"use client";

import type { ComponentProps } from "react";

import type { PolicyTableOfContents } from "./policy-toc.client";
import { createRouteClientIsland } from "./route-client-island";

const island = createRouteClientIsland<ComponentProps<typeof PolicyTableOfContents>>(() =>
  import("./policy-toc.client").then((module) => module.PolicyTableOfContents)
);

export const PolicyTableOfContentsIsland = island.Component;
export const preloadPolicyTableOfContentsIsland = island.preload;
