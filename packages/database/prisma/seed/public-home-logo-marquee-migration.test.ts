import { describe, expect, it } from "vitest";

import type { PublicHomeBatch1WidgetState } from "./public-home-batch-1-migration.ts";
import {
  migratePublicHomeLogoMarqueeV2,
  publicHomeLogoMarqueeV2MigrationKey
} from "./public-home-logo-marquee-migration.ts";

function logoState(): PublicHomeBatch1WidgetState {
  return {
    key: "logo_grid",
    config: { presentation: { preset: "default" } },
    contentAr: { logos: [{ label: "علامة" }] },
    contentEn: { logos: [{ label: "Brand" }] }
  };
}

describe("Home logo marquee seed migration", () => {
  it("adds factual bilingual metrics to the default Home logo block", () => {
    const result = migratePublicHomeLogoMarqueeV2(logoState());

    expect(result.changed).toBe(true);
    expect(result.config).toMatchObject({
      seedMigrations: { [publicHomeLogoMarqueeV2MigrationKey]: true }
    });
    expect(result.contentEn.metrics).toEqual([
      { id: "sample-tasks", label: "Sample tasks organized", suffix: "+", value: 12_000 },
      {
        id: "sample-updates",
        label: "Sample activity updates",
        suffix: "+",
        value: 8_500
      },
      {
        id: "sample-reports",
        label: "Sample reports generated",
        suffix: "+",
        value: 3_200
      }
    ]);
    expect(result.contentAr.metricsLabel).toBe("مساحة Taskedin النموذجية بالأرقام");
  });

  it("preserves customized and explicitly cleared metrics", () => {
    const current = logoState();
    current.contentEn.metrics = [{ id: "custom", label: "Custom", value: 7 }];
    current.contentAr.metrics = [];

    const migrated = migratePublicHomeLogoMarqueeV2(current);
    const repeated = migratePublicHomeLogoMarqueeV2(migrated);

    expect(migrated.contentEn.metrics).toEqual(current.contentEn.metrics);
    expect(migrated.contentAr.metrics).toEqual([]);
    expect(repeated.changed).toBe(false);
  });

  it("replaces only the recognized local logo placeholders with fictional identities", () => {
    const current = logoState();
    current.contentEn.logos = Array.from({ length: 10 }, () => ({ label: "BRAND co." }));
    current.contentAr.logos = Array.from({ length: 10 }, (_, index) => ({
      label: `علامة تجريبية ${index + 1}`
    }));

    const result = migratePublicHomeLogoMarqueeV2(current);
    const englishLogos = result.contentEn.logos as Array<Record<string, unknown>>;

    expect(englishLogos).toHaveLength(10);
    expect(englishLogos[0]).toMatchObject({
      iconKey: "aperture",
      id: "veyra-labs",
      label: "Veyra Labs",
      tone: "purple"
    });
    expect(result.contentAr.logos).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: "sahl-studio", label: "سهل ستوديو" })])
    );
  });

  it("does not modify other logo-grid presets", () => {
    const current = logoState();
    current.config = { presentation: { preset: "integrationsOrbit" } };

    expect(migratePublicHomeLogoMarqueeV2(current)).toEqual({ ...current, changed: false });
  });

  it("upgrades the recognized V1 product metrics without replacing custom values", () => {
    const current = logoState();
    current.contentEn.metrics = [
      { id: "core-capabilities", label: "Core capabilities", value: 15 },
      { id: "languages", label: "Interface languages", value: 2 },
      { id: "plans", label: "Flexible plans", value: 3 }
    ];
    current.contentAr.metrics = [
      { id: "core-capabilities", label: "قدرة أساسية", value: 15 },
      { id: "languages", label: "لغتا واجهة", value: 2 },
      { id: "plans", label: "باقات مرنة", value: 3 }
    ];

    const result = migratePublicHomeLogoMarqueeV2(current);

    expect(result.contentEn.metrics).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: "sample-tasks", suffix: "+", value: 12_000 })
      ])
    );
  });
});
