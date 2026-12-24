import { validPricingOrder, validPricingText } from "../../features/pricing/pricing-validation";
import {
  pricingPlanKeySchema,
  pricingCurrencyCodeSchema,
  resolvePricingPlanDetails
} from "@taskedin/shared-types-validation";
import type { BlockIconKey } from "@taskedin/shared-types-validation/block-icons";
import type { AdminMessageKey } from "../../i18n/messages/catalog";
import type { PricingPlan } from "../../lib/types";
import type { LocalizedFieldValue } from "../localized-field";

export type LocalizedListItem = LocalizedFieldValue & {
  id: string;
  iconKey?: BlockIconKey;
  iconMediaId?: string;
};

export const trialLinkKey = "free_trial";

interface PlanAction {
  ctaLabel: LocalizedFieldValue;
  ctaExternalLinkKey: string;
}

export interface PricingPlanForm extends PlanAction {
  pricingType: PricingPlan["pricingType"];
  quoteTitle: LocalizedFieldValue;
  quoteDescription: LocalizedFieldValue;
  quoteButton: LocalizedFieldValue;
  quoteRequestTypeId: string;
  showTrialButton: boolean;
  trialLabel: LocalizedFieldValue;
  trialExternalLinkKey: string;
  ctaContactPage: boolean;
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
  otherModeAction: PlanAction;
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
    showTrialButton: true,
    trialLabel: localized(),
    trialExternalLinkKey: trialLinkKey,
    ctaContactPage: false,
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
    ctaExternalLinkKey: trialLinkKey,
    otherModeAction: { ctaLabel: localized(), ctaExternalLinkKey: "" },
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
    trialLabel: localized(details?.trialLabel?.ar, details?.trialLabel?.en),
    trialExternalLinkKey: details?.trialExternalLinkKey ?? trialLinkKey,
    ctaContactPage: details?.ctaContactPage === true,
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
    otherModeAction: {
      ctaLabel: localized(),
      ctaExternalLinkKey: plan.pricingType === "REQUEST_QUOTE" ? "" : trialLinkKey
    },
    status: plan.status,
    moduleIds: plan.modules?.map(({ pricingModule }) => pricingModule.id) ?? [],
    features: details?.features.map((feature) => ({ ...pricingListItem(), ...feature })) ?? [],
    limits: details?.limits.map((limit) => pricingListItem(limit.ar, limit.en)) ?? []
  };
}

// The API stores one editable action. Keep the other draft local while switching
// between a quote's trial link and a priced plan's primary action.
export function changePricingType(
  form: PricingPlanForm,
  pricingType: PricingPlanForm["pricingType"]
): PricingPlanForm {
  if ((form.pricingType === "REQUEST_QUOTE") === (pricingType === "REQUEST_QUOTE")) {
    return { ...form, pricingType };
  }
  return {
    ...form,
    pricingType,
    ...form.otherModeAction,
    otherModeAction: { ctaLabel: form.ctaLabel, ctaExternalLinkKey: form.ctaExternalLinkKey }
  };
}

export function changeTrialVisibility(
  form: PricingPlanForm,
  showTrialButton: boolean
): PricingPlanForm {
  const preselect =
    showTrialButton && form.pricingType === "REQUEST_QUOTE" && !form.ctaExternalLinkKey;
  return {
    ...form,
    showTrialButton,
    trialExternalLinkKey:
      showTrialButton && !form.trialExternalLinkKey ? trialLinkKey : form.trialExternalLinkKey,
    ctaExternalLinkKey: preselect ? trialLinkKey : form.ctaExternalLinkKey
  };
}

function optional(value: string) {
  return value.trim() || null;
}

function localizedListPayload(items: LocalizedListItem[], features = false) {
  return items
    .map(({ ar, en, iconKey, iconMediaId }) => ({
      ar: ar.trim(),
      en: en.trim(),
      ...(features && iconKey && { iconKey }),
      ...(features && iconMediaId && { iconMediaId })
    }))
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
      ...(quote ? [form.quoteTitle, form.quoteButton, form.quoteDescription] : [form.trialLabel])
    )
  )
    return "pricing.validation.malformed";
  if (!resolvePricingPlanDetails(pricingPlanPayload(form).featuresJson).data)
    return "pricing.validation.details";
  if (form.showTrialButton && !(quote ? form.ctaExternalLinkKey : form.trialExternalLinkKey))
    return "pricing.validation.trial";
  if (quote) return null;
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
  const priced = form.pricingType !== "REQUEST_QUOTE";
  const contact = priced && form.ctaContactPage;
  const trialLabel = { ar: form.trialLabel.ar.trim(), en: form.trialLabel.en.trim() };
  return {
    key: form.key.trim(),
    nameAr: form.name.ar.trim(),
    nameEn: form.name.en.trim(),
    descriptionAr: optional(form.description.ar),
    descriptionEn: optional(form.description.en),
    pricingType: form.pricingType,
    showTrialButton: form.showTrialButton,
    ...(form.pricingType === "REQUEST_QUOTE"
      ? {
          quoteTitleAr: optional(form.quoteTitle.ar),
          quoteTitleEn: optional(form.quoteTitle.en),
          quoteDescriptionAr: optional(form.quoteDescription.ar),
          quoteDescriptionEn: optional(form.quoteDescription.en),
          quoteButtonAr: optional(form.quoteButton.ar),
          quoteButtonEn: optional(form.quoteButton.en),
          quoteRequestTypeId: optional(form.quoteRequestTypeId)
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
    ...(priced || form.showTrialButton
      ? {
          ctaLabelAr: optional(form.ctaLabel.ar),
          ctaLabelEn: optional(form.ctaLabel.en),
          ctaExternalLinkKey: contact ? null : optional(form.ctaExternalLinkKey)
        }
      : {}),
    featuresJson: {
      version: 1,
      features: localizedListPayload(form.features, true),
      limits: localizedListPayload(form.limits),
      ...(contact ? { ctaContactPage: true } : {}),
      ...(priced &&
        form.trialExternalLinkKey &&
        form.trialExternalLinkKey !== trialLinkKey && {
          trialExternalLinkKey: form.trialExternalLinkKey
        }),
      ...(priced && (trialLabel.ar || trialLabel.en) ? { trialLabel } : {})
    },
    status: form.status,
    moduleIds: form.moduleIds
  };
}
