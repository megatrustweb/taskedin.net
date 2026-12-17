"use client";

import type { CSSProperties } from "react";

import { localizeNumericText, localizedNumberFormatter } from "../../lib/localized-number";

type PricingLanguage = "ar" | "en";

function currencyFormatter(language: PricingLanguage, currency: string | null) {
  try {
    return localizedNumberFormatter(language, {
      ...(currency
        ? { currency, currencyDisplay: "narrowSymbol" as const, style: "currency" as const }
        : {}),
      maximumFractionDigits: 0,
      minimumFractionDigits: 0
    });
  } catch {
    return localizedNumberFormatter(language, {
      maximumFractionDigits: 0,
      minimumFractionDigits: 0
    });
  }
}

export function formatPricingAmount(
  amount: number,
  currency: string | null,
  language: PricingLanguage
) {
  const formatter = currencyFormatter(language, currency);
  if (language === "ar" && currency) {
    const parts = formatter.formatToParts(amount);
    const currencyPart = parts.find((part) => part.type === "currency");
    const numberPart = parts
      .filter((part) =>
        [
          "compact",
          "decimal",
          "fraction",
          "group",
          "infinity",
          "integer",
          "minusSign",
          "nan",
          "plusSign"
        ].includes(part.type)
      )
      .map((part) => part.value)
      .join("");
    if (currencyPart && numberPart) {
      return `${currencyPart.value}\u00a0${localizeNumericText(numberPart, language)}`;
    }
  }
  return localizeNumericText(formatter.format(amount), language);
}

function PricingAmount({
  amount,
  currency,
  language,
  sizing = false
}: Readonly<{
  amount: number;
  currency: string | null;
  language: PricingLanguage;
  sizing?: boolean;
}>) {
  const formattedAmount = formatPricingAmount(amount, currency, language);
  const digits = language === "ar" ? [..."٠١٢٣٤٥٦٧٨٩"] : [..."0123456789"];
  const digitTrack = digits.join("\n");

  return (
    <span
      className={
        sizing
          ? "home-pricing__price-measure cms-localized-number"
          : "pricing-price-counter cms-localized-number"
      }
      data-pricing-amount={sizing ? undefined : Math.round(amount)}
      dir="ltr"
      lang={language}
    >
      {sizing ? null : (
        <span className="pricing-price-counter__value sr-only">{formattedAmount}</span>
      )}
      <span aria-hidden="true" className="pricing-price-counter__visual">
        {[...formattedAmount].map((character, index) => {
          const digit = digits.indexOf(character);
          return digit < 0 ? (
            <span className="pricing-price-counter__literal" key={`literal-${index}`}>
              {character}
            </span>
          ) : (
            <span
              className="pricing-price-counter__digit"
              data-pricing-digit-track={digitTrack}
              key={`digit-${index}`}
              style={{ "--pricing-digit": digit } as CSSProperties}
            />
          );
        })}
      </span>
    </span>
  );
}

interface PricingAmountProps {
  amount: number;
  currency: string | null;
  language: PricingLanguage;
}

export function PricingPriceCounter(props: Readonly<PricingAmountProps>) {
  return <PricingAmount {...props} />;
}

export function StaticPricingAmount(props: Readonly<PricingAmountProps>) {
  return <PricingAmount {...props} sizing />;
}
