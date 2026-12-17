import type { PopupCampaignStatus, PopupTargetMode } from "@taskedin/shared-types-validation";

import type { AdminLocale } from "../../i18n/admin-locale";
import { formatAdminDomainLabel, type AdminDomainLabel } from "../../i18n/domain-labels";
import type { AdminMessageKey } from "../../i18n/messages/catalog";
import type { AdminTranslator } from "../../i18n/translator";

export type PopupLifecycleAction = "activate" | "deactivate" | "archive" | "reset" | "delete";
export type PopupNamedAction = PopupLifecycleAction | "duplicate" | "preview";

const actionErrorKeys = {
  activate: "popups.errors.activate",
  archive: "popups.errors.archive",
  deactivate: "popups.errors.deactivate",
  delete: "popups.errors.delete",
  reset: "popups.errors.reset"
} as const satisfies Record<PopupLifecycleAction, AdminMessageKey>;

const actionFeedbackKeys = {
  activate: "popups.feedback.activated",
  archive: "popups.feedback.archived",
  deactivate: "popups.feedback.deactivated",
  reset: "popups.feedback.reset"
} as const satisfies Record<Exclude<PopupLifecycleAction, "delete">, AdminMessageKey>;

const namedActionKeys = {
  activate: "popups.actions.named.activate",
  archive: "popups.actions.named.archive",
  deactivate: "popups.actions.named.deactivate",
  delete: "popups.actions.named.delete",
  duplicate: "popups.actions.named.duplicate",
  preview: "popups.actions.named.preview",
  reset: "popups.actions.named.reset"
} as const satisfies Record<PopupNamedAction, AdminMessageKey>;

export function localizedPopupName(
  locale: AdminLocale,
  popup: { nameAr?: string | null; nameEn?: string | null },
  fallback: string
) {
  const preferred = locale === "ar" ? popup.nameAr : popup.nameEn;
  const secondary = locale === "ar" ? popup.nameEn : popup.nameAr;
  return preferred?.trim() || secondary?.trim() || fallback;
}

export function localizedPopupStatus(status: PopupCampaignStatus, translator: AdminTranslator) {
  return formatAdminDomainLabel(`status.${status}` as AdminDomainLabel, translator);
}

export function localizedPopupTarget(target: PopupTargetMode, translator: AdminTranslator) {
  return formatAdminDomainLabel(`popupTarget.${target}` as AdminDomainLabel, translator);
}

export function localizedPopupAction(action: PopupNamedAction, translator: AdminTranslator) {
  return formatAdminDomainLabel(`popupAction.${action}` as AdminDomainLabel, translator);
}

export function localizedNamedPopupAction(
  action: PopupNamedAction,
  name: string,
  translator: AdminTranslator
) {
  return translator.t(namedActionKeys[action], { name });
}

export function popupActionErrorKey(action: PopupLifecycleAction) {
  return actionErrorKeys[action];
}

export function popupActionFeedbackKey(action: Exclude<PopupLifecycleAction, "delete">) {
  return actionFeedbackKeys[action];
}

export function popupIssueMessageKey(path: unknown): AdminMessageKey {
  const normalized = Array.isArray(path) ? path.map(String).join(".") : String(path ?? "");
  if (normalized.startsWith("config.trigger")) return "popups.validation.percent";
  if (normalized === "delayMs") return "popups.validation.delay";
  if (normalized === "priority") return "popups.validation.priority";
  if (/^name(?:Ar|En)?(?:\.|$)/.test(normalized)) return "popups.validation.name";
  if (/^(targetMode|targetPageIds)(?:\.|$)/.test(normalized)) {
    return "popups.validation.targeting";
  }
  if (/^(sharedMediaId|mediaIdAr|mediaIdEn)(?:\.|$)/.test(normalized)) {
    return "popups.validation.media";
  }
  if (/^(config\.)?destination(?:\.|$)/.test(normalized)) {
    return "popups.validation.destination";
  }
  if (
    /^(contentAr|contentEn|headline|description|benefits|ctaLabel|dismissLabel|closeLabel)/.test(
      normalized
    )
  ) {
    return "popups.validation.content";
  }
  return "popups.validation.generic";
}

export function popupPreviewErrorKey(error: unknown): AdminMessageKey {
  if (error instanceof Error) {
    if (error.message === "popups.preview.errors.image") return error.message;
    if (error.message === "popups.preview.errors.destination") return error.message;
  }
  return "popups.preview.errors.notReady";
}
