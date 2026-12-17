import type { PopupFormState } from "./popup-editor-state";

const rejectedHistoryDrafts = new Map<string, PopupFormState>();

export function preserveRejectedPopupHistoryDraft(popupId: string, form: PopupFormState) {
  rejectedHistoryDrafts.set(popupId, form);
}

export function takeRejectedPopupHistoryDraft(popupId: string): PopupFormState | null {
  const form = rejectedHistoryDrafts.get(popupId) ?? null;
  rejectedHistoryDrafts.delete(popupId);
  return form;
}
