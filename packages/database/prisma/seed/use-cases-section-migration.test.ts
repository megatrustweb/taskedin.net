import { describe, expect, it } from "vitest";

import {
  migrateUseCasesSectionV1,
  useCasesSectionMigrationKey
} from "./use-cases-section-migration.ts";

describe("migrateUseCasesSectionV1", () => {
  it("separates the legacy feature slider into the Use Cases presentation", () => {
    const migrated = migrateUseCasesSectionV1({
      config: {
        presentation: {
          widgetKey: "feature_listing",
          preset: "featureSlider",
          alignment: "center"
        }
      },
      contentAr: { eyebrow: "مميزاتنا", title: "عنوان محفوظ" },
      contentEn: { eyebrow: "OUR FEATURES", title: "Saved title" }
    });

    expect(migrated.changed).toBe(true);
    expect(migrated.config).toMatchObject({
      presentation: {
        widgetKey: "feature_listing",
        preset: "useCasesSlider",
        alignment: "center"
      },
      seedMigrations: { [useCasesSectionMigrationKey]: true }
    });
    expect(migrated.contentAr).toEqual({ eyebrow: "حالات الاستخدام", title: "عنوان محفوظ" });
    expect(migrated.contentEn).toEqual({ eyebrow: "USE CASES", title: "Saved title" });
  });

  it("preserves independently managed bilingual labels and all other CMS content", () => {
    const migrated = migrateUseCasesSectionV1({
      config: {
        autoplay: false,
        presentation: { widgetKey: "feature_listing", preset: "featureSlider" }
      },
      contentAr: { eyebrow: "سيناريوهات العملاء", description: "وصف مخصص" },
      contentEn: { eyebrow: "Customer workflows", description: "Custom description" }
    });

    expect(migrated.config.autoplay).toBe(false);
    expect(migrated.contentAr).toEqual({
      eyebrow: "سيناريوهات العملاء",
      description: "وصف مخصص"
    });
    expect(migrated.contentEn).toEqual({
      eyebrow: "Customer workflows",
      description: "Custom description"
    });
  });

  it("is idempotent after its migration marker is stored", () => {
    const input = {
      config: {
        presentation: { widgetKey: "feature_listing", preset: "useCasesSlider" },
        seedMigrations: { [useCasesSectionMigrationKey]: true }
      },
      contentAr: { eyebrow: "حالات الاستخدام" },
      contentEn: { eyebrow: "USE CASES" }
    };

    expect(migrateUseCasesSectionV1(input)).toEqual({ changed: false, ...input });
  });
});
