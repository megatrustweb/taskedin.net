"use client";

import { useEffect, useRef, useState } from "react";

import type { PlanOffer } from "../widgets/plan-offer-content";
import { PlanActions, QuoteSummary } from "./pricing-offer";
import { bindPlanModuleHints } from "./plan-module-hints";
import { followPlanPointer } from "./plan-pointer";
import { HomePricingPrice } from "./home-pricing-price";

export type PricingBillingPeriod = "monthly" | "yearly";

export function PricingBillingCards({
  defaultPeriod,
  direction,
  language,
  labels,
  showBillingToggle = true,
  plans
}: Readonly<{
  defaultPeriod: PricingBillingPeriod;
  showBillingToggle?: boolean;
  direction: "ltr" | "rtl";
  language: "ar" | "en";
  labels: {
    billingSelector: string;
    monthly: string;
    yearly: string;
    currentPrice: string;
    annualEquivalent?: string;
    yearlyPeriod?: string;
    beforePrice: string;
    save: string;
    billedAnnually: string;
  };
  plans: PlanOffer[];
}>) {
  const root = useRef<HTMLDivElement>(null);
  const [period, setPeriod] = useState<PricingBillingPeriod>(defaultPeriod);

  useEffect(() => {
    // Mark readiness without rendering the whole catalogue a second time.
    if (!root.current) return;
    root.current.dataset.pricingEnhanced = "true";
    return bindPlanModuleHints(root.current);
  }, [plans]);
  const hasPrices = plans.some((plan) => !plan.quote);

  return (
    <div className="pricing-plans-ui" ref={root} data-pricing-enhanced="false" dir={direction}>
      {hasPrices && showBillingToggle ? (
        <div
          aria-label={labels.billingSelector}
          className="pricing-billing-toggle"
          data-period={period}
          role="group"
        >
          {(["monthly", "yearly"] as const).map((option) => (
            <button
              aria-pressed={period === option}
              className={period === option ? "active" : ""}
              key={option}
              onClick={() => setPeriod(option)}
              type="button"
            >
              {option === "monthly" ? labels.monthly : labels.yearly}
            </button>
          ))}
        </div>
      ) : null}

      <div className="pricing-plan-grid" data-billing-period={hasPrices ? period : undefined}>
        {plans.map((plan, index) => {
          const yearly = period === "yearly";
          const priceProps = {
            currency: plan.currency,
            startingFrom: plan.startingFrom,
            labels,
            language,
            missingPriceLabel: plan.missingPriceLabel
          };
          return (
            <article
              className={`pricing-plan-card${plan.highlighted ? " pricing-plan-card--popular" : ""}`}
              data-plan-index={index}
              onPointerMove={followPlanPointer}
              data-pricing-type={
                plan.quote ? "REQUEST_QUOTE" : plan.startingFrom ? "STARTING_FROM" : "FIXED"
              }
              key={plan.key}
            >
              {plan.introduction}
              {plan.quote ? (
                <QuoteSummary quote={plan.quote} />
              ) : (
                <div className="pricing-plan-card__price">
                  <HomePricingPrice {...priceProps} active price={plan[period]} yearly={yearly} />
                  {showBillingToggle ? (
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
              <div className="pricing-plan-card__action">
                <PlanActions plan={plan} language={language} period={period} />
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
