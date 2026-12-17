import { describe, expect, it } from "vitest";

import type { PublicHomeBatch1WidgetState } from "./public-home-batch-1-migration.ts";
import {
  migratePublicHomeFeaturesV2TerminalV1,
  publicHomeFeaturesV2TerminalAr,
  publicHomeFeaturesV2TerminalEn,
  publicHomeFeaturesV2TerminalMigrationKey
} from "./public-home-features-v2-terminal-migration.ts";

function v2State(): PublicHomeBatch1WidgetState {
  return {
    config: {
      initialCardIndex: 0,
      presentation: { preset: "featuresWheelV2", widgetKey: "cards_grid" }
    },
    contentAr: { cards_grid: [], title: "مميزاتنا" },
    contentEn: { cards_grid: [], title: "Our features" },
    key: "cards_grid"
  };
}

describe("migratePublicHomeFeaturesV2TerminalV1", () => {
  it("keeps the historical persisted marker while adding the bilingual terminal defaults", () => {
    const result = migratePublicHomeFeaturesV2TerminalV1(v2State());

    expect(publicHomeFeaturesV2TerminalMigrationKey).toBe("publicHomeFeaturesV3TerminalV1");
    expect(result.changed).toBe(true);
    expect(result.config).toMatchObject({
      seedMigrations: { [publicHomeFeaturesV2TerminalMigrationKey]: true },
      showTerminalCard: true
    });
    expect(result.contentEn.terminalCard).toEqual(publicHomeFeaturesV2TerminalEn);
    expect(result.contentAr.terminalCard).toEqual(publicHomeFeaturesV2TerminalAr);
  });

  it("preserves custom bilingual copy, destinations, and hidden state, then becomes idempotent", () => {
    const current = v2State();
    current.config.showTerminalCard = false;
    current.contentEn.terminalCard = {
      ctaPageId: "features-page",
      title: "Custom final card"
    };
    current.contentAr.terminalCard = {
      externalLinkKey: "features_external",
      title: "بطاقة أخيرة مخصصة"
    };

    const result = migratePublicHomeFeaturesV2TerminalV1(current);
    const repeated = migratePublicHomeFeaturesV2TerminalV1(result);

    expect(result.config.showTerminalCard).toBe(false);
    expect(result.contentEn.terminalCard).toMatchObject({
      ctaPageId: "features-page",
      title: "Custom final card"
    });
    expect(result.contentAr.terminalCard).toMatchObject({
      externalLinkKey: "features_external",
      title: "بطاقة أخيرة مخصصة"
    });
    expect(result.contentEn.terminalCard).not.toHaveProperty("link");
    expect(result.contentAr.terminalCard).not.toHaveProperty("link");
    expect(repeated).toEqual({ ...result, changed: false });
  });

  it("ignores non-V2 widgets", () => {
    const current = v2State();
    current.config.presentation = { preset: "showcaseSlider", widgetKey: "cards_grid" };

    expect(migratePublicHomeFeaturesV2TerminalV1(current).changed).toBe(false);
  });
});
