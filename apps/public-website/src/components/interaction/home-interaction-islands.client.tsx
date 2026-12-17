"use client";

import type { ComponentProps } from "react";

import type { FeatureOptionWheel } from "./feature-option-wheel.client";
import type { HeroDecorations } from "./hero-decorations.client";
import { createRouteClientIsland } from "./route-client-island";
import type { SolutionTabs } from "./solution-tabs.client";

// Keep the visible Hero independent. Wheel and tabs retain their server markup
// until the section approaches or a visitor interacts on direct Home visits.
const wheel = createRouteClientIsland<ComponentProps<typeof FeatureOptionWheel>>(
  () => import("./feature-option-wheel.client").then((module) => module.FeatureOptionWheel),
  { initialMarker: ".home-section .features-wheel-layout", hydration: "on-approach" }
);
const decorations = createRouteClientIsland<ComponentProps<typeof HeroDecorations>>(
  () => import("./hero-decorations.client").then((module) => module.HeroDecorations),
  { initialMarker: ".home-section .home-hero__decorations", hydration: "independent" }
);
const tabs = createRouteClientIsland<ComponentProps<typeof SolutionTabs>>(
  () => import("./solution-tabs.client").then((module) => module.SolutionTabs),
  { initialMarker: ".home-section .home-tabs", hydration: "on-approach" }
);

// React can stream large completed boundaries into hidden containers. Their
// relocation requires JS, so keep the static lists outside those boundaries.
export function FeatureOptionWheelIsland(props: ComponentProps<typeof FeatureOptionWheel>) {
  return (
    <>
      <wheel.Component {...props} />
      <noscript>
        {typeof window === "undefined" && (
          <div className="features-wheel-noscript" dir={props.direction}>
            {props.heading}
            {props.items.map((item) => (
              <div key={item.id}>{item.panel}</div>
            ))}
          </div>
        )}
      </noscript>
    </>
  );
}
export const HeroDecorationsIsland = decorations.Component;
export function SolutionTabsIsland(props: ComponentProps<typeof SolutionTabs>) {
  return (
    <>
      <tabs.Component {...props} />
      <noscript>
        {typeof window === "undefined" && (
          <div className="home-solutions-static" dir={props.direction}>
            {props.items.map((item) => (
              <article className="home-solution-panel" data-solution-tone={item.tone} key={item.id}>
                <div className="home-solution-panel__copy">{item.content}</div>
                {item.slides[0]?.media}
              </article>
            ))}
          </div>
        )}
      </noscript>
    </>
  );
}

export const preloadFeatureOptionWheel = wheel.preload;
export const preloadHeroDecorations = decorations.preload;
export const preloadSolutionTabs = tabs.preload;
