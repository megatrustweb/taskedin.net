import { useState } from "react";
import { denseSectionOrder } from "./composition-state";
import type { SectionEditorSubject } from "./types";

export type SectionMove = { activeId: string; overId: string };

export function projectedSections(sections: SectionEditorSubject[], move: SectionMove | null) {
  if (!move || move.activeId === move.overId) return sections;
  const from = sections.findIndex((section) => section.id === move.activeId);
  const to = sections.findIndex((section) => section.id === move.overId);
  if (from < 0 || to < 0) return sections;
  const next = sections.slice();
  next.splice(from, 1);
  next.splice(to, 0, sections[from]!);
  return next;
}

type Drag = SectionMove & { source: "list" | "preview" | "drop"; baseline: SectionEditorSubject[] };

export function useSectionDrag(
  sections: SectionEditorSubject[],
  enabled: boolean,
  save: (order: ReturnType<typeof denseSectionOrder>, activeId: string) => Promise<boolean>
) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const current = drag?.baseline === sections ? drag : null;
  const preview = (source: "list" | "preview", activeId: string, overId: string) => {
    if (!enabled) return;
    const clear = !activeId || !overId || (source === "preview" && activeId === overId);
    if (!clear && !sections.some((section) => section.id === activeId)) return;
    if (!clear && !sections.some((section) => section.id === overId)) return;
    setDrag(clear ? null : { source, activeId, overId, baseline: sections });
  };

  async function drop(activeId: string, overId: string) {
    if (!enabled) return;
    const move: Drag = { source: "drop", activeId, overId, baseline: sections };
    if (projectedSections(sections, move) === sections) {
      setDrag(null);
      return;
    }
    // Keep both views at the drop location until the original versioned save
    // succeeds. On failure, the existing editor retains both drafts and order.
    setDrag(move);
    try {
      await save(denseSectionOrder(sections, activeId, overId), activeId);
    } finally {
      setDrag((previous) => (previous === move ? null : previous));
    }
  }
  const pending = current?.source === "drop" ? current : null;
  const fromPreview = current?.source === "preview" ? current : null;
  return {
    listSections: projectedSections(sections, fromPreview ?? pending),
    previewSections: projectedSections(sections, pending),
    mirroredId: fromPreview?.activeId,
    listMove: current?.source === "list" ? current : null,
    preview,
    drop
  };
}
