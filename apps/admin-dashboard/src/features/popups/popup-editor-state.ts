import type { BlockIconKey } from "@taskedin/shared-types-validation/block-icons";
import {
  defaultPopupLeadFormLabels,
  normalizePersistedPopupLeadFormLabels,
  popupCampaignWriteSchema,
  type PopupCampaignKind,
  type PopupCampaignWrite,
  type PopupLeadFormLabels
} from "@taskedin/shared-types-validation";

import {
  inferDestinationState,
  type CtaFieldBindings
} from "../../components/cta/destination-picker-state";
import type { LocalizedFieldLanguage, LocalizedFieldValue } from "../../components/localized-field";
import type { PopupCampaignDetail } from "./types";
import { popupTriggerFields, popupWriteTrigger, type PopupTriggerFields } from "./popup-trigger";
import { popupIssueMessageKey } from "./popup-localization";

export interface PopupBenefitForm {
  id: string;
  iconKey?: BlockIconKey;
  iconColor?: string;
  sharedMediaId?: string;
  mediaIdAr?: string;
  mediaIdEn?: string;
  ar: string;
  en: string;
}

type EditablePopupLeadLabel = Exclude<keyof PopupLeadFormLabels, "version">;

export type PopupLeadLabelsForm = {
  [Key in EditablePopupLeadLabel]: LocalizedFieldValue;
};

export interface PopupFormState extends PopupTriggerFields {
  kind: PopupCampaignKind;
  name: LocalizedFieldValue;
  headline: LocalizedFieldValue;
  description: LocalizedFieldValue;
  ctaLabel: LocalizedFieldValue;
  dismissLabel: LocalizedFieldValue;
  closeLabel: LocalizedFieldValue;
  imageAlt: LocalizedFieldValue;
  benefits: PopupBenefitForm[];
  contactLabels: PopupLeadLabelsForm;
  destination: CtaFieldBindings;
  openInNewTab: boolean;
  sharedMediaId: string;
  mediaIdAr: string;
  mediaIdEn: string;
  targetMode: "ALL_PAGES" | "SELECTED_PAGES";
  targetPageIds: string[];
  delaySeconds: number;
  priority: number;
}

export function createEmptyPopupForm(kind: PopupCampaignKind = "OFFER"): PopupFormState {
  return {
    kind,
    name: { ar: "", en: "" },
    headline: { ar: "", en: "" },
    description: { ar: "", en: "" },
    ctaLabel: { ar: "", en: "" },
    dismissLabel: { ar: "عدم الإظهار مرة أخرى", en: "Don't show again" },
    closeLabel: { ar: "إغلاق", en: "Close" },
    imageAlt: { ar: "", en: "" },
    benefits: [],
    contactLabels: contactLabelState(),
    destination: { externalLinkKey: "", link: "", pageId: "" },
    openInNewTab: false,
    sharedMediaId: "",
    mediaIdAr: "",
    mediaIdEn: "",
    targetMode: "ALL_PAGES",
    targetPageIds: [],
    ...popupTriggerFields(),
    delaySeconds: 3,
    priority: 0
  };
}

