"use client";

import { Children, type ComponentProps } from "react";
import type { CapabilitySelector as Selector } from "./capability-selector.client";
import type { CardCarousel as Carousel } from "./card-carousel.client";
import { createRouteClientIsland } from "./route-client-island";

// Large carousels can stream outside their section. Only a pending boundary
// needs this native scrolling rail before React moves the interactive markup.
function StaticCarousel({
  children,
  className,
  direction,
  footerAction,
  labels
}: ComponentProps<typeof Carousel>) {
  return (
    <noscript>
      <div className="home-carousel" dir={direction} role="region" aria-label={labels.carousel}>
        <div className={className} role="list" tabIndex={0}>
          {Children.map(children, (card) => (
            <div className="home-carousel__slide" role="listitem">
              {card}
            </div>
          ))}
        </div>
        {footerAction ? (
          <div className="home-carousel__footer">
            <div className="home-carousel__footer-action">{footerAction}</div>
          </div>
        ) : null}
      </div>
    </noscript>
  );
}

const carousel = createRouteClientIsland<ComponentProps<typeof Carousel>>(
  () => import("./card-carousel.client").then((module) => module.CardCarousel),
  {
    initialMarker: ".home-section .home-carousel",
    hydration: "on-approach",
    serverFallback: StaticCarousel
  }
);
// The compact wheel already imports capability helpers. Let the selector resolve
// on demand to avoid downloading a second copy of that module in parallel.
const selector = createRouteClientIsland<ComponentProps<typeof Selector>>(
  () => import("./capability-selector.client").then((module) => module.CapabilitySelector),
  { initialMarker: ".home-section .home-capability-selector", hydration: "on-approach" }
);

export const CardCarousel = carousel.Component;
export const CapabilitySelector = selector.Component;
export const preloadCardCarousel = carousel.preload;
export const preloadCapabilitySelector = selector.preload;
