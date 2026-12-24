import {
  pricingPlanLabels,
  resolveActivePricingDisplayMode
} from "@taskedin/shared-types-validation";
import { Sparkles } from "lucide-react";

import { pricingPlanView, selectedPricingPlans } from "./pricing-plan-view";
import { presentPlanOffer } from "./plan-offer-content";
import { HomePricingCardsIsland } from "../interaction/home-interaction-islands.client";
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

function PlanCampaign({ widget, language }: Pick<WidgetBlockProps, "widget" | "language">) {
  const date = formatOfferEnd(configText(widget.config, "offerEndsAt"), language);
  const label =
    contentText(widget, "offerLabel") ||
    (language === "ar" ? "عرض لفترة محدودة" : "Limited-time offer");
  const ends =
    contentText(widget, "offerEndsLabel") || (language === "ar" ? "ينتهي العرض" : "Offer ends");
  return (
    <div className="home-pricing__offer" role="status">
      <span>
        <Sparkles aria-hidden size={18} />
        {label}
      </span>
      {date ? <strong>{`${ends} ${date}`}</strong> : null}
    </div>
  );
}

export function PricingWidget(props: Readonly<WidgetBlockProps>) {
  const { bootstrap, collections, language, widget } = props;
  const selectedPlans = selectedPricingPlans(
    collections.pricing.plans,
    widget.config.selectedPlanIds
  );
  const defaultPeriod =
    configText(widget.config, "defaultBillingPeriod") === "yearly" ? "yearly" : "monthly";
  const billing = contentObject(widget, "billing");
  const displayMode = resolveActivePricingDisplayMode(widget.config);
  const popular =
    contentText(widget, "popularLabel") || (language === "ar" ? "الأكثر شيوعًا" : "Most popular");
  const plans = selectedPlans
    .map((source) => ({ source, plan: pricingPlanView(source, props) }))
    .filter(
      ({ plan }) =>
        plan.name ||
        plan.description ||
        plan.monthly.amount !== null ||
        plan.yearly.amount !== null ||
        plan.features.length > 0
    )
    .map(({ source, plan }) =>
      presentPlanOffer(plan, source, {
        surface: "home",
        language,
        popular,
        ...pricingPlanLabels("home", language, widget.content),
        config: widget.config
      })
    );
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
        <HomePricingCardsIsland
          campaign={
            hasPrices && displayMode === "seasonalOffer" ? (
              <PlanCampaign widget={widget} language={language} />
            ) : null
          }
          key={props.editorPreview ? defaultPeriod : undefined}
          defaultBillingPeriod={defaultPeriod}
          displayMode={displayMode}
          labels={{
            beforePrice:
              contentText(widget, "beforePriceLabel") ||
              (language === "ar" ? "السعر السابق" : "Previous price"),
            currentPrice:
              contentText(widget, "currentPriceLabel") ||
              (language === "ar" ? "السعر الحالي" : "Current price"),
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
