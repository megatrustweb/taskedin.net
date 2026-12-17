import { describe, expect, it } from "vitest";

import {
  planPublicFeatureCatalogueMigration,
  publicFeatureCatalogueV1MigrationKey,
  type PublicFeatureCatalogueMigrationPage
} from "./public-feature-catalogue-migration.ts";

function page(
  id: string,
  slugEn: string,
  keys: string[],
  overrides: Partial<PublicFeatureCatalogueMigrationPage> = {}
): PublicFeatureCatalogueMigrationPage {
  return {
    createdById: null,
    id,
    parentId: "features-parent",
    purpose: "FEATURE_DETAIL",
    slugEn,
    widgets: keys.map((key, ordering) => ({
      config: {},
      key,
      ordering
    })),
    ...overrides
  };
}

const twoWidget = ["feature_detail_hero", "cta_banner"];
const fiveWidget = [
  "feature_detail_hero",
  "problem_solved",
  "how_it_works",
  "benefits",
  "cta_banner"
];
const empty: string[] = [];

describe("Feature catalogue migration planner", () => {
  it("preflights canonical replacement and retired removal for recognized legacy compositions", () => {
    const pages = [
      page("canonical-empty", "goals-responsibilities", empty),
      page("canonical-two", "project-task-management", twoWidget),
      page("canonical-five", "time-tracking", fiveWidget),
      page("retired-empty", "task-execution-tracking", empty),
      page("retired-two", "business-management", twoWidget),
      page("retired-five", "meeting-minutes", fiveWidget)
    ];
    const before = structuredClone(pages);

    expect(
      planPublicFeatureCatalogueMigration({ featuresParentId: "features-parent", pages })
    ).toEqual({
      canonicalPageIdsToReplace: ["canonical-empty", "canonical-two", "canonical-five"],
      conflicts: [],
      markedPageIdsToSkip: [],
      retiredPageIdsToRemove: ["retired-empty", "retired-two", "retired-five"]
    });
    expect(pages).toEqual(before);
  });

  it("skips marked pages and makes the repeated run a no-op", () => {
    const marked = page("marked", "project-task-management", ["feature_detail_hero"], {
      widgets: [
        {
          config: { seedMigrations: { [publicFeatureCatalogueV1MigrationKey]: true } },
          key: "feature_detail_hero",
          ordering: 0
        }
      ]
    });

    expect(
      planPublicFeatureCatalogueMigration({
        featuresParentId: "features-parent",
        pages: [marked]
      })
    ).toEqual({
      canonicalPageIdsToReplace: [],
      conflicts: [],
      markedPageIdsToSkip: ["marked"],
      retiredPageIdsToRemove: []
    });
  });

  it("reports ownership, composition, duplicate, and missing-parent conflicts before writes", () => {
    const plan = planPublicFeatureCatalogueMigration({
      featuresParentId: "features-parent",
      pages: [
        page("admin", "custom-interface", twoWidget, { createdById: "admin-user" }),
        page("customized", "goals-responsibilities", ["feature_detail_hero", "rich_text"]),
        page("duplicate-a", "smart-dashboards", twoWidget),
        page("duplicate-b", "smart-dashboards", twoWidget)
      ]
    });
    expect(plan.canonicalPageIdsToReplace).toEqual([]);
    expect(plan.retiredPageIdsToRemove).toEqual([]);
    expect(plan.conflicts.map((conflict) => conflict.reason)).toEqual([
      "admin-owned-legacy-page",
      "unrecognized-legacy-composition",
      "duplicate-legacy-slug",
      "duplicate-legacy-slug"
    ]);

    expect(
      planPublicFeatureCatalogueMigration({ featuresParentId: null, pages: [] }).conflicts
    ).toEqual([{ pageId: null, reason: "missing-features-parent", slugEn: null }]);
  });

  it("ignores unrelated parents, purposes, and slugs", () => {
    const plan = planPublicFeatureCatalogueMigration({
      featuresParentId: "features-parent",
      pages: [
        page("other-parent", "business-management", twoWidget, { parentId: "other" }),
        page("other-purpose", "custom-interface", twoWidget, { purpose: "STANDARD" }),
        page("custom-route", "admin-created-feature", twoWidget)
      ]
    });
    expect(plan).toEqual({
      canonicalPageIdsToReplace: [],
      conflicts: [],
      markedPageIdsToSkip: [],
      retiredPageIdsToRemove: []
    });
  });
});
