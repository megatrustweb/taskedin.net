"use client";

import {
  memo,
  useDeferredValue,
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type CSSProperties,
  type ReactNode
} from "react";

import type { FeatureOptionWheel } from "./feature-option-wheel.client";
import type { HeroDecorations } from "./hero-decorations.client";
import type { PricingCards } from "./pricing-cards.client";
import { bindPlanDock } from "./plan-dock";
import { bindPlanModuleHints } from "./plan-module-hints";
import { followHomePlanPointer } from "./plan-pointer";
import { createRouteClientIsland } from "./route-client-island";
import type { SolutionTabs } from "./solution-tabs.client";

// Keep the visible Hero independent. Offscreen sections retain their server markup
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
// Only a streamed catalogue needs a fallback. Reuse the server's already
// loaded renderer so both paths keep the same cards, prices and links.
const pricingCards = createRouteClientIsland<ComponentProps<typeof PricingCards>>(
  () => import("./pricing-cards.client").then((module) => module.PricingCards),
  {
    initialMarker: ".home-section .home-pricing__experience",
    hydration: "on-approach",
    serverFallback: ({ Resolved, ...props }) => (
      <noscript>
        <Resolved {...props} staticCatalogue />
      </noscript>
    )
  }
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

const DeferredCards = memo(pricingCards.Component);
type HomeOfferProps = Omit<
  ComponentProps<typeof PricingCards>,
  "yearly" | "showBilling" | "staticCatalogue"
> & {
  campaign: ReactNode;
  displayMode: "annualSavings" | "seasonalOffer";
  monthlyLabel: string;
  yearlyLabel: string;
};

// Keep the period switch interactive while the grid is still loading after a
// fast jump. Only the grid can suspend, so an early choice survives hydration.
export function HomePricingCardsIsland({
  campaign,
  displayMode,
  monthlyLabel,
  yearlyLabel,
  ...props
}: HomeOfferProps) {
  const root = useRef<HTMLDivElement>(null);
  const [yearly, setYearly] = useState(props.defaultBillingPeriod === "yearly");
  const gridYearly = useDeferredValue(yearly);
  const hasPrices = props.plans.some((plan) => !plan.quote);
  const showBilling = hasPrices && Boolean(monthlyLabel && yearlyLabel);
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const unbindHints = bindPlanModuleHints(element);
    const unbindDock = bindPlanDock(element);
    element.addEventListener("pointermove", followHomePlanPointer, { passive: true });
    return () => {
      element.removeEventListener("pointermove", followHomePlanPointer);
      unbindHints();
      unbindDock?.();
    };
  }, [props.plans]);
  return (
    <div
      ref={root}
      className="home-pricing__experience"
      data-display-mode={hasPrices ? displayMode : undefined}
    >
      {campaign}
      {showBilling && (
        <div
          className="home-pricing__billing"
          data-period={yearly ? "yearly" : "monthly"}
          role="group"
          aria-label={`${monthlyLabel} / ${yearlyLabel}`}
        >
          <button aria-pressed={!yearly} onClick={() => setYearly(false)} type="button">
            {monthlyLabel}
          </button>
          <button aria-pressed={yearly} onClick={() => setYearly(true)} type="button">
            {yearlyLabel}
          </button>
        </div>
      )}
      <DeferredCards {...props} showBilling={showBilling} yearly={gridYearly} />
    </div>
  );
}
export function SolutionTabsIsland(props: ComponentProps<typeof SolutionTabs>) {
  return (
    <>
      <tabs.Component {...props} />
      <noscript>
        {typeof window === "undefined" && (
          <div className="home-solutions-static" dir={props.direction}>
            {props.items.map((item) => (
              <article
                className="home-solution-panel"
                data-solution-tone={item.tone}
                key={item.id}
                style={
                  /^#[\da-f]{6}$/i.test(item.tone)
                    ? ({ "--solution-accent": item.tone } as CSSProperties)
                    : undefined
                }
              >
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
export const preloadHomePricingCards = pricingCards.preload;
export const preloadSolutionTabs = tabs.preload;
