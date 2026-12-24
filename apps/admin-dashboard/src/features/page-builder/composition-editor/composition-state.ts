import type {
  CompositionCapabilities,
  CompositionState,
  SectionEditorSubject,
  StructuralAction
} from "./types";

export const blockDefaultsCapabilities: CompositionCapabilities = {
  add: false,
  applyTemplate: false,
  delete: false,
  duplicate: false,
  reorder: false,
  visibility: false
};

export const templateCapabilities: CompositionCapabilities = {
  add: true,
  applyTemplate: false,
  delete: true,
  duplicate: true,
  reorder: true,
  visibility: true
};

export const pageCapabilities: CompositionCapabilities = {
  ...templateCapabilities,
  applyTemplate: true
};

export function normalizeSections(
  sections: readonly SectionEditorSubject[]
): SectionEditorSubject[] {
  return [...sections]
    .sort((left, right) => left.ordering - right.ordering || left.id.localeCompare(right.id))
    .map((section, ordering) => ({ ...section, ordering }));
}

export function reconcileCompositionState(
  current: CompositionState,
  incoming: readonly SectionEditorSubject[]
): CompositionState {
  // A metadata or partial content save can refresh the version while a
  // deletion is still pending. Never resurrect a hidden row on that refresh.
  if (current.structureBase) {
    const live = new Map(incoming.map((row) => [row.id, row]));
    return {
      ...current,
      sections: current.sections.map((row) => ({
        ...(live.get(row.id) ?? row),
        ordering: row.ordering
      }))
    };
  }
  const sections = normalizeSections(incoming);
  const ids = new Set(sections.map((section) => section.id));
  const previous = new Map(current.sections.map((section) => [section.id, section]));
  const drafts: CompositionState["drafts"] = {};
  for (const section of sections) {
    const draft = current.drafts[section.id];
    if (!draft) continue;
    // Template visibility is persisted independently of an open content draft.
    const followsSaved = previous.get(section.id)?.status === draft.status;
    drafts[section.id] =
      followsSaved && draft.status !== section.status
        ? { ...draft, status: section.status }
        : draft;
  }
  const selectedId = ids.has(current.selectedId) ? current.selectedId : (sections[0]?.id ?? "");
  return { drafts, sections, selectedId };
}

export function denseSectionOrder(
  sections: readonly SectionEditorSubject[],
  activeId: string,
  overId: string
): Array<{ id: string; ordering: number }> {
  const ordered = normalizeSections(sections);
  const oldIndex = ordered.findIndex((section) => section.id === activeId);
  const newIndex = ordered.findIndex((section) => section.id === overId);
  if (oldIndex < 0 || newIndex < 0 || oldIndex === newIndex) {
    return ordered.map(({ id }, ordering) => ({ id, ordering }));
  }
  const next = [...ordered];
  const [moved] = next.splice(oldIndex, 1);
  if (!moved) return ordered.map(({ id }, ordering) => ({ id, ordering }));
  next.splice(newIndex, 0, moved);
  return next.map(({ id }, ordering) => ({ id, ordering }));
}

export function structuralActions(capabilities: CompositionCapabilities): StructuralAction[] {
  return (Object.keys(capabilities) as StructuralAction[]).filter((action) => capabilities[action]);
}
