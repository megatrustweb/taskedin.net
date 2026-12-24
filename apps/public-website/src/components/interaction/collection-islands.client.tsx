"use client";

import { Children, type ComponentProps } from "react";
import type { AboutCapabilityRail } from "./about-capability-rail.client";
import type { CapabilitySelector as Selector } from "./capability-selector.client";
import type { CardCarousel as Carousel } from "./card-carousel.client";
import { createRouteClientIsland } from "./route-client-island";

// Only pending boundaries need a native rail. Inline carousels already expose
// their links without JavaScript, so avoid duplicating images and links.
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
const loadSelector = () =>
  import("./capability-selector.client").then((module) => module.CapabilitySelector);
const selector = createRouteClientIsland<ComponentProps<typeof Selector>>(loadSelector, {
  initialMarker: ".home-section .home-capability-selector",
  hydration: "on-approach"
});
const aboutSelector = createRouteClientIsland<ComponentProps<typeof AboutCapabilityRail>>(
  () => import("./about-capability-rail.client").then((module) => module.AboutCapabilityRail),
  { initialMarker: ".about-cards--aboutCapabilities .about-capabilities" }
);

export const CardCarousel = carousel.Component;
export const CapabilitySelector = selector.Component;
export const AboutCapabilitySelector = aboutSelector.Component;
export const preloadAboutCapabilitySelector = aboutSelector.preload;
export const preloadCardCarousel = carousel.preload;
export const preloadCapabilitySelector = selector.preload;
