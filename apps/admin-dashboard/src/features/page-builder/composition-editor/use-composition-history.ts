import { useLayoutEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { useOptionalAdminI18n } from "../../../i18n/admin-i18n-provider";
import { sameEditorBaseline } from "../../editor-safety/editor-dirty-state";
import { useVisualHistory, type HistoryTarget } from "../../editor-safety/visual-history";
import type { SectionHistoryResult } from "../types";
import { localizedBlockName } from "../page-builder-localization";
import { stageStructure } from "./structural-draft";
import { editorValueFor, withSectionDraft } from "./composition-drafts";
import {
  currentSectionId,
  restoreStructureState,
  structurePair,
  structureRequest,
  type CompositionEdit,
  type SectionEdit
} from "./composition-history";
import type {
  CompositionEditorProps,
  CompositionState,
  EditorLanguage,
  SectionEditorSubject,
  SectionEditorTab,
  SectionEditorValue
} from "./types";
import type { useCompositionSelection } from "./use-composition-selection";

interface Props extends Pick<
  CompositionEditorProps,
  "owner" | "onRestoreStructure" | "onVisibilityChange"
> {
  state: CompositionState;
  incoming: SectionEditorSubject[];
  setState: Dispatch<SetStateAction<CompositionState>>;
  selection: ReturnType<typeof useCompositionSelection>;
  disabled: boolean;
  invalidate: (id: string) => void;
  run: (id: string, action: () => Promise<void>) => Promise<boolean>;
}

export function useCompositionHistory({
  owner,
  state,
  incoming,
  setState,
  selection,
  disabled,
  invalidate,
  run,
  onRestoreStructure,
  onVisibilityChange
}: Props) {
  const { t, locale } = useOptionalAdminI18n();
  const acknowledged = useRef<string[] | null>(null);
  const aliases = useRef(new Map<string, string>());
  const operation = useRef<{ before: CompositionState; preferred: string } | null>(null);
  const [languageRequest, setLanguageRequest] = useState<{ language: EditorLanguage }>();
  const { activeTab, openInspector, setActiveTab, setSidebarMode, setSidebarOpen } = selection;
  function reveal(section: SectionEditorSubject | undefined, tab?: SectionEditorTab) {
    if (section) {
      openInspector(section, true);
      if (tab) setActiveTab(tab);
    }
    if (!tab) {
      setSidebarOpen(true);
      setSidebarMode("sections");
    }
  }

  async function restore(edit: CompositionEdit, target: HistoryTarget) {
    const conflict = () => new Error(t("common.history.conflict"));
    if (edit.kind === "structure") {
      if (edit.deferred || state.structureBase) {
        const next = stageStructure(state, edit, incoming, aliases.current);
        if (!next) throw conflict();
        setState(next);
        reveal(next.sections.find((row) => row.id === next.selectedId));
        if (next.selectedId) target.id = "composition-section-" + next.selectedId;
        return;
      }
      const ok = await run("history", async () => {
        const input = structureRequest(edit, state.sections, owner.version, aliases.current);
        if (!input || !onRestoreStructure) throw conflict();
        const result = await onRestoreStructure(input);
        const next = restoreStructureState(edit, state, result, aliases.current);
        setState(next);
        reveal(next.sections.find((section) => section.id === next.selectedId));
        if (next.selectedId) target.id = "composition-section-" + next.selectedId;
      });
      if (!ok) throw conflict();
      return;
    }
    const id = currentSectionId(edit.id, aliases.current);
    const section = state.sections.find((s) => s.id === id);
    if (!section) throw conflict();
    if (edit.kind === "savedVisibility") {
      if (
        !onVisibilityChange ||
        !(await run(id, () => onVisibilityChange(section, edit.value.status === "ACTIVE")))
      )
        throw conflict();
    } else {
      setState((current) => {
        const live = current.sections.find((s) => s.id === id);
        if (!live) return current;
        const existing = current.drafts[id] ?? editorValueFor(live);
        // Local visibility may have been committed separately from content.
        const value =
          edit.kind === "visibility"
            ? { ...existing, status: edit.value.status }
            : edit.kind === "reset"
              ? edit.value
              : { ...edit.value, status: existing.status };
        return withSectionDraft(current, live, value);
      });
      if (section.rendererKey === "custom_code") invalidate(id);
    }
    if (edit.kind === "draft" || edit.kind === "reset") {
      if (target.language) setLanguageRequest({ language: target.language });
      reveal(section, edit.tab);
    } else {
      target.id = "composition-section-" + id;
      reveal(section);
    }
  }

  const history = useVisualHistory<CompositionEdit>(owner.id, restore, disabled);
  const { record, clear } = history;
  const previous = useRef(incoming);
  useLayoutEffect(() => {
    const old = previous.current;
    previous.current = incoming;
    const changed = old.length !== incoming.length || incoming.some((s, i) => s.id !== old[i]?.id);
    if (!changed) return;
    const saved = acknowledged.current;
    acknowledged.current = null;
    if (saved && saved.length === incoming.length && saved.every((id, i) => incoming[i].id === id))
      return;
    const pending = operation.current;
    if (!pending) {
      if (!history.pending) clear();
      return;
    }
    operation.current = null;
    const [before, after] = structurePair(pending.before, incoming, pending.preferred);
    record(before, after, { target: {}, separate: true, label: t("common.history.structure") });
  }, [incoming, record, clear, history.pending, t]);

  async function structure(id: string, action: () => Promise<void>, preferred = id) {
    if (state.structureBase)
      return run(id, async () => {
        throw new Error(t("pageBuilder.composition.saveStructure"));
      });
    if (!onRestoreStructure) return run(id, action);
    operation.current = { before: state, preferred };
    const ok = await run(id, action);
    if (!ok) operation.current = null;
    return ok;
  }
  function track(
    section: SectionEditorSubject,
    value: SectionEditorValue,
    kind: SectionEdit["kind"] = "draft",
    separate = false
  ) {
    const original =
      kind === "savedVisibility"
        ? editorValueFor(section)
        : (state.drafts[section.id] ?? editorValueFor(section));
    if (sameEditorBaseline(original, value)) return;
    const meta = { kind, id: section.id, tab: activeTab };
    const visibility = kind === "visibility" || kind === "savedVisibility";
    record(
      { ...meta, value: original },
      { ...meta, value },
      {
        group: section.id + "-" + activeTab,
        separate: separate || visibility,
        target: visibility ? {} : undefined,
        label:
          localizedBlockName(section, locale) +
          (visibility ? " · " + t("common.history.visibility") : "")
      }
    );
  }
  function stageRemoval(section: SectionEditorSubject) {
    const remaining = state.sections.filter((row) => row.id !== section.id);
    stageRows(remaining, section.id);
  }
  function stageRows(remaining: SectionEditorSubject[], preferred: string) {
    const [start, end] = structurePair(state, remaining, preferred);
    const next = stageStructure(state, end, incoming, aliases.current);
    if (!next) return;
    record(
      { ...start, deferred: true },
      { ...end, deferred: true, drafts: state.drafts },
      { target: {}, separate: true, label: t("common.history.structure") }
    );
    setState(next);
    reveal(next.sections.find((row) => row.id === next.selectedId));
  }
  const structuralDraft = state.structureBase
    ? {
        base: state.structureBase,
        sections: state.sections,
        accept(result?: SectionHistoryResult) {
          if (result) {
            acknowledged.current = result.sections.map((row) => row.id);
            for (const [index, row] of result.sections.entries()) {
              const prior = state.sections[index].id;
              if (prior !== row.id) aliases.current.set(prior, row.id);
            }
          }
          setState((current) => ({
            ...current,
            structureBase: undefined,
            selectedId: currentSectionId(current.selectedId, aliases.current)
          }));
        }
      }
    : undefined;
  return {
    ...history,
    track,
    structure,
    languageRequest,
    stageRemoval,
    stageRows,
    structuralDraft
  };
}
