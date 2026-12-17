import type { PopupCampaignKind } from "@taskedin/shared-types-validation";
import type { PopupTypeDefaults } from "./types";
import { createEmptyPopupForm, popupDetailToForm, type PopupFormState } from "./popup-editor-state";

export function popupTypeSnapshot(items: readonly PopupTypeDefaults[], kind: PopupCampaignKind) {
  const item = items.find((type) => type.kind === kind);
  if (!item || (item.defaults && item.defaults.kind !== kind))
    throw new Error("Invalid popup type defaults");
  return item.defaults ? popupDetailToForm(item.defaults) : createEmptyPopupForm(kind);
}

// Never carry an offer's saved targeting or media into a contact template.
// Without customized defaults, keep the existing shared fields on a type change.
export function selectNewPopupType(items: readonly PopupTypeDefaults[], fallback: PopupFormState) {
  return items.some((item) => item.defaults) ? popupTypeSnapshot(items, fallback.kind) : fallback;
}
