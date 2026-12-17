import { describe, expect, it } from "vitest";
import type { PublicHomeBatch1WidgetState } from "./public-home-batch-1-migration.ts";

import {
  migratePublicHomeUseCaseBannersV4,
  publicHomeUseCaseBannerMigrationKey
} from "./public-home-use-case-banner-migration.ts";

const mediaIds = Object.fromEntries(
  Array.from({ length: 6 }, (_, index) => [
    `home-use-case-card-${index + 1}`,
    `new-use-case-${index + 1}`
  ])
);

function state(preset = "useCasesSlider"): PublicHomeBatch1WidgetState {
  const featureHighlights = [
    { id: "use-case-task-management", mediaId: "old-use-case-1" },
    { id: "use-case-meeting-minutes", mediaId: "editor-media" },
    { id: "use-case-dashboards-reports", mediaId: "old-use-case-5" },
    { id: "use-case-time-tracking", mediaId: "" },
    { id: "use-case-knowledge-base", mediaId: "old-use-case-3" },
    { id: "use-case-approvals", mediaId: "old-use-case-6" }
  ];
  return {
    config: { presentation: { preset, widgetKey: "feature_listing" } },
    contentAr: { featureHighlights: structuredClone(featureHighlights) },
    contentEn: { featureHighlights: structuredClone(featureHighlights) },
    key: "feature_listing"
  };
}

describe("migratePublicHomeUseCaseBannersV4", () => {
  it("replaces only recognized seed banners and preserves editor-selected or cleared media", () => {
    const migrated = migratePublicHomeUseCaseBannersV4(
      state(),
      mediaIds,
      new Set(["old-use-case-1", "old-use-case-3", "old-use-case-5", "old-use-case-6"])
    );

    expect(migrated.changed).toBe(true);
    expect(
      (migrated.contentEn.featureHighlights as Array<{ mediaId: string }>).map(
        ({ mediaId }) => mediaId
      )
    ).toEqual([
      "new-use-case-1",
      "editor-media",
      "new-use-case-5",
      "",
      "new-use-case-3",
      "new-use-case-6"
    ]);
    expect(migrated.contentAr).toEqual(migrated.contentEn);
    expect(migrated.config.seedMigrations).toMatchObject({
      [publicHomeUseCaseBannerMigrationKey]: true
    });
  });

  it("leaves unrelated presets untouched and retries when a banner role is unavailable", () => {
    expect(
      migratePublicHomeUseCaseBannersV4(
        state("capabilityColumns"),
        mediaIds,
        new Set(["old-use-case-1"])
      ).changed
    ).toBe(false);
    const unavailable = migratePublicHomeUseCaseBannersV4(state(), {}, new Set(["old-use-case-1"]));
    expect(unavailable.changed).toBe(false);
    expect(unavailable.config).not.toHaveProperty("seedMigrations");
  });

  it("is idempotent after its migration marker is present", () => {
    const current = state();
    current.config.seedMigrations = { [publicHomeUseCaseBannerMigrationKey]: true };

    expect(
      migratePublicHomeUseCaseBannersV4(current, mediaIds, new Set(["old-use-case-1"])).changed
    ).toBe(false);
  });
});
