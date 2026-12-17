"use client";

import { Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import type { PricingPlanView } from "../widgets/pricing-plan-view";
import { PlanActions, PlanModules, PlanLimits, QuoteSummary } from "./pricing-offer";
import { ChecklistMark } from "../ui/checklist-mark";
import { FormattedManagedText } from "../ui/formatted-managed-text";
import { HomePricingPrice } from "./home-pricing-price";
import { observeHomeItems } from "./home-item-motion";

export function PricingCards({
  campaign,
  displayMode,
  labels,
  language,
  defaultBillingPeriod,
  monthlyLabel,
  plans,
  yearlyLabel
}: Readonly<{
  campaign: { label: string; endsAtLabel: string } | null;
  displayMode: "annualSavings" | "seasonalOffer";
  labels: {
    beforePrice: string;
    currentPrice: string;
    features: string;
    popular: string;
    save: string;
    billedAnnually: string;
  };
  language: "ar" | "en";
  defaultBillingPeriod: "monthly" | "yearly";
  monthlyLabel: string;
  plans: PricingPlanView[];
  yearlyLabel: string;
}>) {
  const grid = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (grid.current) return observeHomeItems(grid.current, ".home-pricing__card", "pricingReveal");
  }, [plans]);
  const [yearly, setYearly] = useState(defaultBillingPeriod === "yearly");
  const hasPrices = plans.some((plan) => !plan.quote);
  const showBilling = hasPrices && Boolean(monthlyLabel && yearlyLabel);
  return (
    <div
      className="home-pricing__experience"
      data-display-mode={hasPrices ? displayMode : undefined}
    >
      {hasPrices && campaign?.label ? (
        <div className="home-pricing__offer" role="status">
          <span>
            <Sparkles aria-hidden size={18} />
            {campaign.label}
          </span>
          {campaign.endsAtLabel ? <strong>{campaign.endsAtLabel}</strong> : null}
        </div>
      ) : null}
      {showBilling ? (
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
      ) : null}
      <div
        className="home-pricing__grid"
        ref={grid}
        data-billing-period={hasPrices ? (yearly ? "yearly" : "monthly") : undefined}
        data-default-billing-period={hasPrices ? defaultBillingPeriod : undefined}
        role="list"
      >
        {plans.map((plan) => {
          const price = yearly ? plan.yearly : plan.monthly;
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
              {plan.highlighted && labels.popular ? (
                <p className="home-pricing__popular">{labels.popular}</p>
              ) : null}
              <header className="home-pricing__card-header">
                {plan.name ? <h3 className="home-pricing__plan-name">{plan.name}</h3> : null}
                {plan.description ? (
                  <div className="home-pricing__description">
                    <FormattedManagedText text={plan.description} />
                  </div>
                ) : null}
              </header>
              {plan.quote ? (
                <QuoteSummary quote={plan.quote} />
              ) : (
                <div className="home-pricing__price-slot">
                  <HomePricingPrice
                    active
                    currency={plan.currency}
                    startingFrom={plan.startingFrom}
                    labels={labels}
                    language={language}
                    missingPriceLabel={plan.missingPriceLabel}
                    price={price}
                    yearly={yearly}
                  />
                  {showBilling ? (
                    <HomePricingPrice
                      active={false}
                      currency={plan.currency}
                      startingFrom={plan.startingFrom}
                      labels={labels}
                      language={language}
                      missingPriceLabel={plan.missingPriceLabel}
                      price={yearly ? plan.monthly : plan.yearly}
                      yearly={!yearly}
                    />
                  ) : null}
                </div>
              )}
              {plan.features.length || plan.limits.length ? (
                <div className="home-pricing__features">
                  {labels.features ? <h4>{labels.features}</h4> : null}
                  <ul>
                    {plan.features.map((feature, index) => (
                      <li key={`${plan.key}-${index}`}>
                        <ChecklistMark size={20} />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                  <PlanLimits limits={plan.limits} />
                </div>
              ) : null}
              <PlanModules modules={plan.modules} />
              <PlanActions plan={plan} language={language} period={yearly ? "yearly" : "monthly"} />
            </article>
          );
        })}
      </div>
    </div>
  );
}
