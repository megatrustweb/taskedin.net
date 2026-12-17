import { describe, expect, it } from "vitest";

import {
  migratePublicHomeFeatureLinksV1,
  publicHomeFeatureLinksV1MigrationKey
} from "./public-home-feature-links-migration.ts";

const state = {
  key: "feature_listing",
  contentEn: {
    featureHighlights: [
      {
        id: "use-case-task-management",
        actionLink: "/features/task-execution-tracking",
        heading: "Seed item"
      },
      {
        id: "use-case-knowledge-base",
        actionLink: "/features/custom-admin-destination",
        heading: "Admin-customized item"
      }
    ]
  },
  contentAr: {
    featureHighlights: [
      {
        id: "use-case-task-management",
        actionLink: "/features/task-execution-tracking",
        heading: "عنصر البذرة"
      },
      {
        id: "use-case-knowledge-base",
        actionLink: "/features/custom-admin-destination",
        heading: "عنصر مخصص"
      }
    ]
  },
  config: { presentation: { preset: "useCasesSlider", widgetKey: "feature_listing" } }
};

describe("Home feature-link migration", () => {
  it("changes only recognized item-and-destination pairs and adds the version marker", () => {
    const migrated = migratePublicHomeFeatureLinksV1(state);
    expect(migrated.changed).toBe(true);
    expect(
      (migrated.contentEn.featureHighlights as Array<{ actionLink: string }>).map(
        (item) => item.actionLink
      )
    ).toEqual(["/features/project-task-management", "/features/custom-admin-destination"]);
    expect(
      (migrated.contentAr.featureHighlights as Array<{ actionLink: string }>).map(
        (item) => item.actionLink
      )
    ).toEqual(["/features/project-task-management", "/features/custom-admin-destination"]);
    expect(migrated.config).toMatchObject({
      seedMigrations: { [publicHomeFeatureLinksV1MigrationKey]: true }
    });
  });

  it("is a no-op for unrelated presets and on the second run", () => {
    const unrelatedState = {
      ...state,
      config: { presentation: { preset: "capabilityColumns", widgetKey: "cards_grid" } }
    };
    const unrelated = migratePublicHomeFeatureLinksV1(unrelatedState);
    expect(unrelated.changed).toBe(false);
    expect(unrelated).toMatchObject(unrelatedState);

    const first = migratePublicHomeFeatureLinksV1(state);
    const second = migratePublicHomeFeatureLinksV1(first);
    expect(second.changed).toBe(false);
    expect(second.contentAr).toEqual(first.contentAr);
    expect(second.contentEn).toEqual(first.contentEn);
    expect(second.config).toEqual(first.config);
  });
});
