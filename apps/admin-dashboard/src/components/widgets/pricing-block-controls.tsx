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
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowDown, ArrowUp, GripVertical, RotateCcw } from "lucide-react";
import { useId } from "react";
import type { WidgetEditorValue } from "../../features/page-builder/section-editors/registry";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import type { PricingPlan } from "../../lib/types";
import {
  normalizeSelectedPricingPlanIds,
  moveSelectedPricingPlan,
  toggleSelectedPricingPlan
} from "./pricing-teaser-settings-state";
import styles from "./pricing-block.module.css";

export type PricingEditorProps = Readonly<{
  value: WidgetEditorValue;
  onChange: (next: WidgetEditorValue) => void;
}>;
type ToggleKey =
  | "showModules"
  | "showFeatures"
  | "showLimits"
  | "showComparisonActions"
  | "showComparisonIcons";

export function PricingVisibility({
  value,
  onChange,
  fields
}: PricingEditorProps & { fields: ToggleKey[] }) {
  const { t } = useOptionalAdminI18n();
  return (
    <div className={styles.options}>
      {fields.map((key) => (
        <label key={key}>
          <input
            type="checkbox"
            checked={value.config[key] !== false}
            onChange={(event) =>
              onChange({ ...value, config: { ...value.config, [key]: event.target.checked } })
            }
          />
          {t(`widgets.pricing.${key}`)}
        </label>
      ))}
    </div>
  );
}

function publishedPlans(plans: PricingPlan[]) {
  return plans.filter((p) => p.status === "PUBLISHED").sort((a, b) => a.ordering - b.ordering);
}

export function visiblePricingPlans(value: WidgetEditorValue, plans: PricingPlan[]) {
  const refs = value.config.selectedPlanIds;
  const published = publishedPlans(plans);
  if (!Array.isArray(refs) || !refs.length) return published;
  const ids = normalizeSelectedPricingPlanIds(refs, published);
  return ids.flatMap((id) => published.filter((p) => p.id === id));
}

function PlanOption({
  id,
  label,
  index,
  count,
  toggle,
  move
}: Readonly<{
  id: string;
  label: string;
  index: number;
  count: number;
  toggle: () => void;
  move: (offset: number) => void;
}>) {
  const { t } = useOptionalAdminI18n();
  const checked = index >= 0;
  const {
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    attributes,
    listeners,
    isDragging
  } = useSortable({ id, disabled: !checked || count < 2 });
  return (
    <div
      ref={setNodeRef}
      className={styles.plan}
      data-selected={checked}
      data-dragging={isDragging}
      style={{ transform: CSS.Transform.toString(transform), transition }}
    >
      {checked && count > 1 && (
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          className={styles.drag}
          aria-label={t("pricing.plans.orderDrag") + " " + label}
        >
          <GripVertical size={18} aria-hidden />
        </button>
      )}
      <label>
        <input
          type="checkbox"
          checked={checked}
          disabled={checked && count === 1}
          onChange={toggle}
        />
        {label}
      </label>
      {checked && count > 1 && (
        <div className={styles.sort}>
          {([-1, 1] as const).map((step) => (
            <button
              type="button"
              key={step}
              disabled={index + step < 0 || index + step >= count}
              aria-label={
                t(step < 0 ? "widgets.pricing.previous" : "widgets.pricing.next") + " " + label
              }
              onClick={() => move(step)}
            >
              {step < 0 ? <ArrowUp size={16} aria-hidden /> : <ArrowDown size={16} aria-hidden />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function PricingPlanSelection({
  value,
  onChange,
  plans
}: PricingEditorProps & { plans: PricingPlan[] }) {
  const { locale, t } = useOptionalAdminI18n();
  const published = publishedPlans(plans);
  const refs = value.config.selectedPlanIds;
  const automatic = !Array.isArray(refs) || !refs.length;
  const selected = visiblePricingPlans(value, plans);
  const ids = selected.map((p) => p.id);
  const contextId = useId();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );
  const ordered = published.map((p) => p.id);
  const commit = (next: string[]) => {
    // Rejoining the entire catalogue in its natural order resumes automatic updates.
    const all = ordered.length === next.length && ordered.every((id, i) => next[i] === id);
    onChange({ ...value, config: { ...value.config, selectedPlanIds: all ? [] : next } });
  };
  const toggle = (id: string) => {
    const next = toggleSelectedPricingPlan(ids, id);
    const customOrder = ids.some(
      (value, i) => ordered.indexOf(value) < ordered.indexOf(ids[i - 1] ?? "")
    );
    commit(customOrder ? next : ordered.filter((id) => next.includes(id)));
  };
  const label = (plan: PricingPlan) =>
    locale === "ar" ? plan.nameAr || plan.nameEn : plan.nameEn || plan.nameAr;
  return (
    <div className={styles.selection}>
      <div className={styles.selectionHeader}>
        <strong>{t("widgets.pricing.title")}</strong>
        <button type="button" disabled={automatic} onClick={() => commit([])}>
          <RotateCcw size={14} aria-hidden />
          {t("pricing.plans.resetOrder")}
        </button>
      </div>
      <p className="muted">{t("pricing.plans.orderHint")}</p>
      {!automatic && refs.length > ids.length && (
        <p className="notice">{t("widgets.pricing.orphan")}</p>
      )}
      {!published.length && <p className="muted">{t("widgets.pricing.noPlans")}</p>}
      <DndContext
        id={contextId}
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={({ active, over }) => {
          if (over && active.id !== over.id)
            commit(
              moveSelectedPricingPlan(
                ids,
                ids.indexOf(String(active.id)),
                ids.indexOf(String(over.id))
              )
            );
        }}
      >
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          <div className={styles.plans} role="group" aria-label={t("widgets.pricing.title")}>
            {[...selected, ...published.filter((p) => !ids.includes(p.id))].map((plan) => {
              const index = ids.indexOf(plan.id);
              return (
                <PlanOption
                  key={plan.id}
                  id={plan.id}
                  label={label(plan)}
                  index={index}
                  count={ids.length}
                  toggle={() => toggle(plan.id)}
                  move={(step) => commit(moveSelectedPricingPlan(ids, index, index + step))}
                />
              );
            })}
          </div>
        </SortableContext>
      </DndContext>
    </div>
  );
}
