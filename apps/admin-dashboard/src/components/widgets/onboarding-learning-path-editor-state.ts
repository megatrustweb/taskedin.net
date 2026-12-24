import type { JsonObject, JsonValue } from "../../lib/types";

export type OnboardingLearningPathEditorValue = {
  contentAr: JsonObject;
  contentEn: JsonObject;
};

export type OnboardingLearningPathStep = {
  description: { ar: string; en: string };
  id: string;
  iconKey?: string;
  title: { ar: string; en: string };
};

function objectValue(value: JsonValue | undefined): JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as JsonObject)
    : {};
}

function arrayValue(value: JsonValue | undefined) {
  return Array.isArray(value) ? value.map(objectValue) : [];
}

function stringValue(value: JsonValue | undefined) {
  return typeof value === "string" ? value : "";
}

function stepId(step: JsonObject, index: number) {
  return stringValue(step.id).trim() || `onboarding-step-${index + 1}`;
}

export function createEmptyOnboardingLearningPathStep(id: string): OnboardingLearningPathStep {
  return {
    description: { ar: "", en: "" },
    id,
    title: { ar: "", en: "" }
  };
}

export function readOnboardingLearningPathSteps(
  value: OnboardingLearningPathEditorValue,
  collection: "cards" | "steps" = "cards"
): OnboardingLearningPathStep[] {
  const collect = (content: JsonObject) =>
    arrayValue(collection === "steps" ? content.steps : (content.cards ?? content.cards_grid));
  const english = collect(value.contentEn);
  const arabic = collect(value.contentAr);
  const englishById = new Map(english.map((step, index) => [stepId(step, index), step]));
  const arabicById = new Map(arabic.map((step, index) => [stepId(step, index), step]));
  const ids = [...english.map(stepId), ...arabic.map(stepId).filter((id) => !englishById.has(id))];

  return ids.map((id) => {
    const en = englishById.get(id) ?? {};
    const ar = arabicById.get(id) ?? {};
    const iconKey = collection === "steps" ? stringValue(en.iconKey ?? ar.iconKey) : "";
    return {
      description: {
        ar: stringValue(ar.description ?? ar.body),
        en: stringValue(en.description ?? en.body)
      },
      id,
      ...(iconKey ? { iconKey } : {}),
      title: { ar: stringValue(ar.title), en: stringValue(en.title) }
    };
  });
}

function serializedStep(step: OnboardingLearningPathStep, language: "ar" | "en"): JsonObject {
  return {
    description: step.description[language],
    id: step.id,
    ...(step.iconKey ? { iconKey: step.iconKey } : {}),
    title: step.title[language]
  };
}

export function writeOnboardingLearningPathSteps<Value extends OnboardingLearningPathEditorValue>(
  value: Value,
  steps: readonly OnboardingLearningPathStep[],
  collection: "cards" | "steps" = "cards"
): Value {
  const contentAr = { ...value.contentAr };
  const contentEn = { ...value.contentEn };
  if (collection === "cards") {
    delete contentAr.cards_grid;
    delete contentEn.cards_grid;
  }
  return {
    ...value,
    contentAr: {
      ...contentAr,
      [collection]: steps.map((step) => serializedStep(step, "ar"))
    },
    contentEn: {
      ...contentEn,
      [collection]: steps.map((step) => serializedStep(step, "en"))
    }
  };
}

export function moveOnboardingLearningPathStep(
  steps: readonly OnboardingLearningPathStep[],
  fromIndex: number,
  toIndex: number
) {
  if (
    fromIndex < 0 ||
    fromIndex >= steps.length ||
    toIndex < 0 ||
    toIndex >= steps.length ||
    fromIndex === toIndex
  ) {
    return [...steps];
  }
  const next = [...steps];
  const [moved] = next.splice(fromIndex, 1);
  if (moved) next.splice(toIndex, 0, moved);
  return next;
}