export function popupDetailToForm(
  detail: PopupCampaignWrite | PopupCampaignDetail
): PopupFormState {
  const offer = detail.kind === "OFFER" ? detail : null;
  return {
    kind: detail.kind,
    name: { ar: detail.nameAr, en: detail.nameEn },
    headline: { ar: detail.contentAr.headline, en: detail.contentEn.headline },
    description: { ar: detail.contentAr.description, en: detail.contentEn.description },
    ctaLabel: {
      ar: offer?.contentAr.ctaLabel ?? "",
      en: offer?.contentEn.ctaLabel ?? ""
    },
    dismissLabel: { ar: detail.contentAr.dismissLabel, en: detail.contentEn.dismissLabel },
    closeLabel: { ar: detail.contentAr.closeLabel, en: detail.contentEn.closeLabel },
    imageAlt: { ar: detail.contentAr.imageAlt, en: detail.contentEn.imageAlt },
    benefits: (offer?.contentEn.benefits ?? []).map((benefit, index) => ({
      id: benefit.id,
      en: benefit.text,
      ar: offer?.contentAr.benefits[index]?.text ?? "",
      iconKey: benefit.iconKey,
      iconColor: benefit.iconColor,
      ...benefitMediaFields(benefit.iconMediaId, offer?.contentAr.benefits[index]?.iconMediaId)
    })),
    contactLabels:
      detail.kind === "CONTACT_FORM"
        ? contactLabelState(
            normalizePersistedPopupLeadFormLabels(detail.contentAr.formLabels, "ar"),
            normalizePersistedPopupLeadFormLabels(detail.contentEn.formLabels, "en")
          )
        : contactLabelState(),
    destination: destinationFields(offer?.config.destination ?? null),
    openInNewTab: offer?.config.openInNewTab ?? false,
    sharedMediaId: detail.sharedMediaId ?? "",
    mediaIdAr: detail.mediaIdAr ?? "",
    mediaIdEn: detail.mediaIdEn ?? "",
    targetMode: detail.targetMode,
    targetPageIds: [...detail.targetPageIds],
    ...popupTriggerFields(detail.config.trigger),
    delaySeconds: detail.delayMs / 1000,
    priority: detail.priority
  };
}

function benefitMediaFields(en?: string, ar?: string) {
  if (!en && !ar) return {};
  return en === ar ? { sharedMediaId: en } : { mediaIdEn: en, mediaIdAr: ar };
}

export function popupFormToWriteInput(
  form: PopupFormState,
  persistedKind?: PopupCampaignKind
): PopupCampaignWrite {
  if (persistedKind && form.kind !== persistedKind) {
    throw new Error("The popup type cannot be changed after creation.");
  }
  const common = {
    kind: form.kind,
    nameAr: form.name.ar,
    nameEn: form.name.en,
    targetMode: form.targetMode,
    targetPageIds: form.targetMode === "ALL_PAGES" ? [] : form.targetPageIds,
    priority: form.priority,
    // A hidden, out-of-range timer must not block a valid scroll trigger.
    delayMs:
      form.triggerMode !== "DELAY" && !(form.delaySeconds >= 0 && form.delaySeconds <= 60)
        ? 3000
        : Math.round(form.delaySeconds * 1000),
    sharedMediaId: form.sharedMediaId || null,
    mediaIdAr: form.mediaIdAr || null,
    mediaIdEn: form.mediaIdEn || null
  };
  if (form.kind === "CONTACT_FORM") {
    return popupCampaignWriteSchema.parse({
      ...common,
      contentAr: localizedContactContent(form, "ar"),
      contentEn: localizedContactContent(form, "en"),
      config: {
        ...popupWriteTrigger(form),
        destination: null,
        openInNewTab: false,
        closeOnBackdrop: true,
        closeOnEscape: true
      }
    });
  }

  const destination = inferDestinationState(form.destination, { allowDirectHttp: true });
  if ("warningKey" in destination) {
    throw new Error(destination.warningKey);
  }
  const resolvedDestination =
    destination.kind === "none"
      ? null
      : destination.kind === "page"
        ? { kind: "page" as const, pageId: destination.value }
        : destination.kind === "external"
          ? { kind: "external" as const, externalLinkKey: destination.value }
          : { kind: "url" as const, url: destination.value };
  return popupCampaignWriteSchema.parse({
    ...common,
    contentAr: localizedOfferContent(form, "ar"),
    contentEn: localizedOfferContent(form, "en"),
    config: {
      ...popupWriteTrigger(form),
      destination: resolvedDestination,
      openInNewTab: form.openInNewTab,
      closeOnBackdrop: true,
      closeOnEscape: true
    }
  });
}

export function addPopupBenefit(form: PopupFormState, id: string): PopupFormState {
  if (form.benefits.length >= 8 || form.benefits.some((benefit) => benefit.id === id)) return form;
  return { ...form, benefits: [...form.benefits, { id, ar: "", en: "" }] };
}

export function updatePopupBenefit(
  form: PopupFormState,
  id: string,
  language: LocalizedFieldLanguage,
  text: string
): PopupFormState {
  return {
    ...form,
    benefits: form.benefits.map((benefit) =>
      benefit.id === id ? { ...benefit, [language]: text } : benefit
    )
  };
}

