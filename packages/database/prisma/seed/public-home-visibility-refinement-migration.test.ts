import { describe, expect, it } from "vitest";

import {
  migratePublicHomeVisibilityRefinementV1,
  publicHomeVisibilityRefinementMigrationKey
} from "./public-home-visibility-refinement-migration.ts";
import type { PublicHomeBatch1WidgetState } from "./public-home-batch-1-migration.ts";

function legacyState(): PublicHomeBatch1WidgetState {
  return {
    config: { presentation: { preset: "mediaSplit", widgetKey: "benefits" } },
    contentAr: {
      benefits: [
        { title: "لوحات لحظية", description: "وصف" },
        { title: "مساءلة الاجتماعات", description: "وصف" },
        { title: "تقارير التقدم", description: "وصف" },
        { title: "مواءمة الأهداف", description: "وصف" }
      ],
      title: "حوّل العمل اليومي إلى نتائج واضحة"
    },
    contentEn: {
      benefits: [
        { title: "Real-Time Dashboards", description: "Description" },
        { title: "Meeting Accountability", description: "Description" },
        { title: "Progress Reports", description: "Description" },
        { title: "Goal Alignment", description: "Description" }
      ],
      title: "Turn Daily Work Into Visible Results"
    },
    key: "benefits"
  };
}

describe("migratePublicHomeVisibilityRefinementV1", () => {
  it("adds the approved bilingual description and stable IDs to untouched Visibility content", () => {
    const result = migratePublicHomeVisibilityRefinementV1(legacyState());

    expect(result.changed).toBe(true);
    expect(result.contentEn.description).toContain("task progress");
    expect(result.contentAr.description).toContain("تقدم المهام");
    expect(result.contentEn.benefits).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: "visibility-real-time-dashboards" }),
        expect.objectContaining({ id: "visibility-goal-alignment" })
      ])
    );
    expect(result.config.seedMigrations).toMatchObject({
      [publicHomeVisibilityRefinementMigrationKey]: true
    });
  });

  it("preserves customized descriptions and item structures while recording the one-time marker", () => {
    const base = legacyState();
    const current: PublicHomeBatch1WidgetState = {
      ...base,
      contentAr: { ...base.contentAr, description: "وصف عربي مخصص" },
      contentEn: {
        ...base.contentEn,
        benefits: [
          {
            description: "Description",
            id: "custom-benefit",
            title: "Custom dashboard title"
          },
          { description: "Description", title: "Meeting Accountability" },
          { description: "Description", title: "Progress Reports" },
          { description: "Description", title: "Goal Alignment" }
        ],
        description: "Custom English description"
      }
    };
    const result = migratePublicHomeVisibilityRefinementV1(current);
    const repeated = migratePublicHomeVisibilityRefinementV1(result);
    const resultBenefits = result.contentEn.benefits as Array<Record<string, unknown>>;

    expect(result.contentEn.description).toBe("Custom English description");
    expect(result.contentAr.description).toBe("وصف عربي مخصص");
    expect(resultBenefits[0]).toMatchObject({
      id: "custom-benefit",
      title: "Custom dashboard title"
    });
    expect(repeated.changed).toBe(false);
  });
});
