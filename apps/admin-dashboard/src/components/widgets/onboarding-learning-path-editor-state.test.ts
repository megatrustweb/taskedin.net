import { describe, expect, it } from "vitest";

import {
  moveOnboardingLearningPathStep,
  readOnboardingLearningPathSteps,
  writeOnboardingLearningPathSteps
} from "./onboarding-learning-path-editor-state";

const value = {
  contentAr: {
    cards: [
      { id: "workspace", title: "مساحات العمل", description: "الوصف العربي" },
      { id: "tasks", title: "المهام", description: "وصف المهام" }
    ]
  },
  contentEn: {
    cards: [
      { id: "workspace", title: "Workspaces", description: "English description" },
      { id: "tasks", title: "Tasks", description: "Task description" }
    ]
  }
};

describe("onboarding learning path editor state", () => {
  it("updates pricing steps in bilingual content without changing unrelated settings or cards", () => {
    const current = {
      config: { presentation: { preset: "pricingExplainer" } },
      contentAr: { title: "اختر", steps: value.contentAr.cards },
      contentEn: { title: "Choose", steps: value.contentEn.cards }
    };
    const steps = readOnboardingLearningPathSteps(current, "steps");
    const result = writeOnboardingLearningPathSteps(
      current,
      moveOnboardingLearningPathStep(steps, 1, 0),
      "steps"
    );
    expect(result.contentAr.steps).toEqual([...current.contentAr.steps].reverse());
    expect(result.contentEn.steps).toEqual([...current.contentEn.steps].reverse());
    expect(result.contentAr).not.toHaveProperty("cards");
    expect(result.config).toEqual(current.config);
  });

  it("pairs independently-authored languages by stable step ID", () => {
    expect(readOnboardingLearningPathSteps(value)).toEqual([
      {
        id: "workspace",
        title: { ar: "مساحات العمل", en: "Workspaces" },
        description: { ar: "الوصف العربي", en: "English description" }
      },
      {
        id: "tasks",
        title: { ar: "المهام", en: "Tasks" },
        description: { ar: "وصف المهام", en: "Task description" }
      }
    ]);
  });

  it("writes the same ordering and IDs to both localized card arrays", () => {
    const steps = moveOnboardingLearningPathStep(readOnboardingLearningPathSteps(value), 1, 0);
    const next = writeOnboardingLearningPathSteps(value, steps);

    expect(next.contentAr.cards).toEqual([
      expect.objectContaining({ id: "tasks", title: "المهام" }),
      expect.objectContaining({ id: "workspace", title: "مساحات العمل" })
    ]);
    expect(next.contentEn.cards).toEqual([
      expect.objectContaining({ id: "tasks", title: "Tasks" }),
      expect.objectContaining({ id: "workspace", title: "Workspaces" })
    ]);
  });
});
