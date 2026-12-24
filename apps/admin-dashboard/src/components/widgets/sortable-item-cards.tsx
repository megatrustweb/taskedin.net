"use client";

import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowDown, ArrowUp, ChevronDown, GripVertical, Plus, Trash2 } from "lucide-react";
import { createContext, useId, useState, type ReactNode } from "react";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { Button } from "../ui";
import styles from "./sortable-item-cards.module.css";

export const ItemCardOpenContext = createContext(true);
type Item = { id: string; title?: { ar: string; en: string } };
type CardProps = {
  id: string;
  label: string;
  title: string;
  initiallyOpen: boolean;
  first: boolean;
  last: boolean;
  move: (step: number) => void;
  onActivate?: () => void;
  remove?: () => void;
  children: ReactNode;
};

// Stay stable across moves and remounts without rendering raw relation IDs.
function historyItemKey(id: string) {
  let key = 0;
  for (let i = 0; i < id.length; i++) key = (Math.imul(31, key) + id.charCodeAt(i)) >>> 0;
  return key.toString(36);
}

function Card({
  id,
  label,
  title,
  initiallyOpen,
  first,
  last,
  move,
  onActivate,
  remove,
  children
}: Readonly<CardProps>) {
  const { t } = useOptionalAdminI18n();
  const [open, setOpen] = useState(initiallyOpen);
  const panelId = useId();
  const {
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
    listeners,
    attributes
  } = useSortable({ id });
  const name = { name: label };
  const toggle = () => {
    onActivate?.();
    setOpen(!open);
  };
  return (
    <div
      className={styles.card}
      ref={setNodeRef}
      data-history-item={historyItemKey(id)}
      data-dragging={isDragging}
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      <header className={styles.header}>
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          className={styles.grip}
          aria-label={t("widgets.cards.drag", name)}
          title={t("widgets.cards.drag", name)}
        >
          <GripVertical aria-hidden size={16} />
        </button>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          className={styles.title}
          onClick={toggle}
        >
          <strong>{label}</strong>
          <bdi>{title}</bdi>
        </button>
        <button
          aria-label={t("widgets.actions.moveUpNamed", name)}
          title={t("widgets.actions.moveUpNamed", name)}
          disabled={first}
          type="button"
          onClick={() => move(-1)}
        >
          <ArrowUp aria-hidden size={15} />
        </button>
        <button
          aria-label={t("widgets.actions.moveDownNamed", name)}
          title={t("widgets.actions.moveDownNamed", name)}
          disabled={last}
          type="button"
          onClick={() => move(1)}
        >
          <ArrowDown aria-hidden size={15} />
        </button>
        {remove ? (
          <button
            className={styles.remove}
            aria-label={t("widgets.actions.deleteNamed", name)}
            title={t("widgets.actions.deleteNamed", name)}
            type="button"
            onClick={remove}
          >
            <Trash2 aria-hidden size={15} />
          </button>
        ) : null}
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          aria-label={t("widgets.cards.toggle", name)}
          onClick={toggle}
        >
          <ChevronDown aria-hidden size={16} />
        </button>
      </header>
      <div id={panelId} hidden={!open} onFocusCapture={onActivate}>
        <ItemCardOpenContext.Provider value={open}>{children}</ItemCardOpenContext.Provider>
      </div>
    </div>
  );
}

export function SortableItemCards<T extends Item>({
  items,
  expandAllInitially = false,
  maximum = Infinity,
  minimum = 0,
  labels,
  titleFor,
  footer,
  description,
  onActivate,
  onRemove,
  create,
  commit,
  move = arrayMove,
  kind = "benefits",
  children
}: Readonly<{
  items: T[];
  expandAllInitially?: boolean;
  maximum?: number;
  minimum?: number;
  labels?: {
    ariaLabel?: string;
    title: string;
    description?: string;
    item: string;
    add?: string;
    untitled?: string;
    empty?: string;
  };
  titleFor?: (item: T, index: number) => string | undefined;
  footer?: ReactNode;
  description?: ReactNode;
  onActivate?: (item: T, index: number) => void;
  onRemove?: (item: T, index: number) => void;
  create?: () => T;
  commit: (items: T[]) => void;
  move?: (items: T[], from: number, to: number) => T[];
  kind?: "integrations" | "benefits";
  children: (item: T, index: number) => ReactNode;
}>) {
  const { t, locale, number } = useOptionalAdminI18n();
  const [added, setAdded] = useState("");
  const id = useId();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );
  const heading = labels?.title ?? t(`widgets.${kind}.title`);
  const help =
    description ??
    (labels
      ? labels.description
      : kind === "benefits"
        ? t("widgets.benefits.description")
        : t("widgets.integrations.description", { count: number(maximum) }));
  const empty = labels ? labels.empty : t(`widgets.${kind}.empty`);
  return (
    <section aria-label={labels?.ariaLabel ?? heading} className="showcase-cards-editor">
      <div className="showcase-cards-editor__heading">
        <strong>{heading}</strong>
        {help ? <div className="muted">{help}</div> : null}
      </div>
      {items.length === 0 && empty ? (
        <div className="showcase-cards-editor__empty">{empty}</div>
      ) : null}
      <DndContext
        id={id}
        collisionDetection={closestCenter}
        sensors={sensors}
        onDragEnd={({ active, over }) => {
          if (!over || active.id === over.id) return;
          commit(
            move(
              items,
              items.findIndex((item) => item.id === active.id),
              items.findIndex((item) => item.id === over.id)
            )
          );
        }}
      >
        <SortableContext items={items} strategy={verticalListSortingStrategy}>
          <div className="showcase-cards-editor__list">
            {items.map((item, index) => (
              <Card
                key={item.id}
                id={item.id}
                onActivate={onActivate ? () => onActivate(item, index) : undefined}
                initiallyOpen={expandAllInitially || index === 0 || item.id === added}
                first={index === 0}
                last={index === items.length - 1}
                label={t("widgets.common.itemNumber", {
                  item: labels?.item ?? t(`widgets.${kind}.item`),
                  number: number(index + 1)
                })}
                title={
                  titleFor?.(item, index) ||
                  item.title?.[locale] ||
                  item.title?.en ||
                  item.title?.ar ||
                  (labels ? (labels.untitled ?? labels.item) : t(`widgets.${kind}.untitled`))
                }
                move={(step) => commit(move(items, index, index + step))}
                remove={
                  items.length <= minimum
                    ? undefined
                    : () =>
                        onRemove
                          ? onRemove(item, index)
                          : commit(items.filter((_, i) => i !== index))
                }
              >
                {children(item, index)}
              </Card>
            ))}
          </div>
        </SortableContext>
      </DndContext>
      {footer}
      {create ? (
        <Button
          disabled={items.length >= maximum}
          onClick={() => {
            const item = create();
            setAdded(item.id);
            commit([...items, item]);
          }}
          type="button"
        >
          <Plus aria-hidden size={16} />
          {labels?.add ??
            (kind === "benefits" ? t("widgets.actions.addBenefit") : t("widgets.integrations.add"))}
        </Button>
      ) : null}
    </section>
  );
}
