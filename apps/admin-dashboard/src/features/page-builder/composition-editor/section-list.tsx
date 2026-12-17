"use client";

import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy
} from "@dnd-kit/sortable";
import { Layers3, Plus } from "lucide-react";
import { useState } from "react";
import { createPortal } from "react-dom";
import "./section-drag.css";

import { SectionRow, SortableSectionRow, type RowProps } from "./section-row";
import styles from "./block-picker.module.css";
import { useOptionalAdminI18n } from "../../../i18n/admin-i18n-provider";
import type { AdminTranslator } from "../../../i18n/translator";
import { localizedBlockName } from "../page-builder-localization";
import type { BlockOption, CompositionCapabilities, SectionEditorSubject } from "./types";

export { EditorIconButton } from "./section-row";

export function SectionList({
  blockPickerAvailable = true,
  blockOptions,
  busyId,
  capabilities,
  dirtyIds,
  issueCounts = new Map(),
  emptyMessage,
  onAdd,
  onDelete,
  onDuplicate,
  onOpen,
  onReorder,
  onPreviewMove,
  mirroredId,
  onVisibilityChange,
  sections,
  selectedId,
  onOpenBlockPicker
}: Readonly<{
  blockOptions: BlockOption[];
  busyId: string;
  capabilities: CompositionCapabilities;
  dirtyIds: ReadonlySet<string>;
  issueCounts?: ReadonlyMap<string, number>;
  emptyMessage?: string;
  onAdd?: () => void;
  onDelete: (section: SectionEditorSubject) => void;
  onDuplicate: (section: SectionEditorSubject) => void;
  onOpen: (section: SectionEditorSubject) => void;
  onReorder: (activeId: string, overId: string) => void;
  onPreviewMove?: (activeId: string, overId: string) => void;
  mirroredId?: string;
  onVisibilityChange: (section: SectionEditorSubject) => void;
  sections: SectionEditorSubject[];
  selectedId: string;
  onOpenBlockPicker?: () => void;
  blockPickerAvailable?: boolean;
  selectedBlockId?: string;
  setSelectedBlockId?: (id: string) => void;
}>) {
  const translator = useOptionalAdminI18n();
  const { plural, t } = translator;
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const [liftedId, setLiftedId] = useState("");
  const liftedIndex = sections.findIndex((s) => s.id === liftedId);
  const lifted = sections[liftedIndex];
  const rowProps = (section: SectionEditorSubject, index: number): RowProps => ({
    busy: Boolean(busyId),
    capabilities,
    dirty: dirtyIds.has(section.id),
    index,
    issueCount: issueCounts.get(section.id) ?? 0,
    onDelete: () => onDelete(section),
    onDuplicate: () => onDuplicate(section),
    onOpen: () => onOpen(section),
    onVisibilityChange: () => onVisibilityChange(section),
    section,
    selected: (mirroredId ?? selectedId) === section.id
  });
  function clearDrag() {
    setLiftedId("");
    onPreviewMove?.("", "");
  }
  function dragEnd(event: DragEndEvent) {
    clearDrag();
    if (busyId || !capabilities.reorder || !event.over || event.active.id === event.over.id) return;
    onReorder(String(event.active.id), String(event.over.id));
  }

  return (
    <div className="visual-sections-browser">
      <div className="visual-editor-sidebar__heading">
        <div>
          <strong>{t("pageBuilder.composition.sections")}</strong>
          <small>{plural("pageBuilder.composition.sectionsInComposition", sections.length)}</small>
        </div>
      </div>
      {capabilities.add ? (
        <div className="visual-editor-sidebar__add">
          <button
            aria-haspopup="dialog"
            aria-label={t("pageBuilder.actions.openBlocksLibrary")}
            className={styles.launcher}
            disabled={
              !blockPickerAvailable ||
              !blockOptions.length ||
              Boolean(busyId) ||
              !(onOpenBlockPicker ?? onAdd)
            }
            onClick={onOpenBlockPicker ?? onAdd}
            type="button"
          >
            <Layers3 aria-hidden size={20} />
            <span>
              <strong>{t("pageBuilder.blocks.list.title")}</strong>
              <small>
                {plural("pageBuilder.composition.blocksAvailable", blockOptions.length)}
              </small>
            </span>
            <Plus aria-hidden size={18} />
          </button>
        </div>
      ) : null}
      <DndContext
        accessibility={sectionDragAccessibility(sections, translator)}
        collisionDetection={closestCenter}
        autoScroll={{
          canScroll: (element) => element.classList.contains("visual-section-list"),
          threshold: { x: 0, y: 0.2 }
        }}
        onDragStart={({ active }) => setLiftedId(String(active.id))}
        onDragOver={({ active, over }) =>
          onPreviewMove?.(String(active.id), String(over?.id ?? active.id))
        }
        onDragCancel={clearDrag}
        onDragEnd={dragEnd}
        sensors={sensors}
      >
        <SortableContext
          items={sections.map((section) => section.id)}
          strategy={verticalListSortingStrategy}
        >
          <div className="visual-section-list" aria-label={t("pageBuilder.composition.sections")}>
            {!sections.length ? (
              <p className="visual-section-list__empty">
                {emptyMessage ?? t("pageBuilder.composition.empty")}
              </p>
            ) : null}
            {sections.map((section, index) => (
              <SortableSectionRow key={section.id} {...rowProps(section, index)} />
            ))}
          </div>
        </SortableContext>
        {typeof document !== "undefined" &&
          createPortal(
            <DragOverlay className="visual-section-lift" dropAnimation={null} zIndex={120}>
              {lifted ? <SectionRow {...rowProps(lifted, liftedIndex)} /> : null}
            </DragOverlay>,
            document.body
          )}
      </DndContext>
    </div>
  );
}

export function sectionDragAccessibility(
  sections: readonly SectionEditorSubject[],
  translator: AdminTranslator
) {
  const { locale, number, t } = translator;
  const dragName = (id: string | number) => {
    const section = sections.find((candidate) => candidate.id === String(id));
    return section ? localizedBlockName(section, locale) : t("common.values.unavailable");
  };
  const dragPosition = (id: string | number) => {
    const index = sections.findIndex((candidate) => candidate.id === String(id));
    return number(index >= 0 ? index + 1 : 0);
  };

  return {
    announcements: {
      onDragCancel: ({ active }: { active: { id: string | number } }) =>
        t("pageBuilder.composition.drag.cancelled", { name: dragName(active.id) }),
      onDragEnd: ({
        active,
        over
      }: {
        active: { id: string | number };
        over: { id: string | number } | null;
      }) =>
        over
          ? t("pageBuilder.composition.drag.ended", {
              name: dragName(active.id),
              position: dragPosition(over.id)
            })
          : t("pageBuilder.composition.drag.cancelled", { name: dragName(active.id) }),
      onDragOver: ({
        active,
        over
      }: {
        active: { id: string | number };
        over: { id: string | number } | null;
      }) =>
        over
          ? t("pageBuilder.composition.drag.over", {
              name: dragName(active.id),
              position: dragPosition(over.id)
            })
          : undefined,
      onDragStart: ({ active }: { active: { id: string | number } }) =>
        t("pageBuilder.composition.drag.started", { name: dragName(active.id) })
    },
    screenReaderInstructions: {
      draggable: t("pageBuilder.composition.drag.instructions")
    }
  };
}
