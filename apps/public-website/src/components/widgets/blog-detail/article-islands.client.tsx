"use client";

import type { ComponentProps } from "react";
import { createRouteClientIsland } from "../../interaction/route-client-island";
import type { ArticleMotion as Motion } from "./article-motion.client";
import type { CopyArticleLink as Copy } from "./copy-article-link.client";

const motion = createRouteClientIsland<ComponentProps<typeof Motion>>(
  () => import("./article-motion.client").then((module) => module.ArticleMotion),
  { initialMarker: ".article-hero__grid, .article-flow" }
);
const copy = createRouteClientIsland<ComponentProps<typeof Copy>>(() =>
  import("./copy-article-link.client").then((module) => module.CopyArticleLink)
);

export const ArticleMotion = motion.Component;
export const CopyArticleLink = copy.Component;
export const preloadArticleMotion = motion.preload;
export const preloadCopyArticleLink = copy.preload;
