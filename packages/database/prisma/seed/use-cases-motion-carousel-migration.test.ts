import { describe, expect, it } from "vitest";

import {
  migrateUseCasesFullBleedV2,
  migrateUseCasesMotionCarouselV1,
  useCasesFullBleedMigrationKey,
  useCasesMotionCarouselMigrationKey
} from "./use-cases-motion-carousel-migration.ts";

const ids = [
  "use-case-task-management",
  "use-case-meeting-minutes",
  "use-case-dashboards-reports",
  "use-case-time-tracking",
  "use-case-knowledge-base",
  "use-case-approvals"
];

function state() {
  return {
    config: {
      autoplay: true,
      autoplayIntervalMs: 3500,
      presentation: { preset: "useCasesSlider" },
      seedMigrations: { useCasesSectionV1: true }
    },
    contentAr: {
      featureHighlights: ids.map((id, index) => ({
        id,
        title: [
          "إدارة المهام",
          "محاضر الاجتماعات",
          "اللوحات والتقارير",
          "تتبع الوقت",
          "قاعدة المعرفة",
          "الموافقات"
        ][index]
      }))
    },
    contentEn: {
      featureHighlights: ids.map((id, index) => ({
        id,
        title: [
          "Task Management",
          "Meeting Minutes",
          "Dashboards & Reports",
          "Time Tracking",
          "Knowledge Base",
          "Approvals"
        ][index]
      }))
    },
    key: "feature_listing"
  };
}

describe("Use Cases Motion Carousel seed migration", () => {
  it("upgrades untouched cards with localized controls, actions, and 3000ms autoplay", () => {
    const migrated = migrateUseCasesMotionCarouselV1(state());
    const english = migrated.contentEn.featureHighlights as Array<Record<string, unknown>>;
    const arabic = migrated.contentAr.featureHighlights as Array<Record<string, unknown>>;

    expect(migrated.changed).toBe(true);
    expect(migrated.config).toMatchObject({
      autoplay: true,
      autoplayIntervalMs: 3000,
      seedMigrations: { [useCasesMotionCarouselMigrationKey]: true }
    });
    expect(migrated.contentEn).toMatchObject({
      carouselLabel: "Taskedin use cases",
      nextLabel: "Next use case",
      previousLabel: "Previous use case",
      slideLabel: "Use case"
    });
    expect(migrated.contentAr).toMatchObject({
      carouselLabel: "حالات استخدام Taskedin",
      nextLabel: "حالة الاستخدام التالية",
      previousLabel: "حالة الاستخدام السابقة",
      slideLabel: "حالة"
    });
    expect(english.map(({ actionLabel }) => actionLabel)).toEqual(
      Array.from({ length: 6 }, () => "Learn more →")
    );
    expect(arabic.map(({ actionLabel }) => actionLabel)).toEqual(
      Array.from({ length: 6 }, () => "اعرف المزيد ←")
    );
    expect(english.map(({ actionLink }) => actionLink)).toEqual([
      "/features/task-execution-tracking",
      "/features/meeting-minutes",
      "/features/smart-dashboards",
      "/features/time-tracking",
      "/features/knowledge-base",
      "/features/approvals"
    ]);
  });

  it("preserves custom collections and custom autoplay while completing the marker", () => {
    const current = state();
    current.config.autoplayIntervalMs = 5000;
    current.contentEn.featureHighlights = [{ id: "custom", title: "Custom use case" }];
    current.contentAr.featureHighlights = [{ id: "custom", title: "حالة مخصصة" }];

    const migrated = migrateUseCasesMotionCarouselV1(current);

    expect(migrated.changed).toBe(true);
    expect(migrated.config.autoplayIntervalMs).toBe(5000);
    expect(migrated.contentEn).toEqual(current.contentEn);
    expect(migrated.contentAr).toEqual(current.contentAr);
  });

  it("preserves existing card destinations and labels", () => {
    const current = state();
    const english = current.contentEn.featureHighlights[0] as Record<string, unknown>;
    const arabic = current.contentAr.featureHighlights[0] as Record<string, unknown>;
    english.actionLabel = "View workflow";
    english.actionLink = "/custom-use-case";
    arabic.actionLabel = "عرض سير العمل";
    arabic.actionLink = "/custom-use-case";

    const migrated = migrateUseCasesMotionCarouselV1(current);
    const migratedEnglish = migrated.contentEn.featureHighlights as Array<Record<string, unknown>>;
    const migratedArabic = migrated.contentAr.featureHighlights as Array<Record<string, unknown>>;

    expect(migratedEnglish[0]).toMatchObject({
      actionLabel: "View workflow",
      actionLink: "/custom-use-case"
    });
    expect(migratedArabic[0]).toMatchObject({
      actionLabel: "عرض سير العمل",
      actionLink: "/custom-use-case"
    });
  });

  it("is idempotent after the migration marker is stored", () => {
    const migrated = migrateUseCasesMotionCarouselV1(state());
    expect(migrateUseCasesMotionCarouselV1(migrated).changed).toBe(false);
  });
});

