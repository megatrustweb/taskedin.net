import type { AdminEditorFailure, AdminEditorIssue } from "../editor-safety/editor-issues";

export type PopupEditorSection =
  | "global"
  | "content"
  | "benefits"
  | "lead-form"
  | "media"
  | "action";

export interface PopupEditorIssue extends AdminEditorIssue {
  code: string;
  fieldId: string;
  fieldPath: string;
  label: string;
  message: string;
  panel: PopupEditorSection;
  section: PopupEditorSection;
}

export interface PopupEditorFailure extends AdminEditorFailure {
  issues: PopupEditorIssue[];
}
