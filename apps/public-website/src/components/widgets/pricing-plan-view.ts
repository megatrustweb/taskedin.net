import { blockButtonStyle } from "@taskedin/shared-types-validation/button-styles";
import type { PublicPricingPlan } from "@taskedin/shared-types-validation";

import { localizedString, pagePathById } from "../../lib/i18n";
import { selectPublicMedia } from "../../lib/public-media";
import {
  configText,
  contentObject,
  contentText,
  resolveExternalDestination
} from "./home-widget-helpers";
import type { WidgetBlockProps } from "./widget-types";

type Context = Pick<
  WidgetBlockProps,
  "bootstrap" | "editorPreview" | "language" | "mediaById" | "widget"
>;

function numericAmount(value: PublicPricingPlan["monthlyPrice"]) {
  if (value === null || value === "") return null;
  const amount = Number(value);
  return Number.isFinite(amount) && amount >= 0 ? amount : null;
}

function amounts(plan: PublicPricingPlan, yearly: boolean, period: string) {
  // A stale record must not leak historical amounts into client props or hidden price counters.
  const priced = plan.pricingType === "FIXED" || plan.pricingType === "STARTING_FROM";
  const total = priced ? numericAmount(yearly ? plan.yearlyPrice : plan.monthlyPrice) : null;
  const before =
    !priced || total === null
      ? null
      : numericAmount(yearly ? plan.yearlyPriceBeforeDiscount : plan.monthlyPriceBeforeDiscount);
  const months = yearly ? 12 : 1;
  return {
    amount: total === null ? null : total / months,
    before: before === null ? null : before / months,
    billedAmount: total,
    period,
    savingsPercent:
      before !== null && total !== null && before > total
        ? Math.round(((before - total) / before) * 100)
        : null
  };
}

function quoteContent(plan: PublicPricingPlan, { language, bootstrap, editorPreview }: Context) {
  if (plan.pricingType !== "REQUEST_QUOTE") return null;
  const ar = language === "ar";
  return {
    planId: plan.id,
    title: ar
      ? plan.quoteTitleAr?.trim() || "تسعير مخصص"
      : plan.quoteTitleEn?.trim() || "Custom pricing",
    description: ar
      ? plan.quoteDescriptionAr?.trim() || "حسب حجم فريقك واحتياجاته."
      : plan.quoteDescriptionEn?.trim() || "Based on your team size and needs.",
    button: ar
      ? plan.quoteButtonAr?.trim() || "اطلب عرض سعر"
      : plan.quoteButtonEn?.trim() || "Request a quote",
    href: bootstrap.contactPageId
      ? pagePathById(
          bootstrap.contactPageId,
          bootstrap.routeCatalogue,
          language,
          bootstrap.defaultLanguage
        )
      : null,
    preview: Boolean(editorPreview),
    captcha: editorPreview ? null : (bootstrap.captcha ?? null)
  };
}

function planAction(plan: PublicPricingPlan, { language, bootstrap }: Context) {
  const quote = plan.pricingType === "REQUEST_QUOTE";
  if (quote && !plan.showTrialButton) return null;
  const key = plan.ctaExternalLinkKey || (quote ? "free_trial" : "");
  const destination = resolveExternalDestination(bootstrap, language, key);
  if (quote && !destination) return null;
  const label =
    (language === "ar" ? plan.ctaLabelAr : plan.ctaLabelEn)?.trim() ||
    (quote ? (language === "ar" ? "جرّب مجانًا" : "Start free trial") : "");
  return label ? { label, destination } : null;
}

export function pricingPlanView(plan: PublicPricingPlan, props: Context) {
  const { language, mediaById, widget } = props;
  const period =
    contentText(widget, "monthlyPeriodLabel") ||
    configText(contentObject(widget, "billing"), "monthlyPeriodLabel");
  const quote = quoteContent(plan, props);
  return {
    key: plan.key,
    planButtonStyle: blockButtonStyle(widget.config, "quote"),
    trialButtonStyle: blockButtonStyle(widget.config, "trial"),
    name: localizedString(language, { ar: plan.nameAr, en: plan.nameEn }),
    description: localizedString(language, { ar: plan.descriptionAr, en: plan.descriptionEn }),
    features: plan.details.features
      .map((feature) => localizedString(language, feature))
      .filter(Boolean),
    limits: plan.details.limits.map((limit) => localizedString(language, limit)).filter(Boolean),
    highlighted: Boolean(plan.isMostPopular),
    quote,
    startingFrom:
      plan.pricingType === "STARTING_FROM" ? (language === "ar" ? "يبدأ من" : "Starting from") : "",
    currency: quote ? null : plan.currency,
    monthly: amounts(plan, false, period),
    yearly: amounts(plan, true, period),
    missingPriceLabel:
      contentText(widget, "missingPriceLabel") || (language === "ar" ? "تواصل معنا" : "Contact us"),
    cta: planAction(plan, props),
    modules: plan.modules.flatMap((module) => {
      const name = localizedString(language, { ar: module.nameAr, en: module.nameEn });
      if (!name) return [];
      return [
        {
          id: module.id,
          icon: selectPublicMedia(mediaById, {
            fallbackAlt: name,
            fallbackSize: { height: 64, width: 64 },
            language,
            mediaId: module.iconMediaId,
            required: false,
            usage: "meaningful"
          }),
          name,
          tooltip: localizedString(language, { ar: module.tooltipAr, en: module.tooltipEn })
        }
      ];
    })
  };
}

export type PricingPlanView = ReturnType<typeof pricingPlanView>;
export type QuotePlan = NonNullable<PricingPlanView["quote"]>;
