import { blockButtonStyle } from "@taskedin/shared-types-validation/button-styles";
import { sanitizePublicHttpUrl } from "@taskedin/shared-types-validation/public-url-sanitizers";
import {
  MAX_PUBLISHED_PRICING_PLANS,
  type PublicPricingModule,
  type PublicPricingPlan
} from "@taskedin/shared-types-validation";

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

export function selectedPricingPlans(plans: readonly PublicPricingPlan[], selected: unknown) {
  if (!Array.isArray(selected) || !selected.length) {
    return [...plans].sort((a, b) => a.ordering - b.ordering).slice(0, MAX_PUBLISHED_PRICING_PLANS);
  }
  // Explicit references may point at retired plans. Never fill their places with other plans.
  const visible = new Set<PublicPricingPlan>();
  for (const value of selected) {
    if (typeof value !== "string") continue;
    const id = value.trim();
    const plan = plans.find((item) => item.id === id) ?? plans.find((item) => item.key === id);
    if (plan) visible.add(plan);
    if (visible.size === MAX_PUBLISHED_PRICING_PLANS) break;
  }
  return [...visible];
}

export function pricingModuleHref(
  module: Pick<PublicPricingModule, "linkPageId" | "linkUrl">,
  { bootstrap, language }: Pick<Context, "bootstrap" | "language">
) {
  if (module.linkPageId) {
    return pagePathById(
      module.linkPageId,
      bootstrap.routeCatalogue,
      language,
      bootstrap.defaultLanguage
    );
  }
  const href = sanitizePublicHttpUrl(module.linkUrl);
  if (!href) return null;
  const destination = new URL(href);
  return destination.username || destination.password ? null : href;
}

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

function contactPath({ bootstrap, language }: Context) {
  return bootstrap.contactPageId
    ? pagePathById(
        bootstrap.contactPageId,
        bootstrap.routeCatalogue,
        language,
        bootstrap.defaultLanguage
      )
    : null;
}

export function pricingActionDestination(
  plan: PublicPricingPlan,
  props: Context,
  override?: string
) {
  if (!override && plan.pricingType !== "REQUEST_QUOTE" && plan.details.ctaContactPage) {
    const href = contactPath(props);
    return href ? { kind: "internal" as const, href } : null;
  }
  const link = resolveExternalDestination(
    props.bootstrap,
    props.language,
    override || plan.ctaExternalLinkKey || ""
  );
  return link ? { kind: "external" as const, ...link } : null;
}

function quoteContent(plan: PublicPricingPlan, props: Context) {
  const { language, bootstrap, editorPreview } = props;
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
    href: contactPath(props),
    preview: Boolean(editorPreview),
    captcha: editorPreview ? null : (bootstrap.captcha ?? null)
  };
}

function planActions(plan: PublicPricingPlan, props: Context) {
  const { language, bootstrap } = props;
  const quote = plan.pricingType === "REQUEST_QUOTE";
  const label = (language === "ar" ? plan.ctaLabelAr : plan.ctaLabelEn)?.trim();
  const key = plan.ctaExternalLinkKey;
  // For priced plans the authored action belongs to the subscription, not the trial.
  const cta =
    !quote && label ? { label, destination: pricingActionDestination(plan, props) } : null;
  const destination = plan.showTrialButton
    ? resolveExternalDestination(
        bootstrap,
        language,
        (quote ? key : plan.details.trialExternalLinkKey) || "free_trial"
      )
    : null;
  if (!destination || destination.href === cta?.destination?.href) return { cta, trial: null };
  const trialLabel = language === "ar" ? "جرّب مجانًا لمدة 14 يومًا" : "Try free for 14 days";
  const authored = quote ? label : plan.details.trialLabel?.[language].trim();
  return {
    cta,
    trial: {
      label: authored || trialLabel,
      destination: { kind: "external" as const, ...destination }
    }
  };
}

function actionDetails(plan: PublicPricingPlan, props: Context) {
  const { language, widget } = props;
  const quote = quoteContent(plan, props);
  return {
    key: plan.key,
    planButtonStyle: blockButtonStyle(
      widget.config,
      widget.key === "pricing_teaser" && plan.isMostPopular ? "highlighted" : "quote"
    ),
    trialButtonStyle: blockButtonStyle(widget.config, "trial"),
    name: localizedString(language, { ar: plan.nameAr, en: plan.nameEn }),
    quote,
    ...planActions(plan, props)
  };
}

export function pricingPlanActionView(plan: PublicPricingPlan, props: Context) {
  const details = actionDetails(plan, props);
  return {
    ...details,
    trial: null,
    modules: details.quote
      ? plan.modules.flatMap(({ id, nameAr, nameEn }) => {
          const name = localizedString(props.language, { ar: nameAr, en: nameEn });
          return name ? [{ id, name }] : [];
        })
      : []
  };
}

export function pricingPlanView(plan: PublicPricingPlan, props: Context) {
  const { language, mediaById, widget } = props;
  const period =
    contentText(widget, "monthlyPeriodLabel") ||
    configText(contentObject(widget, "billing"), "monthlyPeriodLabel");
  const details = actionDetails(plan, props);
  return {
    ...details,
    description: localizedString(language, { ar: plan.descriptionAr, en: plan.descriptionEn }),
    features: plan.details.features.flatMap((feature) => {
      const label = localizedString(language, feature);
      return label
        ? [
            {
              label,
              iconKey: feature.iconKey ?? "badge-check",
              icon: selectPublicMedia(mediaById, {
                fallbackSize: { height: 20, width: 20 },
                language,
                mediaId: feature.iconMediaId,
                required: false,
                usage: "decorative"
              })
            }
          ]
        : [];
    }),
    limits: plan.details.limits.map((limit) => localizedString(language, limit)).filter(Boolean),
    highlighted: Boolean(plan.isMostPopular),
    startingFrom:
      plan.pricingType === "STARTING_FROM" ? (language === "ar" ? "يبدأ من" : "Starting from") : "",
    currency: details.quote ? null : plan.currency,
    monthly: amounts(plan, false, period),
    yearly: amounts(plan, true, period),
    missingPriceLabel:
      contentText(widget, "missingPriceLabel") || (language === "ar" ? "تواصل معنا" : "Contact us"),
    modules: plan.modules.flatMap((module) => {
      const name = localizedString(language, { ar: module.nameAr, en: module.nameEn });
      if (!name) return [];
      return [
        {
          id: module.id,
          href: pricingModuleHref(module, props),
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
export type QuoteModule = Pick<PricingPlanView["modules"][number], "id" | "name">;