export function removePopupBenefit(form: PopupFormState, id: string): PopupFormState {
  return { ...form, benefits: form.benefits.filter((benefit) => benefit.id !== id) };
}

export function movePopupBenefit(form: PopupFormState, id: string, offset: -1 | 1): PopupFormState {
  const index = form.benefits.findIndex((benefit) => benefit.id === id);
  const target = index + offset;
  if (index < 0 || target < 0 || target >= form.benefits.length) return form;
  return reorderPopupBenefit(form, id, target);
}

export function reorderPopupBenefit(
  form: PopupFormState,
  id: string,
  target: number
): PopupFormState {
  const index = form.benefits.findIndex((item) => item.id === id);
  if (index < 0 || index === target || target < 0 || target >= form.benefits.length) return form;
  const benefits = [...form.benefits];
  benefits.splice(target, 0, ...benefits.splice(index, 1));
  return { ...form, benefits };
}

export function isPopupFormDirty(current: PopupFormState, saved: PopupFormState): boolean {
  return JSON.stringify(current) !== JSON.stringify(saved);
}

export function popupFormIssues(form: PopupFormState) {
  try {
    popupFormToWriteInput(form);
    return [];
  } catch (error) {
    if (error && typeof error === "object" && "issues" in error && Array.isArray(error.issues)) {
      return error.issues.map((issue) => ({
        path: issue && typeof issue === "object" && "path" in issue ? issue.path : [],
        messageKey: popupIssueMessageKey(
          issue && typeof issue === "object" && "path" in issue ? issue.path : []
        )
      }));
    }
    const isDestinationError =
      error instanceof Error && error.message.startsWith("common.cta.warning.");
    return [
      {
        path: isDestinationError ? ["destination"] : [],
        messageKey: popupIssueMessageKey(isDestinationError ? ["destination"] : [])
      }
    ];
  }
}

function localizedOfferContent(form: PopupFormState, language: LocalizedFieldLanguage) {
  return {
    headline: form.headline[language],
    description: form.description[language],
    benefits: form.benefits.map((benefit) => {
      const iconMediaId =
        (language === "ar" ? benefit.mediaIdAr : benefit.mediaIdEn) || benefit.sharedMediaId;
      return {
        id: benefit.id,
        text: benefit[language],
        ...(benefit.iconKey && { iconKey: benefit.iconKey }),
        ...(benefit.iconColor && { iconColor: benefit.iconColor }),
        ...(iconMediaId && { iconMediaId })
      };
    }),
    ctaLabel: form.ctaLabel[language],
    dismissLabel: form.dismissLabel[language],
    closeLabel: form.closeLabel[language],
    imageAlt: form.imageAlt[language]
  };
}

function localizedContactContent(form: PopupFormState, language: LocalizedFieldLanguage) {
  return {
    headline: form.headline[language],
    description: form.description[language],
    dismissLabel: form.dismissLabel[language],
    closeLabel: form.closeLabel[language],
    imageAlt: form.imageAlt[language],
    formLabels: {
      version: 1 as const,
      ...Object.fromEntries(contactLabelKeys.map((key) => [key, form.contactLabels[key][language]]))
    }
  };
}

const contactLabelKeys = Object.keys(defaultPopupLeadFormLabels("en")).filter(
  (key): key is EditablePopupLeadLabel => key !== "version"
);

function contactLabelState(
  ar: PopupLeadFormLabels = defaultPopupLeadFormLabels("ar"),
  en: PopupLeadFormLabels = defaultPopupLeadFormLabels("en")
): PopupLeadLabelsForm {
  return Object.fromEntries(
    contactLabelKeys.map((key) => [key, { ar: ar[key], en: en[key] }])
  ) as PopupLeadLabelsForm;
}

function destinationFields(
  destination: PopupCampaignWrite["config"]["destination"]
): CtaFieldBindings {
  if (!destination) return { externalLinkKey: "", link: "", pageId: "" };
  if (destination.kind === "page")
    return { externalLinkKey: "", link: "", pageId: destination.pageId };
  if (destination.kind === "external")
    return { externalLinkKey: destination.externalLinkKey, link: "", pageId: "" };
  return { externalLinkKey: "", link: destination.url, pageId: "" };
}
