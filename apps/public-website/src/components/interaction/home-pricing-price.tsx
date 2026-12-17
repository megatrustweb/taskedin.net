import { LocalizedNumber } from "../ui/localized-number";
import {
  formatPricingAmount,
  PricingPriceCounter,
  StaticPricingAmount
} from "./pricing-price-counter";

export interface HomePricingAmount {
  amount: number | null;
  before: number | null;
  billedAmount: number | null;
  period: string;
  savingsPercent: number | null;
}

export function HomePricingPrice({
  active,
  currency,
  labels,
  language,
  missingPriceLabel,
  price,
  startingFrom,
  yearly
}: Readonly<{
  active: boolean;
  currency: string | null;
  labels: { beforePrice: string; currentPrice: string; save: string; billedAnnually: string };
  language: "ar" | "en";
  missingPriceLabel: string;
  price: HomePricingAmount;
  startingFrom?: string;
  yearly: boolean;
}>) {
  const billedAmount = yearly ? price.billedAmount : null;
  const hasBillingNote = Boolean((price.savingsPercent && labels.save) || billedAmount !== null);
  const Amount = active ? PricingPriceCounter : StaticPricingAmount;
  return (
    <div
      className="home-pricing__price"
      aria-live={active ? "polite" : undefined}
      aria-hidden={active ? undefined : true}
      data-active={active ? "true" : "false"}
      data-has-billing-note={hasBillingNote ? "true" : undefined}
    >
      {price.amount !== null ? (
        <>
          {labels.currentPrice ? <span className="sr-only">{labels.currentPrice}: </span> : null}
          {startingFrom ? <span>{startingFrom}</span> : null}
          <strong>
            <Amount amount={price.amount} currency={currency} language={language} />
          </strong>
          {price.period ? <span>{price.period}</span> : null}
          {price.before !== null ? (
            <del aria-label={labels.beforePrice || undefined}>
              <LocalizedNumber
                language={language}
                value={formatPricingAmount(price.before, currency, language)}
              />
            </del>
          ) : null}
        </>
      ) : (
        <strong className="home-pricing__price-pending">{missingPriceLabel}</strong>
      )}
      {hasBillingNote ? (
        <small className="home-pricing__billing-note">
          {price.savingsPercent && labels.save ? (
            <>
              {labels.save}{" "}
              <LocalizedNumber language={language} value={`${price.savingsPercent}%`} />
              {billedAmount !== null ? (
                <>
                  {" · "}
                  {startingFrom
                    ? language === "ar"
                      ? "سنويًا من"
                      : "Annually from"
                    : labels.billedAnnually}{" "}
                  <LocalizedNumber
                    language={language}
                    value={formatPricingAmount(billedAmount, currency, language)}
                  />
                </>
              ) : null}
            </>
          ) : billedAmount !== null ? (
            <>
              {startingFrom
                ? language === "ar"
                  ? "سنويًا من"
                  : "Annually from"
                : labels.billedAnnually}{" "}
              <LocalizedNumber
                language={language}
                value={formatPricingAmount(billedAmount, currency, language)}
              />
            </>
          ) : null}
        </small>
      ) : null}
    </div>
  );
}
