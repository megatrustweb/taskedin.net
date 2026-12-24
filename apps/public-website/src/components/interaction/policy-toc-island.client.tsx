"use client";

import type { ComponentProps } from "react";

import type { PolicyTableOfContents } from "./policy-toc.client";
import { createRouteClientIsland } from "./route-client-island";

const island = createRouteClientIsland<ComponentProps<typeof PolicyTableOfContents>>(
  () => import("./policy-toc.client").then((module) => module.SectionTableOfContents),
  { initialMarker: ".policy-toc, .article-toc, .feature-detail-guide__toc" }
);

export const PolicyTableOfContentsIsland = island.Component;
export const SectionTableOfContents = island.Component;
export const preloadPolicyTableOfContentsIsland = island.preload;
