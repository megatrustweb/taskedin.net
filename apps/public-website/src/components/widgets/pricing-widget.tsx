import { resolveActivePricingDisplayMode } from "@taskedin/shared-types-validation";

import { asArray, stringFrom } from "../../lib/i18n";
import { pricingPlanView } from "./pricing-plan-view";
import { PricingCards } from "../interaction/pricing-cards.client";
import {
  configText,
  contentObject,
  contentText,
  hasHeading,
  hasSafeWidgetAction,
  HomeWidgetFrame,
  WidgetActions,
  WidgetHeading
} from "./home-widget-helpers";
import type { WidgetBlockProps } from "./widget-types";

function formatOfferEnd(value: string, language: WidgetBlockProps["language"]) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(language === "ar" ? "ar-EG" : "en-US", {
    dateStyle: "medium",
    timeZone: "UTC"
  }).format(date);
}

export function PricingWidget(props: Readonly<WidgetBlockProps>) {
  const { bootstrap, collections, language, widget } = props;
  const selectedPlanIds = asArray(widget.config.selectedPlanIds)
    .map((value) => stringFrom(value).trim())
    .filter(Boolean);
  const orderedPlans = [...collections.pricing.plans].sort(
    (left, right) => left.ordering - right.ordering
  );
  const selectedPlans = selectedPlanIds.length
    ? selectedPlanIds.flatMap((id) => {
        const plan = orderedPlans.find((candidate) => candidate.id === id || candidate.key === id);
        return plan ? [plan] : [];
      })
    : orderedPlans;
  const billing = contentObject(widget, "billing");
  const displayMode = resolveActivePricingDisplayMode(widget.config);
  const plans = selectedPlans
    .map((plan) => pricingPlanView(plan, props))
    .filter(
      (plan) =>
        plan.name ||
        plan.description ||
        plan.monthly.amount !== null ||
        plan.yearly.amount !== null ||
        plan.features.length > 0
    )
    .slice(0, 3);
  const hasPrices = plans.some((plan) => !plan.quote);
  const hasAction = hasSafeWidgetAction({ bootstrap, language, widget });
  if (!hasHeading(widget) && plans.length === 0 && !hasAction) return null;

  return (
    <HomeWidgetFrame
      className="home-pricing"
      headingId={`${widget.id}-heading`}
      widget={widget}
      width="full"
    >
      <WidgetHeading widget={widget} />
      {plans.length > 0 ? (
        <PricingCards
          campaign={
            hasPrices && displayMode === "seasonalOffer"
              ? {
                  label:
                    contentText(widget, "offerLabel") ||
                    (language === "ar" ? "عرض لفترة محدودة" : "Limited-time offer"),
                  endsAtLabel: (() => {
                    const date = formatOfferEnd(configText(widget.config, "offerEndsAt"), language);
                    if (!date) return "";
                    const label =
                      contentText(widget, "offerEndsLabel") ||
                      (language === "ar" ? "ينتهي العرض" : "Offer ends");
                    return `${label} ${date}`;
                  })()
                }
              : null
          }
          defaultBillingPeriod={
            configText(widget.config, "defaultBillingPeriod") === "yearly" ? "yearly" : "monthly"
          }
          displayMode={displayMode}
          labels={{
            beforePrice:
              contentText(widget, "beforePriceLabel") ||
              (language === "ar" ? "السعر السابق" : "Previous price"),
            currentPrice:
              contentText(widget, "currentPriceLabel") ||
              (language === "ar" ? "السعر الحالي" : "Current price"),
            features:
              contentText(widget, "featuresLabel") ||
              (language === "ar" ? "المميزات المشمولة" : "Included features"),
            popular:
              contentText(widget, "popularLabel") ||
              (language === "ar" ? "الأكثر شيوعًا" : "Most popular"),
            save: contentText(widget, "saveLabel") || (language === "ar" ? "وفر" : "Save"),
            billedAnnually:
              contentText(widget, "annualBillingLabel") ||
              (language === "ar" ? "تُدفع سنويًا بقيمة" : "Billed annually at")
          }}
          language={language}
          monthlyLabel={
            widget.config.showBillingToggle === false
              ? ""
              : contentText(widget, "monthlyLabel") || configText(billing, "monthlyLabel")
          }
          plans={plans}
          yearlyLabel={
            widget.config.showBillingToggle === false
              ? ""
              : contentText(widget, "yearlyLabel") || configText(billing, "yearlyLabel")
          }
        />
      ) : null}
      <WidgetActions bootstrap={bootstrap} language={language} widget={widget} />
      {hasPrices && contentText(widget, "pricingNote") ? (
        <p className="home-pricing__note">{contentText(widget, "pricingNote")}</p>
      ) : null}
    </HomeWidgetFrame>
  );
}
