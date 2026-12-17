import type { PopupCampaignKind } from "@taskedin/shared-types-validation";

import { createEmptyPopupForm, type PopupFormState } from "./popup-editor-state";

export function switchPopupKind(form: PopupFormState, nextKind: PopupCampaignKind): PopupFormState {
  if (form.kind === nextKind) return form;
  const defaults = createEmptyPopupForm(nextKind);
  return {
    ...form,
    kind: nextKind,
    benefits: [],
    ctaLabel: { ar: "", en: "" },
    contactLabels: defaults.contactLabels,
    destination: { externalLinkKey: "", link: "", pageId: "" },
    openInNewTab: false
  };
}
