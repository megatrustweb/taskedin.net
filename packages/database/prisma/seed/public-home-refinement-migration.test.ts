import { describe, expect, it } from "vitest";
import type { PublicHomeBatch1WidgetState } from "./public-home-batch-1-migration.ts";

import {
  migratePublicHomeRefinementV2,
  publicHomeMobileShowcaseMigrationKey,
  publicHomeRefinementMigrationKey
} from "./public-home-refinement-migration.ts";

const mediaIds = {
  "home-mobile-showcase": "mobile-showcase-new",
  "home-showcase-card-1": "feature-new-1",
  "home-showcase-card-2": "feature-new-2",
  "home-showcase-card-3": "feature-new-3",
  "home-showcase-card-4": "feature-new-4",
  "home-showcase-card-5": "feature-new-5",
  "home-showcase-card-6": "feature-new-6",
  "home-showcase-card-7": "feature-new-7",
  "home-showcase-card-8": "feature-new-8",
  "home-use-case-card-1": "use-case-new-1",
  "home-use-case-card-2": "use-case-new-2",
  "home-use-case-card-3": "use-case-new-3",
  "home-use-case-card-4": "use-case-new-4",
  "home-use-case-card-5": "use-case-new-5",
  "home-use-case-card-6": "use-case-new-6"
};

const legacyMediaIds = new Set(["feature-old-1", "mobile-showcase-old", "shared-use-case-old"]);

function state(
  key: string,
  preset: string,
  contentEn: Record<string, unknown>,
  contentAr: Record<string, unknown>,
  config: Record<string, unknown> = {}
): PublicHomeBatch1WidgetState {
  return {
    config: {
      ...config,
      presentation: {
        ...((config.presentation as Record<string, unknown> | undefined) ?? {}),
        preset,
        widgetKey: key
      }
    },
    contentAr,
    contentEn,
    key
  } as PublicHomeBatch1WidgetState;
}

