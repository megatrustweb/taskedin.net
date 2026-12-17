import { describe, expect, it } from "vitest";

import {
  migratePublicHomeFeatureMediaV1,
  publicHomeFeatureMediaMigrationKey
} from "./public-home-feature-media-migration.ts";

const mediaIds = Object.fromEntries(
  Array.from({ length: 8 }, (_, index) => [`home-showcase-card-${index + 1}`, `media-${index + 1}`])
);

function state(preset = "showcaseSlider") {
  const cards = [
    "showcase-ai-assistance",
    "showcase-workflow-automation",
    "showcase-task-management",
    "showcase-meeting-decisions",
    "showcase-smart-dashboards",
    "showcase-performance-reports",
    "showcase-time-tracking",
    "showcase-approvals"
  ].map((id, index) => ({
    id,
    title: `Feature ${index + 1}`,
    ...(index === 1 ? { imageMediaId: "editor-media" } : {})
  }));
  return {
    config: { presentation: { preset, widgetKey: "cards_grid" } },
    contentAr: { cards_grid: structuredClone(cards) },
    contentEn: { cards_grid: structuredClone(cards) },
    key: "cards_grid"
  };
}

describe("migratePublicHomeFeatureMediaV1", () => {
  it.each(["showcaseSlider", "featuresWheelV2"])(
    "fills missing approved media without replacing editor media for %s",
    (preset) => {
      const migrated = migratePublicHomeFeatureMediaV1(state(preset), mediaIds);
      const cards = migrated.contentEn.cards_grid as Array<{
        id: string;
        imageMediaId?: string;
      }>;

      expect(migrated.changed).toBe(true);
      expect(cards.map((card) => card.imageMediaId)).toEqual([
        "media-1",
        "editor-media",
        "media-3",
        "media-4",
        "media-5",
        "media-6",
        "media-7",
        "media-8"
      ]);
      expect(migrated.contentAr.cards_grid).toEqual(migrated.contentEn.cards_grid);
      expect(migrated.config.seedMigrations).toMatchObject({
        [publicHomeFeatureMediaMigrationKey]: true
      });
    }
  );

  it("leaves unrelated presets untouched and retries when media is unavailable", () => {
    expect(migratePublicHomeFeatureMediaV1(state("solutionTabs"), mediaIds).changed).toBe(false);
    const missingMedia = migratePublicHomeFeatureMediaV1(state(), {});
    expect(missingMedia.changed).toBe(false);
    expect(missingMedia.config).not.toHaveProperty("seedMigrations");
  });
});
