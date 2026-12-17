"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Copy, Eye, EyeOff, GripVertical, Pencil, Trash2 } from "lucide-react";
import type { ReactNode } from "react";

import { GlobalTooltip } from "../../../components/global-tooltip";
import { useOptionalAdminI18n } from "../../../i18n/admin-i18n-provider";
import { localizedBlockName } from "../page-builder-localization";
import type { CompositionCapabilities, SectionEditorSubject } from "./types";

export function EditorIconButton({
  className,
  danger = false,
  disabled = false,
  icon,
  label,
  onClick
}: Readonly<{
  className?: string;
  danger?: boolean;
  disabled?: boolean;
  icon: ReactNode;
  label: string;
  onClick: () => void;
}>) {
  return (
    <GlobalTooltip content={label} disabled={disabled}>
      <button
        aria-label={label}
        className={`visual-editor-icon-button${danger ? " visual-editor-icon-button--danger" : ""}${className ? ` ${className}` : ""}`}
        disabled={disabled}
        onClick={onClick}
        type="button"
      >
        {icon}
      </button>
    </GlobalTooltip>
  );
}

export type RowProps = Readonly<{
  busy: boolean;
  capabilities: CompositionCapabilities;
  dirty: boolean;
  index: number;
  issueCount: number;
  onDelete: () => void;
  onDuplicate: () => void;
  onOpen: () => void;
  onVisibilityChange: () => void;
  section: SectionEditorSubject;
  selected: boolean;
}>;
export function SortableSectionRow(props: RowProps) {
  const sortable = useSortable({
    disabled: props.busy || !props.capabilities.reorder,
    id: props.section.id
  });
  return <SectionRow {...props} sortable={sortable} />;
}

export function SectionRow({
  sortable,
  busy,
  capabilities,
  dirty,
  index,
  issueCount,
  onDelete,
  onDuplicate,
  onOpen,
  onVisibilityChange,
  section,
  selected
}: RowProps & { sortable?: ReturnType<typeof useSortable> }) {
  const { locale, number, t } = useOptionalAdminI18n();
  const {
    attributes,
    isDragging,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition
  } = sortable ?? {};
  const visible = section.status === "ACTIVE";
  const name = localizedBlockName(section, locale);
  return (
    <div
      aria-hidden={sortable ? undefined : true}
      className={`visual-section-row${selected ? " is-active" : ""}${isDragging ? " is-dragging" : ""}${visible ? "" : " is-hidden"}`}
      id={sortable ? `composition-section-${section.id}` : undefined}
      inert={!sortable}
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform ?? null), transition }}
    >
      {capabilities.reorder ? (
        <button
          aria-label={t("pageBuilder.actions.dragNamed", { name })}
          className="visual-section-row__drag"
          disabled={busy}
          title={t("pageBuilder.composition.dragToReorder")}
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
        >
          <GripVertical aria-hidden size={16} />
        </button>
      ) : null}
      <button
        className="visual-section-row__main"
        onClick={onOpen}
        type="button"
        onPointerDown={(event) => {
          if (event.pointerType === "mouse") listeners?.onPointerDown?.(event);
        }}
      >
        <span>{number(index + 1)}</span>
        <span>
          <strong>{name}</strong>
          <small>
            {section.category} · {section.blockKey}
            {dirty ? ` · ${t("pageBuilder.composition.unsaved")}` : ""}
            {issueCount
              ? ` · ${t("common.editorSafety.issueCount", { count: number(issueCount) })}`
              : ""}
            {!visible ? ` · ${t("pageBuilder.composition.hidden")}` : ""}
          </small>
        </span>
      </button>
      <div className="visual-section-row__actions">
        <EditorIconButton
          icon={<Pencil aria-hidden size={15} />}
          label={t("pageBuilder.actions.editSection")}
          onClick={onOpen}
        />
        {capabilities.duplicate ? (
          <EditorIconButton
            disabled={busy}
            icon={<Copy aria-hidden size={15} />}
            label={t("pageBuilder.actions.duplicateSection")}
            onClick={onDuplicate}
          />
        ) : null}
        {capabilities.visibility ? (
          <EditorIconButton
            disabled={busy}
            icon={visible ? <Eye aria-hidden size={15} /> : <EyeOff aria-hidden size={15} />}
            label={t(visible ? "pageBuilder.actions.hideNamed" : "pageBuilder.actions.showNamed", {
              name
            })}
            onClick={onVisibilityChange}
          />
        ) : null}
        {capabilities.delete ? (
          <EditorIconButton
            danger
            disabled={busy}
            icon={<Trash2 aria-hidden size={15} />}
            label={t("pageBuilder.actions.deleteSection")}
            onClick={onDelete}
          />
        ) : null}
      </div>
    </div>
  );
}
