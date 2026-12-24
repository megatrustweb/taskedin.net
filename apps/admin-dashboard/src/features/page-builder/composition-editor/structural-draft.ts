import { sameEditorBaseline } from "../../editor-safety/editor-dirty-state";
import { editorValueFor } from "./composition-drafts";
import { currentSectionId, structureRequest, type StructureEdit } from "./composition-history";
import type { CompositionState, SectionEditorSubject } from "./types";

// Replaying a local deletion changes the canvas only. Existing drafts and
// current server versions take precedence over the history snapshot.
export function stageStructure(
  state: CompositionState,
  edit: StructureEdit,
  incoming: SectionEditorSubject[],
  aliases: ReadonlyMap<string, string>
): CompositionState | null {
  // A saved restoration may have a new ID and include the draft that
  // existed at deletion time. Accept only that exact version of its content.
  const from = edit.from.map((row, i) => {
    const live = state.sections[i];
    const saved = edit.drafts[row.id];
    return live && saved && sameEditorBaseline(saved, editorValueFor(live))
      ? { ...row, ...saved }
      : row;
  });
  if (!structureRequest({ ...edit, from }, state.sections, 0, aliases)) return null;
  const live = new Map(state.sections.map((row) => [row.id, row]));
  const drafts: CompositionState["drafts"] = {};
  const sections = edit.sections.map((row, ordering) => {
    const id = currentSectionId(row.id, aliases);
    const existing = live.get(id);
    const draft = existing ? state.drafts[id] : edit.drafts[row.id];
    if (draft) drafts[id] = draft;
    return { ...(existing ?? row), id, ordering };
  });
  return {
    structureBase: state.structureBase ?? incoming,
    sections,
    drafts,
    selectedId: currentSectionId(edit.id, aliases)
  };
}
