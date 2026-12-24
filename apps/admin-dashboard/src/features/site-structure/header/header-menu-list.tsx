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
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  EyeOff,
  GripVertical,
  Layers3,
  Search
} from "lucide-react";
import { useId, useState } from "react";
import { TextInput } from "../../../components/ui";
import { useAdminI18n } from "../../../i18n/admin-i18n-provider";
import type { NavigationItem } from "../../../lib/types";
import { navigationTreeRows } from "../structure-state";
import styles from "./header-controls.module.css";

interface Props {
  navigation: NavigationItem[];
  language: "ar" | "en";
  editable: boolean;
  select: (id: string) => void;
  reorder: (siblings: NavigationItem[]) => void;
}

type Branch = { id: string; item: NavigationItem; children: Branch[] };
type Tree = Omit<Props, "navigation"> & { rows: Branch[] };

function normalized(text: string) {
  return text
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[\p{M}ـ]/gu, "");
}

function tree(items: NavigationItem[], query: string) {
  const roots: Branch[] = [];
  const levels: Branch[][] = [roots];
  for (const { item, depth } of navigationTreeRows(items)) {
    const node: Branch = { id: item.id, item, children: [] };
    if (query) {
      if (normalized(item.labelEn + " " + item.labelAr).includes(query)) roots.push(node);
      continue;
    }
    levels[depth]!.push(node);
    levels[depth + 1] = node.children;
  }
  return roots;
}

export function HeaderMenuList({ navigation, ...props }: Readonly<Props>) {
  const { t } = useAdminI18n();
  const [query, setQuery] = useState("");
  const filter = normalized(query.trim());
  const rows = tree(navigation, filter);
  if (!navigation.length) return <small className="muted">{t("structure.shell.missing")}</small>;
  return (
    <div className={styles.list}>
      <label className={styles.search}>
        <Search aria-hidden size={16} />
        <TextInput
          type="search"
          value={query}
          onChange={(event) => setQuery(event.currentTarget.value)}
          aria-label={t("structure.shell.menuSearch")}
          placeholder={t("structure.shell.menuSearch")}
        />
      </label>
      {!rows.length ? (
        <small className="muted">{t("structure.shell.noMatches")}</small>
      ) : (
        <>
          <small className="muted">
            {t(props.editable && !filter ? "structure.shell.itemHint" : "structure.shell.hint")}
          </small>
          <MenuGroup {...props} rows={rows} editable={props.editable && !filter} />
        </>
      )}
    </div>
  );
}

// A sortable group always represents one complete sibling list. Parent changes use the item form.
function MenuGroup(props: Readonly<Tree>) {
  const { rows, editable, reorder } = props;
  const id = useId();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );
  const move = (from: number, to: number) => {
    if (!editable || from < 0 || to < 0 || to >= rows.length || from === to) return;
    reorder(arrayMove(rows, from, to).map(({ item }, ordering) => ({ ...item, ordering })));
  };
  return (
    <DndContext
      id={id}
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={({ active, over }) => {
        if (over)
          move(
            rows.findIndex((row) => row.id === active.id),
            rows.findIndex((row) => row.id === over.id)
          );
      }}
    >
      <SortableContext items={rows} strategy={verticalListSortingStrategy}>
        <div className={styles.list}>
          {rows.map((node, index) => (
            <MenuRow
              {...props}
              key={node.id}
              node={node}
              index={index}
              move={(step) => move(index, index + step)}
            />
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}

function MenuRow({
  node,
  index,
  move,
  ...props
}: Readonly<Tree & { node: Branch; index: number; move: (step: number) => void }>) {
  const { t, direction, number } = useAdminI18n();
  const [open, setOpen] = useState(false);
  const { language, editable, rows, select } = props;
  const { item, children } = node;
  const {
    setNodeRef,
    setActivatorNodeRef,
    attributes,
    listeners,
    transform,
    transition,
    isDragging
  } = useSortable({ id: item.id, disabled: !editable || rows.length < 2 });
  const name = (language === "ar" ? item.labelAr : item.labelEn) || t("structure.required");
  const visible = language === "ar" ? item.visibleInAr : item.visibleInEn;
  const Arrow = direction === "rtl" ? ChevronLeft : ChevronRight;
  return (
    <div
      ref={setNodeRef}
      className={styles.node}
      data-dragging={isDragging}
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      <div className={styles.row}>
        {editable && rows.length > 1 && (
          <button
            type="button"
            ref={setActivatorNodeRef}
            {...attributes}
            {...listeners}
            className={styles.grip}
            aria-label={t("widgets.cards.drag", { name })}
            title={t("structure.shell.reorder")}
          >
            <GripVertical aria-hidden size={15} />
          </button>
        )}
        {children.length > 0 && (
          <button
            type="button"
            className={styles.branch}
            aria-expanded={open}
            aria-label={t("structure.shell.disclosure") + " · " + name}
            onClick={() => setOpen(!open)}
          >
            <ChevronDown aria-hidden size={15} />
            {number(children.length)}
          </button>
        )}
        <button className={styles.link} type="button" onClick={() => select(item.id)}>
          {item.metadata?.presentation === "megaMenu" && (
            <Layers3 size={14} aria-label={t("structure.shell.mega")} />
          )}
          <bdi>{name}</bdi>
          {!visible && <EyeOff size={14} aria-label={t("structure.hidden")} />}
          <Arrow size={14} aria-hidden />
        </button>
        {editable &&
          rows.length > 1 &&
          ([-1, 1] as const).map((step) => {
            const label = t(step < 0 ? "structure.moveUp" : "structure.moveDown", { name });
            const Icon = step < 0 ? ArrowUp : ArrowDown;
            return (
              <button
                key={step}
                type="button"
                id={`header-${item.id}-move-${step}`}
                aria-label={label}
                title={label}
                disabled={index + step < 0 || index + step >= rows.length}
                onClick={() => move(step)}
              >
                <Icon size={15} aria-hidden />
              </button>
            );
          })}
      </div>
      {children.length > 0 && open && (
        <div className={styles.children}>
          <MenuGroup {...props} rows={children} />
        </div>
      )}
    </div>
  );
}
