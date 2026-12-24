"use client";

import { useEffect, useRef } from "react";

import type { PlanOffer } from "../widgets/plan-offer-content";
import { PlanActions, QuoteSummary } from "./pricing-offer";
import { HomePricingPrice } from "./home-pricing-price";
import { observeHomeItems } from "./home-item-motion";

export function PricingCards({
  labels,
  language,
  defaultBillingPeriod,
  showBilling,
  plans,
  staticCatalogue = false,
  yearly
}: Readonly<{
  labels: {
    beforePrice: string;
    currentPrice: string;
    save: string;
    billedAnnually: string;
  };
  language: "ar" | "en";
  defaultBillingPeriod: "monthly" | "yearly";
  showBilling: boolean;
  plans: PlanOffer[];
  staticCatalogue?: boolean;
  yearly: boolean;
}>) {
  const grid = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!grid.current) return;
    return observeHomeItems(grid.current, ".home-pricing__card", "pricingReveal");
  }, [plans]);
  const hasPrices = plans.some((plan) => !plan.quote);
  return (
    <div
      className="home-pricing__grid"
      ref={grid}
      data-billing-period={hasPrices ? (yearly ? "yearly" : "monthly") : undefined}
      data-default-billing-period={hasPrices ? defaultBillingPeriod : undefined}
      role="list"
    >
      {plans.map((plan) => {
        const priceProps = {
          currency: plan.currency,
          startingFrom: plan.startingFrom,
          labels,
          language,
          missingPriceLabel: plan.missingPriceLabel
        };
        return (
          <article
            className="home-pricing__card"
            data-highlighted={plan.highlighted || undefined}
            data-pricing-type={
              plan.quote ? "REQUEST_QUOTE" : plan.startingFrom ? "STARTING_FROM" : "FIXED"
            }
            key={plan.key}
            role="listitem"
          >
            {plan.introduction}
            {plan.quote ? (
              <div className="home-pricing__quote-slot">
                <QuoteSummary quote={plan.quote} />
              </div>
            ) : (
              <div className="home-pricing__price-slot">
                <HomePricingPrice
                  {...priceProps}
                  active
                  price={yearly ? plan.yearly : plan.monthly}
                  yearly={yearly}
                />
                {showBilling ? (
                  <HomePricingPrice
                    {...priceProps}
                    active={false}
                    price={yearly ? plan.monthly : plan.yearly}
                    yearly={!yearly}
                  />
                ) : null}
              </div>
            )}
            {plan.inclusions}
            <PlanActions
              plan={plan}
              language={language}
              period={yearly ? "yearly" : "monthly"}
              staticCatalogue={staticCatalogue}
            />
          </article>
        );
      })}
    </div>
  );
}
