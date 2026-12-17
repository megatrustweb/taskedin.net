import { validPricingOrder, validPricingText } from "../../features/pricing/pricing-validation";
import {
  pricingPlanKeySchema,
  pricingCurrencyCodeSchema,
  resolvePricingPlanDetails
} from "@taskedin/shared-types-validation";
import type { AdminMessageKey } from "../../i18n/messages/catalog";
import type { PricingPlan } from "../../lib/types";
import type { LocalizedFieldValue } from "../localized-field";

export type LocalizedListItem = LocalizedFieldValue & { id: string };

export interface PricingPlanForm {
  pricingType: PricingPlan["pricingType"];
  quoteTitle: LocalizedFieldValue;
  quoteDescription: LocalizedFieldValue;
  quoteButton: LocalizedFieldValue;
  quoteRequestTypeId: string;
  showTrialButton: boolean;
  key: string;
  name: LocalizedFieldValue;
  description: LocalizedFieldValue;
  monthlyPrice: string;
  yearlyPrice: string;
  monthlyPriceBeforeDiscount: string;
  yearlyPriceBeforeDiscount: string;
  currency: string;
  isMostPopular: boolean;
  ordering: string;
  ctaLabel: LocalizedFieldValue;
  ctaExternalLinkKey: string;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  moduleIds: string[];
  features: LocalizedListItem[];
  limits: LocalizedListItem[];
}

function localized(ar?: string | null, en?: string | null): LocalizedFieldValue {
  return { ar: ar ?? "", en: en ?? "" };
}

export function pricingListItem(ar = "", en = "", id = crypto.randomUUID()): LocalizedListItem {
  return { ar, en, id };
}

export function blankPricingPlanForm(ordering: number): PricingPlanForm {
  return {
    pricingType: "REQUEST_QUOTE",
    quoteTitle: localized(),
    quoteDescription: localized(),
    quoteButton: localized(),
    quoteRequestTypeId: "",
    showTrialButton: false,
    key: "",
    name: localized(),
    description: localized(),
    monthlyPrice: "",
    yearlyPrice: "",
    monthlyPriceBeforeDiscount: "",
    yearlyPriceBeforeDiscount: "",
    currency: "",
    isMostPopular: false,
    ordering: String(ordering),
    ctaLabel: localized(),
    ctaExternalLinkKey: "",
    status: "DRAFT",
    moduleIds: [],
    features: [],
    limits: []
  };
}

export function pricingPlanFormFromPlan(plan: PricingPlan): PricingPlanForm {
  const details = resolvePricingPlanDetails(plan.featuresJson).data;
  return {
    pricingType: plan.pricingType,
    quoteTitle: localized(plan.quoteTitleAr, plan.quoteTitleEn),
    quoteDescription: localized(plan.quoteDescriptionAr, plan.quoteDescriptionEn),
    quoteButton: localized(plan.quoteButtonAr, plan.quoteButtonEn),
    quoteRequestTypeId: plan.quoteRequestTypeId ?? "",
    showTrialButton: plan.showTrialButton,
    key: plan.key,
    name: localized(plan.nameAr, plan.nameEn),
    description: localized(plan.descriptionAr, plan.descriptionEn),
    monthlyPrice: plan.monthlyPrice ?? "",
    yearlyPrice: plan.yearlyPrice ?? "",
    monthlyPriceBeforeDiscount: plan.monthlyPriceBeforeDiscount ?? "",
    yearlyPriceBeforeDiscount: plan.yearlyPriceBeforeDiscount ?? "",
    currency: plan.currency ?? "",
    isMostPopular: plan.isMostPopular,
    ordering: String(plan.ordering),
    ctaLabel: localized(plan.ctaLabelAr, plan.ctaLabelEn),
    ctaExternalLinkKey: plan.ctaExternalLinkKey ?? "",
    status: plan.status,
    moduleIds: plan.modules?.map(({ pricingModule }) => pricingModule.id) ?? [],
    features: details?.features.map((feature) => pricingListItem(feature.ar, feature.en)) ?? [],
    limits: details?.limits.map((limit) => pricingListItem(limit.ar, limit.en)) ?? []
  };
}

function optional(value: string) {
  return value.trim() || null;
}

