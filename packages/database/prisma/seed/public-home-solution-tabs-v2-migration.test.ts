import { describe, expect, it } from "vitest";

import type { PublicHomeBatch1WidgetState } from "./public-home-batch-1-migration.ts";
import {
  buildPublicHomeSolutionTabs,
  migratePublicHomeSolutionTabsV2,
  publicHomeSolutionTabsV2MigrationKey
} from "./public-home-solution-tabs-v2-migration.ts";

const mediaIds = {
  "home-solution-slide-marketing": "media-marketing",
  "home-solution-slide-operations": "media-operations",
  "home-solution-slide-product": "media-product",
  "home-solution-slide-sales": "media-sales"
};

function legacyState(): PublicHomeBatch1WidgetState {
  return {
    key: "cards_grid",
    config: { presentation: { preset: "solutionTabs" } },
    contentEn: {
      solutions: [
        { tabLabel: "PMO & Ops", title: "Existing title" },
        { tabLabel: "Marketing" },
        { tabLabel: "Sales & Revenue" },
        { tabLabel: "IT & Support" },
        { tabLabel: "Product & Engineering" }
      ]
    },
    contentAr: {
      solutions: [
        { tabLabel: "إدارة المشروعات والعمليات" },
        { tabLabel: "التسويق" },
        { tabLabel: "المبيعات والإيرادات" },
        { tabLabel: "تقنية المعلومات والدعم" },
        { tabLabel: "المنتج والهندسة" }
      ]
    }
  };
}

describe("solution tabs V2 seed migration", () => {
  it("balances titles, descriptions and tags independently for each language", () => {
    for (const locale of ["ar", "en"] as const) {
      const count = (value: unknown) => String(value).trim().split(/\s+/).length;
      const tabs = buildPublicHomeSolutionTabs(locale, mediaIds);
      for (const tab of tabs) {
        expect(count(tab.title)).toBe(count(tabs[0]?.title));
        expect(count(tab.description)).toBe(count(tabs[0]?.description));
        expect(tab.tags).toHaveLength(6);
        expect((tab.tags as string[]).map(count)).toEqual([2, 2, 2, 2, 2, 2]);
      }
    }
  });

  it("upgrades the legacy Home tabs with stable tones and Media Library slides", () => {
    const result = migratePublicHomeSolutionTabsV2(legacyState(), mediaIds);
    const solutions = result.contentEn.solutions as Array<Record<string, unknown>>;

    expect(result.changed).toBe(true);
    expect(result.config).toMatchObject({
      autoplay: true,
      autoplayIntervalMs: 5_000,
      seedMigrations: { [publicHomeSolutionTabsV2MigrationKey]: true }
    });
    expect(solutions).toHaveLength(5);
    expect(solutions[0]).toMatchObject({
      id: "solution-pmo-operations",
      title: "Existing title",
      tone: "teal"
    });
    expect(solutions[1]).toMatchObject({ id: "solution-marketing", tone: "purple" });
    expect(solutions[2]).toMatchObject({ id: "solution-sales-revenue", tone: "blue" });
    expect(solutions[3]).toMatchObject({ id: "solution-it-support", tone: "rose" });
    expect(solutions[4]).toMatchObject({ id: "solution-product-engineering", tone: "green" });
    expect(solutions[0]?.slides).toEqual([
      expect.objectContaining({ mediaId: "media-operations" }),
      expect.objectContaining({ mediaId: "media-product" }),
      expect.objectContaining({ mediaId: "media-sales" })
    ]);
  });

  it("preserves customized collections and completes the one-time migration", () => {
    const current = legacyState();
    current.contentEn.solutions = [{ id: "custom-tab", tabLabel: "Custom" }];
    current.contentAr.solutions = [{ id: "custom-tab", tabLabel: "مخصص" }];

    const migrated = migratePublicHomeSolutionTabsV2(current, mediaIds);
    const repeated = migratePublicHomeSolutionTabsV2(migrated, mediaIds);

    expect(migrated.contentEn.solutions).toEqual(current.contentEn.solutions);
    expect(migrated.contentAr.solutions).toEqual(current.contentAr.solutions);
    expect(repeated.changed).toBe(false);
  });

  it("waits when a required seed asset is unavailable", () => {
    const incompleteMedia = { ...mediaIds, "home-solution-slide-sales": "" };
    const result = migratePublicHomeSolutionTabsV2(legacyState(), incompleteMedia);

    expect(result.changed).toBe(false);
    expect(result.config.seedMigrations).toBeUndefined();
  });
});
