"use client";

import { useEffect, useRef, useState } from "react";

import type { PricingPlanView } from "../widgets/pricing-plan-view";
import { PlanActions, PlanModules, PlanLimits, QuoteSummary } from "./pricing-offer";
import { ChecklistMark } from "../ui/checklist-mark";
import { FormattedManagedText } from "../ui/formatted-managed-text";
import { LocalizedNumber } from "../ui/localized-number";
import { formatPricingAmount, PricingPriceCounter } from "./pricing-price-counter";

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
    popular: string;
    currentPrice: string;
    annualEquivalent?: string;
    yearlyPeriod?: string;
    beforePrice: string;
    save: string;
    billedAnnually: string;
    features: string;
    modules: string;
  };
  plans: PricingPlanView[];
}>) {
  const root = useRef<HTMLDivElement>(null);
  const [period, setPeriod] = useState<PricingBillingPeriod>(defaultPeriod);

  useEffect(() => {
    // Mark readiness without rendering the whole catalogue a second time.
    if (root.current) root.current.dataset.pricingEnhanced = "true";
  }, []);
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
          const price = plan[period];
          return (
            <article
              className={`pricing-plan-card${plan.highlighted ? " pricing-plan-card--popular" : ""}`}
              data-plan-index={index}
              data-pricing-type={
                plan.quote ? "REQUEST_QUOTE" : plan.startingFrom ? "STARTING_FROM" : "FIXED"
              }
              key={plan.key}
            >
              {plan.highlighted ? (
                <p className="pricing-plan-card__popular">{labels.popular}</p>
              ) : null}
              <header className="pricing-plan-card__header">
                <h3>{plan.name}</h3>
                {plan.description ? <FormattedManagedText text={plan.description} /> : null}
              </header>
              {plan.quote ? (
                <QuoteSummary quote={plan.quote} />
              ) : (
                <div className="pricing-plan-card__price" aria-live="polite">
                  {price.amount !== null ? (
                    <>
                      {labels.currentPrice ? (
                        <span className="sr-only">{labels.currentPrice}: </span>
                      ) : null}
                      {period === "yearly" && labels.annualEquivalent ? (
                        <span className="sr-only">{labels.annualEquivalent} </span>
                      ) : null}
                      {plan.startingFrom ? <span>{plan.startingFrom}</span> : null}
                      <strong>
                        <PricingPriceCounter
                          amount={price.amount}
                          currency={plan.currency}
                          language={language}
                        />
                      </strong>
                      <span>{price.period}</span>
                      {price.before !== null ? (
                        <del aria-label={labels.beforePrice || undefined}>
                          <LocalizedNumber
                            language={language}
                            value={formatPricingAmount(price.before, plan.currency, language)}
                          />
                        </del>
                      ) : null}
                    </>
                  ) : (
                    <strong className="pricing-plan-card__pending">{plan.missingPriceLabel}</strong>
                  )}
                  <small className="pricing-plan-card__billing-note">
                    {price.savingsPercent ? (
                      <>
                        {labels.save}{" "}
                        <LocalizedNumber language={language} value={`${price.savingsPercent}%`} />
                        {period === "yearly" && price.billedAmount !== null ? (
                          <>
                            {" · "}
                            {plan.startingFrom
                              ? language === "ar"
                                ? "سنويًا من"
                                : "Annually from"
                              : labels.billedAnnually}{" "}
                            <LocalizedNumber
                              language={language}
                              value={formatPricingAmount(
                                price.billedAmount,
                                plan.currency,
                                language
                              )}
                            />
                          </>
                        ) : null}
                      </>
                    ) : period === "yearly" && price.billedAmount !== null ? (
                      <>
                        {plan.startingFrom
                          ? language === "ar"
                            ? "سنويًا من"
                            : "Annually from"
                          : labels.billedAnnually}{" "}
                        <LocalizedNumber
                          language={language}
                          value={formatPricingAmount(price.billedAmount, plan.currency, language)}
                        />
                      </>
                    ) : (
                      "\u00a0"
                    )}
                    {period === "yearly" && price.billedAmount !== null && labels.yearlyPeriod ? (
                      <span className="sr-only"> {labels.yearlyPeriod}</span>
                    ) : null}
                  </small>
                </div>
              )}
              <div className="pricing-plan-card__action">
                <PlanActions plan={plan} language={language} period={period} />
              </div>
              {plan.features.length || plan.limits.length ? (
                <div className="pricing-plan-card__features">
                  <h4>{labels.features}</h4>
                  <ul>
                    {plan.features.map((feature) => (
                      <li key={feature}>
                        <ChecklistMark size={20} />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                  <PlanLimits limits={plan.limits} />
                </div>
              ) : null}
              <PlanModules modules={plan.modules} title={labels.modules} />
            </article>
          );
        })}
      </div>
    </div>
  );
}
