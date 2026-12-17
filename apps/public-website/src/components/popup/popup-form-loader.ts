import type { PopupLeadForm } from "./popup-lead-form";

let loaded: typeof PopupLeadForm | undefined;

export function loadedPopupForm() {
  return loaded;
}

// The live scheduler warms the form in parallel with its dialog. Offer-only
// visits never need the submission client or its validation code.
export async function preloadPopupForm() {
  loaded ??= (await import("./popup-lead-form")).PopupLeadForm;
  return loaded;
}
