import type { SectionHistoryInput, SectionHistoryResult } from "../types";
import { sameEditorBaseline } from "../../editor-safety/editor-dirty-state";
import { editorValueFor } from "./composition-drafts";
import type {
  CompositionState,
  SectionEditorSubject,
  SectionEditorValue,
  SectionEditorTab
} from "./types";

export type SectionEdit = {
  kind: "draft" | "reset" | "visibility" | "savedVisibility";
  id: string;
  tab: SectionEditorTab;
  value: SectionEditorValue;
};
export type StructureEdit = {
  kind: "structure";
  deferred?: boolean;
  sections: SectionEditorSubject[];
  from: SectionEditorSubject[];
  drafts: CompositionState["drafts"];
  id: string;
};
export type CompositionEdit = SectionEdit | StructureEdit;

export function structurePair(
  before: CompositionState,
  after: SectionEditorSubject[],
  preferredId: string
) {
  const beforeIds = before.sections.map((s) => s.id);
  const afterIds = after.map((s) => s.id);
  const position = afterIds.findIndex((id, i) => id !== beforeIds[i]);
  const nearest = Math.max(0, position < 0 ? afterIds.length : position);
  const focus = (ids: string[]) =>
    ids.includes(preferredId) ? preferredId : (ids[nearest] ?? ids.at(-1) ?? "");
  const added = afterIds.find((id) => !beforeIds.includes(id));
  const start: StructureEdit = {
    kind: "structure",
    sections: before.sections,
    from: after,
    drafts: before.drafts,
    id: focus(beforeIds)
  };
  const end: StructureEdit = {
    kind: "structure",
    sections: after,
    from: before.sections,
    drafts: {},
    id: added ?? focus(afterIds)
  };
  return [start, end] as const;
}

// Never infer deletion from a stale list or replay old version numbers.
// The aliases follow server-issued IDs when redo recreates a removed section.
export function currentSectionId(id: string, aliases: ReadonlyMap<string, string>) {
  let next = id;
  for (let n = 0; n < aliases.size; n++) {
    const mapped = aliases.get(next);
    if (!mapped || mapped === next) break;
    next = mapped;
  }
  return next;
}

export function structureRequest(
  edit: StructureEdit,
  current: SectionEditorSubject[],
  ownerVersion: number,
  aliases: ReadonlyMap<string, string>
): SectionHistoryInput | null {
  const resolve = (id: string) => currentSectionId(id, aliases);
  if (
    edit.from.length !== current.length ||
    edit.from.some((s, i) => resolve(s.id) !== current[i].id)
  )
    return null;
  const wanted = new Set(edit.sections.map((s) => resolve(s.id)));
  // A refresh can expose newer content at the same position. Never turn an old
  // inverse into permission to delete that newer content with its fresh version.
  if (
    current.some(
      (s, i) =>
        !wanted.has(s.id) &&
        (s.blockDefinitionId !== edit.from[i].blockDefinitionId ||
          s.isRequired !== edit.from[i].isRequired ||
          !sameEditorBaseline(editorValueFor(s), editorValueFor(edit.from[i])))
    )
  )
    return null;
  const existing = new Set(current.map((s) => s.id));
  return {
    expectedOwnerVersion: ownerVersion,
    removed: current
      .filter((s) => !wanted.has(s.id))
      .map((s) => ({ id: s.id, expectedSectionVersion: s.version })),
    sections: edit.sections.map((section) => {
      const id = resolve(section.id);
      if (existing.has(id)) return { id };
      return {
        blockDefinitionId: section.blockDefinitionId,
        ...editorValueFor(section),
        ...(section.ownerKind === "template" && { isRequired: section.isRequired })
      };
    })
  };
}

export function restoreStructureState(
  edit: StructureEdit,
  current: CompositionState,
  result: SectionHistoryResult,
  aliases: Map<string, string>
) {
  const drafts: CompositionState["drafts"] = {};
  const existing = new Map(current.sections.map((s) => [s.id, s]));
  const sections = edit.sections.map((section, index) => {
    const row = result.sections[index];
    const live = existing.get(row.id);
    if (!live && row.id !== section.id) aliases.set(currentSectionId(section.id, aliases), row.id);
    const draft = live ? current.drafts[row.id] : edit.drafts[section.id];
    if (draft) drafts[row.id] = draft;
    return { ...(live ?? section), ...row };
  });
  return { sections, drafts, selectedId: currentSectionId(edit.id, aliases) };
}
