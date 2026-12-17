import type { PopupEditorIssue } from "./popup-editor-errors";

export function popupIssueMessage(
  issues: readonly PopupEditorIssue[],
  fieldId: string,
  language?: "ar" | "en"
) {
  return issues.find(
    (issue) =>
      issue.fieldId === fieldId && (!language || !issue.language || issue.language === language)
  )?.message;
}

export function popupLocalizedErrors(issues: readonly PopupEditorIssue[], fieldId: string) {
  return {
    ar: popupIssueMessage(issues, fieldId, "ar"),
    en: popupIssueMessage(issues, fieldId, "en")
  };
}