describe("migratePublicHomeRefinementV2", () => {
  it.each(["showcaseSlider", "featuresWheelV2"])(
    "replaces only legacy feature media while preserving editor-selected media for %s",
    (preset) => {
      const migrated = migratePublicHomeRefinementV2(
        state(
          "cards_grid",
          preset,
          {
            cards_grid: [
              { id: "showcase-ai-assistance", imageMediaId: "feature-old-1" },
              { id: "showcase-workflow-automation", imageMediaId: "editor-media" },
              { id: "showcase-task-management", imageMediaId: "" }
            ]
          },
          {
            cards_grid: [
              { id: "showcase-ai-assistance", imageMediaId: "feature-old-1" },
              { id: "showcase-workflow-automation", imageMediaId: "editor-media" },
              { id: "showcase-task-management", imageMediaId: "" }
            ]
          }
        ),
        mediaIds,
        legacyMediaIds
      );

      expect(migrated.changed).toBe(true);
      expect(migrated.contentEn.cards_grid).toEqual([
        { id: "showcase-ai-assistance", imageMediaId: "feature-new-1" },
        { id: "showcase-workflow-automation", imageMediaId: "editor-media" },
        { id: "showcase-task-management", imageMediaId: "" }
      ]);
      expect(migrated.contentAr.cards_grid).toEqual(migrated.contentEn.cards_grid);
      expect(migrated.config.seedMigrations).toMatchObject({
        [publicHomeRefinementMigrationKey]: true
      });
    }
  );

  it("upgrades known Use Case seed copy and assigns related media without replacing custom fields", () => {
    const migrated = migratePublicHomeRefinementV2(
      state(
        "feature_listing",
        "useCasesSlider",
        {
          featureHighlights: [
            {
              customField: "keep-me",
              description:
                "Every task has an owner, deadline and status - visible to the whole team.",
              heading: "Assign, Track and Execute with Clarity",
              id: "use-case-task-management",
              mediaId: "shared-use-case-old",
              title: "Task Management",
              tone: "teal"
            }
          ]
        },
        {
          featureHighlights: [
            {
              customField: "احتفظ بي",
              description: "لكل مهمة مسؤول وموعد وحالة واضحة للفريق.",
              heading: "أسند وتابع ونفّذ بوضوح",
              id: "use-case-task-management",
              mediaId: "shared-use-case-old",
              title: "إدارة المهام",
              tone: "editor-tone"
            }
          ]
        }
      ),
      mediaIds,
      legacyMediaIds
    );

    expect(migrated.contentEn.featureHighlights).toEqual([
      expect.objectContaining({
        customField: "keep-me",
        heading: "Coordinate Cross-Team Delivery Without Status Chasing",
        mediaId: "use-case-new-1",
        title: "Project Delivery",
        tone: "purple"
      })
    ]);
    expect(migrated.contentAr.featureHighlights).toEqual([
      expect.objectContaining({
        customField: "احتفظ بي",
        heading: "نسّق تسليم المشاريع بين الفرق دون مطاردة تحديثات الحالة",
        mediaId: "use-case-new-1",
        title: "تسليم المشاريع",
        tone: "editor-tone"
      })
    ]);
  });

  it("preserves intentionally cleared Use Case copy and media in both languages", () => {
    const cleared = {
      actionLabel: "",
      description: "",
      heading: "",
      id: "use-case-task-management",
      mediaId: "",
      title: "",
      tone: ""
    };
    const migrated = migratePublicHomeRefinementV2(
      state(
        "feature_listing",
        "useCasesSlider",
        { featureHighlights: [cleared] },
        { featureHighlights: [cleared] }
      ),
      mediaIds,
      legacyMediaIds
    );

    expect(migrated.contentEn.featureHighlights).toEqual([cleared]);
    expect(migrated.contentAr.featureHighlights).toEqual([cleared]);
  });

  it("exchanges known section backgrounds and adds the managed Integrations primary action", () => {
    const integrations = migratePublicHomeRefinementV2(
      state(
        "logo_grid",
        "integrationsOrbit",
        { title: "Connected integrations" },
        { title: "تكاملات مترابطة" },
        {
          presentation: { background: "soft", preset: "integrationsOrbit", widgetKey: "logo_grid" }
        }
      ),
      mediaIds,
      legacyMediaIds
    );
    const visibility = migratePublicHomeRefinementV2(
      state(
        "benefits",
        "mediaSplit",
        { title: "Visible results" },
        { title: "نتائج واضحة" },
        {
          presentation: { background: "gradientGlow", preset: "mediaSplit", widgetKey: "benefits" }
        }
      ),
      mediaIds,
      legacyMediaIds
    );

    expect(integrations.config).toMatchObject({
      primaryCtaExternalLinkKey: "free_trial",
      presentation: { background: "gradientGlow" }
    });
    expect(integrations.contentEn).toMatchObject({ primaryCtaLabel: "Start Free Trial" });
    expect(integrations.contentAr).toMatchObject({
      primaryCtaLabel: "ابدأ التجربة المجانية"
    });
    expect(visibility.config).toMatchObject({ presentation: { background: "soft" } });
  });

  it("migrates the mobile showcase to managed store keys without a direct QR destination", () => {
    const migrated = migratePublicHomeRefinementV2(
      state(
        "app_store_links",
        "mobileShowcase",
        { title: "Take Taskedin with you" },
        { title: "اصطحب Taskedin معك" },
        {
          mediaId: "mobile-showcase-old",
          presentation: {
            background: "gradientGlow",
            preset: "mobileShowcase",
            widgetKey: "app_store_links"
          },
          seedMigrations: { publicHomeMobileShowcaseV1: true }
        }
      ),
      mediaIds,
      legacyMediaIds
    );

    expect(migrated.changed).toBe(true);
    expect(migrated.config).toMatchObject({
      appStoreExternalLinkKey: "app_store",
      googlePlayExternalLinkKey: "google_play",
      mediaId: "mobile-showcase-new",
      presentation: { background: "soft" },
      seedMigrations: { [publicHomeMobileShowcaseMigrationKey]: true }
    });
    expect(migrated.config).not.toHaveProperty("qrCodeUrl");
  });

  it("preserves custom and intentionally blank managed store keys while removing legacy QR URLs", () => {
    for (const [appStoreExternalLinkKey, googlePlayExternalLinkKey] of [
      ["custom_apple", "custom_google"],
      ["", ""]
    ]) {
      const migrated = migratePublicHomeRefinementV2(
        state(
          "app_store_links",
          "mobileShowcase",
          {},
          {},
          {
            mediaId: "editor-selected-media",
            presentation: {
              background: "soft",
              preset: "mobileShowcase",
              widgetKey: "app_store_links"
            },
            appStoreExternalLinkKey,
            googlePlayExternalLinkKey,
            qrCodeUrl: "https://legacy.example/download",
            seedMigrations: { publicHomeMobileShowcaseV2: true }
          }
        ),
        mediaIds,
        legacyMediaIds
      );

      expect(migrated.config).toMatchObject({
        appStoreExternalLinkKey,
        googlePlayExternalLinkKey
      });
      expect(migrated.config).not.toHaveProperty("qrCodeUrl");
    }
  });

  it("is unchanged on a second mobile-showcase V3 migration pass", () => {
    const initial = state(
      "app_store_links",
      "mobileShowcase",
      {},
      {},
      { qrCodeUrl: "https://google.com" }
    );
    const first = migratePublicHomeRefinementV2(initial, mediaIds, legacyMediaIds);
    const second = migratePublicHomeRefinementV2(first, mediaIds, legacyMediaIds);

    expect(first.changed).toBe(true);
    expect(second).toEqual({ ...first, changed: false });
  });

  it("leaves the legacy storeDownload preset untouched", () => {
    const current = state(
      "app_store_links",
      "storeDownload",
      {},
      {},
      { qrCodeUrl: "https://example.test/store-download" }
    );

    expect(migratePublicHomeRefinementV2(current, mediaIds, legacyMediaIds)).toEqual({
      ...current,
      changed: false
    });
  });

  it("preserves an Admin-selected or explicitly cleared mobile showcase media value", () => {
    for (const mediaId of ["editor-selected-media", ""]) {
      const migrated = migratePublicHomeRefinementV2(
        state(
          "app_store_links",
          "mobileShowcase",
          {},
          {},
          {
            mediaId,
            presentation: {
              background: "gridDots",
              preset: "mobileShowcase",
              widgetKey: "app_store_links"
            }
          }
        ),
        mediaIds,
        legacyMediaIds
      );

      expect(migrated.config).toMatchObject({
        mediaId,
        presentation: { background: "gridDots" }
      });
    }
  });

  it("leaves unrelated widgets and custom background presets untouched", () => {
    const unrelated = migratePublicHomeRefinementV2(
      state("faq_accordion", "default", { title: "FAQ" }, { title: "الأسئلة" }),
      mediaIds,
      legacyMediaIds
    );
    const custom = migratePublicHomeRefinementV2(
      state(
        "benefits",
        "mediaSplit",
        { title: "Visible results" },
        { title: "نتائج واضحة" },
        { presentation: { background: "gridDots", preset: "mediaSplit", widgetKey: "benefits" } }
      ),
      mediaIds,
      legacyMediaIds
    );

    expect(unrelated.changed).toBe(false);
    expect(custom.config).toMatchObject({ presentation: { background: "gridDots" } });
  });

  it("preserves explicitly cleared backgrounds and Integrations CTA fields", () => {
    const integrations = migratePublicHomeRefinementV2(
      state(
        "logo_grid",
        "integrationsOrbit",
        { primaryCtaLabel: "" },
        { primaryCtaLabel: "" },
        {
          presentation: { background: "", preset: "integrationsOrbit", widgetKey: "logo_grid" },
          primaryCtaExternalLinkKey: ""
        }
      ),
      mediaIds,
      legacyMediaIds
    );
    const visibility = migratePublicHomeRefinementV2(
      state(
        "benefits",
        "mediaSplit",
        {},
        {},
        { presentation: { background: "", preset: "mediaSplit", widgetKey: "benefits" } }
      ),
      mediaIds,
      legacyMediaIds
    );

    expect(integrations.config).toMatchObject({
      primaryCtaExternalLinkKey: "",
      presentation: { background: "" }
    });
    expect(integrations.contentEn).toMatchObject({ primaryCtaLabel: "" });
    expect(integrations.contentAr).toMatchObject({ primaryCtaLabel: "" });
    expect(visibility.config).toMatchObject({ presentation: { background: "" } });
  });
});
