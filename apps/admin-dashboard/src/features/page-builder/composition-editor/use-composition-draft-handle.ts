import { useImperativeHandle, type Dispatch, type SetStateAction } from "react";
import { pendingSectionDrafts, acknowledgeSectionDrafts } from "./composition-drafts";
import type { CompositionState, CompositionEditorProps, EditorLanguage } from "./types";
import type { useCompositionHistory } from "./use-composition-history";
import type { useCustomCodePreview } from "./use-custom-code-preview";
export function useCompositionDraftHandle({
  pageSave,
  previewLanguage,
  state,
  setState,
  history,
  customCode
}: {
  pageSave: CompositionEditorProps["pageSave"];
  previewLanguage: { language: EditorLanguage };
  state: CompositionState;
  setState: Dispatch<SetStateAction<CompositionState>>;
  history: ReturnType<typeof useCompositionHistory>;
  customCode: ReturnType<typeof useCustomCodePreview>;
}) {
  useImperativeHandle(pageSave?.draftsRef, () => ({
    language: previewLanguage.language,
    rows: state.sections,
    stage: history.stageRows,
    pending: pendingSectionDrafts(state),
    structure: history.structuralDraft,
    acknowledge(saved) {
      setState((current) => acknowledgeSectionDrafts(current, saved));
      for (const { section } of saved) {
        if (section.rendererKey === "custom_code") customCode.command(section.id, "reset_to_saved");
      }
    }
  }));
}
