import { describe, expect, it } from "vitest";

import {
  migrateShowcaseSliderV2,
  showcaseContentMigrationKey
} from "./showcase-slider-migration.ts";

const legacyIds = [
  "showcase-ai-products",
  "showcase-workflows",
  "showcase-sidekick",
  "showcase-vibe",
  "showcase-agents",
  "showcase-analytics",
  "showcase-crm",
  "showcase-dev"
] as const;

const legacyTitles = {
  ar: [
    "منتجات مدعومة بالذكاء الاصطناعي",
    "تدفقات العمل",
    "المساعد الذكي",
    "بناء الحلول",
    "الوكلاء الأذكياء",
    "تحليلات الأداء",
    "إدارة علاقات العملاء",
    "إدارة التطوير"
  ],
  en: [
    "AI-powered products",
    "monday workflows",
    "monday sidekick",
    "monday vibe",
    "monday agents",
    "Monday Analytics",
    "Monday Sales CRM",
    "Monday Dev"
  ]
} as const;

function legacyCards(language: keyof typeof legacyTitles) {
  return legacyIds.map((id, index) => ({
    description: `${language}-legacy-${index}`,
    iconMediaId: `icon-${index}`,
    id,
    ...(index < 5 ? { imageMediaId: `image-${index}` } : {}),
    link: `/features/${index}`,
    title: legacyTitles[language][index]
  }));
}

describe("migrateShowcaseSliderV2", () => {
  it("replaces only the exact bilingual legacy showcase fingerprint once", () => {
    const result = migrateShowcaseSliderV2({
      config: {
        seedMigrations: { showcaseAutoplayV3: true, showcaseSliderV2: true }
      },
      contentAr: { cards_grid: legacyCards("ar"), title: "عنوان القسم" },
      contentEn: { cards_grid: legacyCards("en"), title: "Section title" },
      defaultIconMediaId: "brand-mark"
    });

    expect(result.changed).toBe(true);
    expect(result.config.seedMigrations).toMatchObject({ [showcaseContentMigrationKey]: true });
    expect(
      (result.contentEn.cards_grid as Array<Record<string, unknown>>).map(({ id, title }) => [
        id,
        title
      ])
    ).toEqual([
      ["showcase-ai-assistance", "AI Work Assistance"],
      ["showcase-workflow-automation", "Workflow Automation"],
      ["showcase-task-management", "Task Management"],
      ["showcase-meeting-decisions", "Meeting Minutes & Decisions"],
      ["showcase-smart-dashboards", "Smart Dashboards"],
      ["showcase-performance-reports", "Performance Reports"],
      ["showcase-time-tracking", "Time Tracking"],
      ["showcase-approvals", "Approvals"]
    ]);
    expect(result.contentEn.title).toBe("Section title");
    expect(result.contentAr.title).toBe("عنوان القسم");
    expect((result.contentEn.cards_grid as Array<Record<string, unknown>>)[0]).toMatchObject({
      iconMediaId: "icon-0",
      imageMediaId: "image-0",
      link: "/features/0"
    });

    const repeated = migrateShowcaseSliderV2({
      config: result.config,
      contentAr: result.contentAr,
      contentEn: result.contentEn,
      defaultIconMediaId: "brand-mark"
    });
    expect(repeated.changed).toBe(false);
  });

  it("preserves editor-authored showcase content and leaves the V4 marker absent", () => {
    const input = {
      config: {
        seedMigrations: { showcaseAutoplayV3: true, showcaseSliderV2: true }
      },
      contentAr: { cards_grid: legacyCards("ar") },
      contentEn: {
        cards_grid: legacyCards("en").map((card, index) =>
          index === 0 ? { ...card, title: "Custom authored title" } : card
        )
      },
      defaultIconMediaId: "brand-mark"
    };

    const result = migrateShowcaseSliderV2(input);

    expect(result.changed).toBe(false);
    expect(result.config).toEqual(input.config);
    expect(result.contentAr).toEqual(input.contentAr);
    expect(result.contentEn).toEqual(input.contentEn);
    expect(
      (result.config.seedMigrations as Record<string, unknown>)[showcaseContentMigrationKey]
    ).toBe(undefined);
  });

  it("adds only the missing slider contract while preserving managed content", () => {
    const result = migrateShowcaseSliderV2({
      config: {
        customSetting: "keep-me",
        presentation: { preset: "showcaseSlider" }
      },
      contentAr: {
        cards_grid: [{ description: "وصف مخصص", title: "عنوان مخصص" }],
        title: "عنوان القسم المخصص"
      },
      contentEn: {
        cards_grid: [
          {
            description: "Custom description",
            imageMediaId: "custom-image",
            title: "Custom title"
          }
        ],
        title: "Custom section title"
      },
      defaultIconMediaId: "brand-mark"
    });

    expect(result.changed).toBe(true);
    expect(result.config).toMatchObject({
      autoplay: true,
      autoplayIntervalMs: 3500,
      customSetting: "keep-me",
      loop: true,
      primaryCtaLink: "/features",
      seedMigrations: { showcaseAutoplayV3: true, showcaseSliderV2: true },
      showCounter: true,
      showPagination: false
    });
    expect(result.contentEn).toMatchObject({
      primaryCtaLabel: "See All",
      title: "Custom section title",
      cards_grid: [
        {
          description: "Custom description",
          iconMediaId: "brand-mark",
          id: "showcase-ai-products",
          imageMediaId: "custom-image",
          link: "/features",
          title: "Custom title"
        }
      ]
    });
    expect(result.contentAr).toMatchObject({
      primaryCtaLabel: "عرض الكل",
      title: "عنوان القسم المخصص",
      cards_grid: [
        {
          description: "وصف مخصص",
          iconMediaId: "brand-mark",
          id: "showcase-ai-products",
          link: "/features",
          title: "عنوان مخصص"
        }
      ]
    });
  });

  it("never reapplies defaults after the migration marker is saved", () => {
    const input = {
      config: {
        autoplay: false,
        primaryCtaLink: "",
        autoplayIntervalMs: 3500,
        seedMigrations: { showcaseAutoplayV3: true, showcaseSliderV2: true }
      },
      contentAr: { cards_grid: [], primaryCtaLabel: "" },
      contentEn: { cards_grid: [], primaryCtaLabel: "" },
      defaultIconMediaId: "brand-mark"
    };

    const result = migrateShowcaseSliderV2(input);

    expect(result.changed).toBe(false);
    expect(result.config).toEqual(input.config);
    expect(result.contentAr).toEqual(input.contentAr);
    expect(result.contentEn).toEqual(input.contentEn);
  });

  it("upgrades only the legacy interval while preserving a custom managed interval", () => {
    const legacy = migrateShowcaseSliderV2({
      config: {
        autoplayIntervalMs: 4500,
        seedMigrations: { showcaseSliderV2: true }
      },
      contentAr: {},
      contentEn: {},
      defaultIconMediaId: "brand-mark"
    });
    const custom = migrateShowcaseSliderV2({
      config: {
        autoplayIntervalMs: 5000,
        seedMigrations: { showcaseSliderV2: true }
      },
      contentAr: {},
      contentEn: {},
      defaultIconMediaId: "brand-mark"
    });

    expect(legacy.changed).toBe(true);
    expect(legacy.config.autoplayIntervalMs).toBe(3500);
    expect(legacy.config.seedMigrations).toMatchObject({ showcaseAutoplayV3: true });
    expect(custom.changed).toBe(true);
    expect(custom.config.autoplayIntervalMs).toBe(5000);
    expect(custom.config.seedMigrations).toMatchObject({ showcaseAutoplayV3: true });
  });
});