describe("Use Cases full-bleed seed migration", () => {
  it("adds the section action and updates only the prior seeded card labels", () => {
    const current = migrateUseCasesMotionCarouselV1(state());
    const migrated = migrateUseCasesFullBleedV2(current);
    const english = migrated.contentEn.featureHighlights as Array<Record<string, unknown>>;
    const arabic = migrated.contentAr.featureHighlights as Array<Record<string, unknown>>;

    expect(migrated.changed).toBe(true);
    expect(migrated.config).toMatchObject({
      primaryCtaLink: "/features",
      seedMigrations: { [useCasesFullBleedMigrationKey]: true }
    });
    expect(migrated.contentEn.primaryCtaLabel).toBe("See all →");
    expect(migrated.contentAr.primaryCtaLabel).toBe("عرض الكل ←");
    expect(english.map(({ actionLabel }) => actionLabel)).toEqual(
      Array.from({ length: 6 }, () => "Get started →")
    );
    expect(arabic.map(({ actionLabel }) => actionLabel)).toEqual(
      Array.from({ length: 6 }, () => "ابدأ الآن ←")
    );
  });

  it("preserves customized actions, destinations, and card collections", () => {
    const current = migrateUseCasesMotionCarouselV1(state());
    current.config.primaryCtaLink = "/custom-overview";
    current.contentEn.primaryCtaLabel = "View every workflow";
    current.contentAr.primaryCtaLabel = "عرض كل المسارات";
    const english = current.contentEn.featureHighlights as Array<Record<string, unknown>>;
    const arabic = current.contentAr.featureHighlights as Array<Record<string, unknown>>;
    const firstEnglish = english[0]!;
    const firstArabic = arabic[0]!;
    firstEnglish.actionLabel = "Open workflow";
    firstArabic.actionLabel = "افتح المسار";

    const migrated = migrateUseCasesFullBleedV2(current);
    const migratedEnglish = migrated.contentEn.featureHighlights as Array<Record<string, unknown>>;
    const migratedArabic = migrated.contentAr.featureHighlights as Array<Record<string, unknown>>;

    expect(migrated.config.primaryCtaLink).toBe("/custom-overview");
    expect(migrated.contentEn.primaryCtaLabel).toBe("View every workflow");
    expect(migrated.contentAr.primaryCtaLabel).toBe("عرض كل المسارات");
    expect(migratedEnglish[0]?.actionLabel).toBe("Open workflow");
    expect(migratedArabic[0]?.actionLabel).toBe("افتح المسار");

    const custom = state();
    custom.contentEn.featureHighlights = [{ id: "custom", title: "Custom use case" }];
    custom.contentAr.featureHighlights = [{ id: "custom", title: "حالة مخصصة" }];
    expect(migrateUseCasesFullBleedV2(custom).contentEn).toEqual(custom.contentEn);
  });

  it("is idempotent after the full-bleed marker is stored", () => {
    const migrated = migrateUseCasesFullBleedV2(migrateUseCasesMotionCarouselV1(state()));
    expect(migrateUseCasesFullBleedV2(migrated).changed).toBe(false);
  });
});