function localizedListPayload(items: LocalizedListItem[]) {
  return items
    .map(({ ar, en }) => ({ ar: ar.trim(), en: en.trim() }))
    .filter((item) => item.ar || item.en);
}

function isOptionalNonNegativeNumber(value: string) {
  if (!value.trim()) return true;
  return /^\d{1,12}(?:\.\d{1,6})?$/.test(value.trim());
}

export function pricingPlanValidationKey(form: PricingPlanForm): AdminMessageKey | null {
  if (!form.key.trim() || !form.name.ar.trim() || !form.name.en.trim()) {
    return "pricing.validation.identity";
  }
  if (!pricingPlanKeySchema.safeParse(form.key).success) return "pricing.validation.key";
  if (!validPricingOrder(form.ordering)) return "pricing.validation.order";
  const quote = form.pricingType === "REQUEST_QUOTE";
  if (
    !validPricingText(
      form.name,
      form.description,
      form.ctaLabel,
      ...(quote ? [form.quoteTitle, form.quoteButton, form.quoteDescription] : [])
    )
  )
    return "pricing.validation.malformed";
  if (!resolvePricingPlanDetails(pricingPlanPayload(form).featuresJson).data)
    return "pricing.validation.details";
  if (quote) {
    return form.status === "PUBLISHED" && form.showTrialButton && !form.ctaExternalLinkKey
      ? "pricing.validation.trial"
      : null;
  }
  const currency = form.currency.trim().toUpperCase();
  if (
    (currency && !pricingCurrencyCodeSchema.safeParse(currency).success) ||
    (form.status === "PUBLISHED" &&
      (!form.monthlyPrice.trim() || !form.yearlyPrice.trim() || !currency))
  )
    return "pricing.validation.prices";
  if (
    ![
      form.monthlyPrice,
      form.yearlyPrice,
      form.monthlyPriceBeforeDiscount,
      form.yearlyPriceBeforeDiscount
    ].every(isOptionalNonNegativeNumber)
  ) {
    return "pricing.validation.numeric";
  }
  if (
    (form.monthlyPriceBeforeDiscount &&
      (!form.monthlyPrice ||
        Number(form.monthlyPriceBeforeDiscount) < Number(form.monthlyPrice))) ||
    (form.yearlyPriceBeforeDiscount &&
      (!form.yearlyPrice || Number(form.yearlyPriceBeforeDiscount) < Number(form.yearlyPrice)))
  )
    return "pricing.validation.discount";
  return null;
}

export function pricingPlanPayload(form: PricingPlanForm) {
  return {
    key: form.key.trim(),
    nameAr: form.name.ar.trim(),
    nameEn: form.name.en.trim(),
    descriptionAr: optional(form.description.ar),
    descriptionEn: optional(form.description.en),
    pricingType: form.pricingType,
    ...(form.pricingType === "REQUEST_QUOTE"
      ? {
          quoteTitleAr: optional(form.quoteTitle.ar),
          quoteTitleEn: optional(form.quoteTitle.en),
          quoteDescriptionAr: optional(form.quoteDescription.ar),
          quoteDescriptionEn: optional(form.quoteDescription.en),
          quoteButtonAr: optional(form.quoteButton.ar),
          quoteButtonEn: optional(form.quoteButton.en),
          quoteRequestTypeId: optional(form.quoteRequestTypeId),
          showTrialButton: form.showTrialButton
        }
      : {
          monthlyPrice: optional(form.monthlyPrice),
          yearlyPrice: optional(form.yearlyPrice),
          monthlyPriceBeforeDiscount: optional(form.monthlyPriceBeforeDiscount),
          yearlyPriceBeforeDiscount: optional(form.yearlyPriceBeforeDiscount),
          currency: optional(form.currency.toUpperCase())
        }),
    isMostPopular: form.isMostPopular,
    ordering: Number(form.ordering || 0),
    ...(form.pricingType !== "REQUEST_QUOTE" || form.showTrialButton
      ? {
          ctaLabelAr: optional(form.ctaLabel.ar),
          ctaLabelEn: optional(form.ctaLabel.en),
          ctaExternalLinkKey: optional(form.ctaExternalLinkKey)
        }
      : {}),
    featuresJson: {
      version: 1,
      features: localizedListPayload(form.features),
      limits: localizedListPayload(form.limits)
    },
    status: form.status,
    moduleIds: form.moduleIds
  };
}
