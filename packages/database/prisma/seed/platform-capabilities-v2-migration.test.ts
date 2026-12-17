import { describe, expect, it } from "vitest";

import { migratePlatformCapabilitiesV2 } from "./platform-capabilities-v2-migration.js";

const cardIds = [
  "capability-task-management",
  "capability-meeting-intelligence",
  "capability-performance-reports",
  "capability-accountability-engine"
];

function state(ids = cardIds) {
  return {
    config: { presentation: { preset: "capabilityColumns" }, seedMigrations: {} },
    contentAr: {
      featureHighlights: ids.map((id, index) => ({
        heading: ["خطط ونفّذ كل مهمة", "ذكاء الاجتماعات", "تقارير الأداء", "محرك المساءلة"][index],
        id,
        title: ["إدارة المهام", "ذكاء الاجتماعات", "تقارير الأداء", "محرك المساءلة"][index]
      }))
    },
    contentEn: {
      featureHighlights: ids.map((id, index) => ({
        heading: [
          "Plan and execute every task",
          "Meeting Intelligence",
          "Performance Reports",
          "Accountability Engine"
        ][index],
        id,
        title: [
          "Task Management",
          "Meeting Intelligence",
          "Performance Reports",
          "Accountability Engine"
        ][index]
      }))
    },
    key: "feature_listing"
  };
}

describe("Platform Capabilities V2 seed migration", () => {
  it("adds localized card actions and the fifth workflow card to untouched seeded content", () => {
    const migrated = migratePlatformCapabilitiesV2(state(), "media-platform");
    const english = migrated.contentEn.featureHighlights as Array<Record<string, unknown>>;
    const arabic = migrated.contentAr.featureHighlights as Array<Record<string, unknown>>;

    expect(migrated.changed).toBe(true);
    expect(english).toHaveLength(5);
    expect(arabic).toHaveLength(5);
    expect(english.every(({ actionLabel }) => actionLabel === "Learn more")).toBe(true);
    expect(arabic.every(({ actionLabel }) => actionLabel === "اعرف المزيد")).toBe(true);
    expect(english[4]).toMatchObject({
      id: "capability-workflow-automation",
      mediaId: "media-platform",
      tone: "lavender"
    });
    expect(english.slice(0, 4).map(({ title }) => title)).toEqual([
      "Tasks",
      "Meetings",
      "Reports",
      "Accountability"
    ]);
    expect(english.map(({ actionLink }) => actionLink)).toEqual([
      "/features/task-execution-tracking",
      "/features/meeting-minutes",
      "/features/smart-dashboards",
      "/features/approvals",
      "/features"
    ]);
  });

  it("preserves customized card collections while completing the one-time migration", () => {
    const current = state(["custom-capability"]);
    const migrated = migratePlatformCapabilitiesV2(current, "media-platform");

    expect(migrated.changed).toBe(true);
    expect(migrated.contentEn).toEqual(current.contentEn);
    expect(migrated.contentAr).toEqual(current.contentAr);
    expect(migrated.config).toMatchObject({
      seedMigrations: { platformCapabilitiesV2Complete: true }
    });
    expect(migratePlatformCapabilitiesV2(migrated, "media-platform").changed).toBe(false);
  });

  it("does not rewrite customized copy when the seeded card IDs are retained", () => {
    const current = state();
    (current.contentEn.featureHighlights[0] as Record<string, unknown>).title = "Custom module";
    const migrated = migratePlatformCapabilitiesV2(current, "media-platform");

    expect(migrated.contentEn).toEqual(current.contentEn);
    expect(migrated.contentAr).toEqual(current.contentAr);
  });

  it("finishes the short-label upgrade when the fifth seeded card already exists", () => {
    const current = state();
    current.contentEn.featureHighlights.push({
      heading: "Automate repeatable workflows",
      id: "capability-workflow-automation",
      title: "Workflow Automation"
    });
    current.contentAr.featureHighlights.push({
      heading: "أتمت سير العمل المتكرر",
      id: "capability-workflow-automation",
      title: "أتمتة سير العمل"
    });
    const migrated = migratePlatformCapabilitiesV2(current, "media-platform");
    const english = migrated.contentEn.featureHighlights as Array<Record<string, unknown>>;
    const arabic = migrated.contentAr.featureHighlights as Array<Record<string, unknown>>;

    expect(english[4]).toMatchObject({
      actionLink: "/features",
      heading: "Workflow Automation",
      title: "Automation"
    });
    expect(arabic[4]).toMatchObject({
      actionLink: "/features",
      heading: "أتمتة سير العمل",
      title: "الأتمتة"
    });
  });
});
