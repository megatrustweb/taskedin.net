import { popupFormToWriteInput, type PopupFormState } from "./popup-editor-state";

const prefix = "taskedin:popup-preview";
const maximumDraftLength = 100_000;
const maximumDraftAgeMs = 30 * 60 * 1000;

function draftKey(campaignId: string, publicRevision: number) {
  return `${prefix}:${campaignId}:r${publicRevision}`;
}

export function savePopupPreviewDraft(
  campaignId: string,
  publicRevision: number,
  form: PopupFormState,
  storage: Storage
): boolean {
  try {
    popupFormToWriteInput(form);
    const value = JSON.stringify({ form, savedAt: Date.now() });
    if (value.length > maximumDraftLength) return false;
    storage.setItem(draftKey(campaignId, publicRevision), value);
    return true;
  } catch {
    return false;
  }
}

export function loadPopupPreviewDraft(
  campaignId: string,
  publicRevision: number,
  storage: Storage
): PopupFormState | null {
  try {
    const key = draftKey(campaignId, publicRevision);
    const value = storage.getItem(key);
    if (!value || value.length > maximumDraftLength) return null;
    const parsed = JSON.parse(value) as { form?: unknown; savedAt?: unknown };
    if (
      typeof parsed.savedAt !== "number" ||
      Date.now() - parsed.savedAt > maximumDraftAgeMs ||
      !parsed.form ||
      typeof parsed.form !== "object"
    ) {
      return null;
    }
    const form = parsed.form as PopupFormState;
    popupFormToWriteInput(form);
    storage.removeItem(key);
    return form;
  } catch {
    return null;
  }
}
