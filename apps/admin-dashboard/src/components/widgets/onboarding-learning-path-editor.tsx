"use client";

import { BlockIconPicker } from "./block-icon-picker";
import { SortableItemCards } from "./sortable-item-cards";

import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { LocalizedField } from "../localized-field";
import type { WidgetEditorValue } from "../../features/page-builder/section-editors/registry";
import {
  createEmptyOnboardingLearningPathStep,
  moveOnboardingLearningPathStep,
  readOnboardingLearningPathSteps,
  writeOnboardingLearningPathSteps,
  type OnboardingLearningPathStep
} from "./onboarding-learning-path-editor-state";

function newStepId(prefix: string) {
  return globalThis.crypto?.randomUUID
    ? `${prefix}-${globalThis.crypto.randomUUID()}`
    : `${prefix}-${Date.now()}`;
}

export function OnboardingLearningPathEditor({
  value,
  onChange,
  ariaLabel,
  collection = "cards",
  description,
  emptyLabel,
  idPrefix = "onboarding-step",
  itemLabel,
  maxItems,
  title
}: Readonly<{
  value: WidgetEditorValue;
  onChange: (value: WidgetEditorValue) => void;
  ariaLabel?: string;
  collection?: "cards" | "steps";
  description?: string;
  emptyLabel?: string;
  idPrefix?: string;
  itemLabel?: string;
  maxItems?: number;
  title?: string;
}>) {
  const { locale, t } = useOptionalAdminI18n();
  const resolvedTitle = title ?? t("widgets.onboarding.title");
  const resolvedDescription = description ?? t("widgets.onboarding.description");
  const resolvedEmptyLabel = emptyLabel ?? t("widgets.onboarding.empty");
  const resolvedItemLabel = itemLabel ?? t("widgets.onboarding.item");
  const steps = readOnboardingLearningPathSteps(value, collection);
  const commit = (next: readonly OnboardingLearningPathStep[]) =>
    onChange(writeOnboardingLearningPathSteps(value, next, collection));
  const update = (
    index: number,
    updateStep: (step: OnboardingLearningPathStep) => OnboardingLearningPathStep
  ) => {
    const next = [...steps];
    const current = next[index];
    if (!current) return;
    next[index] = updateStep(current);
    commit(next);
  };

  return (
    <SortableItemCards
      items={steps}
      maximum={maxItems}
      labels={{
        title: resolvedTitle,
        ariaLabel,
        description: resolvedDescription,
        item: resolvedItemLabel,
        empty: resolvedEmptyLabel,
        add: t("widgets.actions.addStep")
      }}
      commit={commit}
      move={moveOnboardingLearningPathStep}
      create={() => createEmptyOnboardingLearningPathStep(newStepId(idPrefix))}
    >
      {(step, index) => (
        <div className="grid cols-2 showcase-card-editor__fields">
          {collection === "steps" ? (
            <BlockIconPicker
              label={t("widgets.display.showCardIcon")}
              value={step.iconKey ?? ""}
              onChange={(iconKey) => update(index, (current) => ({ ...current, iconKey }))}
              onReset={() => update(index, (current) => ({ ...current, iconKey: "" }))}
            />
          ) : null}
          <LocalizedField
            initialLanguage={locale}
            label={t("widgets.onboarding.titleField")}
            onChange={(language, next) =>
              update(index, (current) => ({
                ...current,
                title: { ...current.title, [language]: next }
              }))
            }
            value={step.title}
          />
          <LocalizedField
            initialLanguage={locale}
            kind="formattedText"
            label={t("widgets.onboarding.descriptionField")}
            onChange={(language, next) =>
              update(index, (current) => ({
                ...current,
                description: { ...current.description, [language]: next }
              }))
            }
            value={step.description}
          />
        </div>
      )}
    </SortableItemCards>
  );
}
