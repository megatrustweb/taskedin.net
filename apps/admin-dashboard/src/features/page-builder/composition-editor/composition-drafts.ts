import type { AdminLocale } from "../../../i18n/admin-locale";
import { sameEditorBaseline } from "../../editor-safety/editor-dirty-state";
import type { EditorDirtySource } from "../../editor-safety/editor-dirty-state";
import type {
  CompositionState,
  SectionDraft,
  SectionEditorSubject,
  SectionEditorValue
} from "./types";

export function pendingSectionDrafts({ sections, drafts }: CompositionState): SectionDraft[] {
  return sections.flatMap((section) => {
    const value = drafts[section.id];
    return value ? [{ section, value }] : [];
  });
}

export function toggleVisibilityDraft(current: CompositionState, id: string): CompositionState {
  const section = current.sections.find((candidate) => candidate.id === id);
  if (!section) return current;
  const value = current.drafts[id] ?? editorValueFor(section);
  const hidden = section.status === "ACTIVE" ? "DRAFT" : section.status;
  return withSectionDraft(current, section, {
    ...value,
    status: value.status === "ACTIVE" ? hidden : "ACTIVE"
  });
}

export function hasSectionContentChanges({ section, value }: SectionDraft) {
  return !sameEditorBaseline({ ...value, status: section.status }, editorValueFor(section));
}

export function acknowledgeSectionDrafts(
  current: CompositionState,
  saved: readonly SectionDraft[]
) {
  const drafts = { ...current.drafts };
  for (const { section, value } of saved) {
    // A newer edit must survive a late acknowledgement for the previous value.
    if (drafts[section.id] === value) delete drafts[section.id];
  }
  return { ...current, drafts };
}

export function withoutSectionDraft(
  current: CompositionState,
  sectionId: string
): CompositionState {
  if (!current.drafts[sectionId]) return current;
  const drafts = { ...current.drafts };
  delete drafts[sectionId];
  return { ...current, drafts };
}

export function withSectionDraft(
  current: CompositionState,
  section: SectionEditorSubject,
  value: SectionEditorValue
): CompositionState {
  if (sameEditorBaseline(value, editorValueFor(section))) {
    return withoutSectionDraft(current, section.id);
  }
  return {
    ...current,
    drafts: { ...current.drafts, [section.id]: value }
  };
}

export function editorValueFor(section: SectionEditorSubject): SectionEditorValue {
  return {
    config: section.config,
    contentAr: section.contentAr,
    contentEn: section.contentEn,
    status: section.status
  };
}

export function dirtySectionSources(
  sections: readonly SectionEditorSubject[],
  drafts: Readonly<Record<string, SectionEditorValue>>,
  locale: AdminLocale
): readonly EditorDirtySource[] {
  return sections
    .filter((section) => Boolean(drafts[section.id]))
    .map((section) => ({
      dirty: true,
      id: `section:${section.id}`,
      label: locale === "ar" ? section.blockNameAr : section.blockNameEn
    }));
}

export function sameDirtySectionSources(
  current: readonly EditorDirtySource[],
  previous: readonly EditorDirtySource[]
): boolean {
  return sameEditorBaseline(current, previous);
}
