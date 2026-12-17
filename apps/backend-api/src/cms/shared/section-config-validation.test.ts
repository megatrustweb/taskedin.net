import { BadRequestException } from "@nestjs/common";
import { describe, expect, it } from "vitest";

import { normalizeSectionConfig } from "./section-config-validation.js";

describe("normalizeSectionConfig", () => {
  it("keeps the Card Directory display flags strictly boolean", () => {
    const normalize = (showCardTitle: unknown) =>
      normalizeSectionConfig("feature_listing", {
        presentation: { widgetKey: "feature_listing", preset: "featuresIndexGrid" },
        showCardTitle,
        showCardIcon: true,
        showCardDescription: false
      });
    expect(normalize(false)).toMatchObject({
      showCardTitle: false,
      showCardIcon: true,
      showCardDescription: false
    });
    for (const value of ["false", null, 1, []])
      expect(() => normalize(value)).toThrow(BadRequestException);
  });

  it("accepts ordered or automatic Feature category filters and rejects duplicate or malformed values", () => {
    const normalize = (filterCategoryIds: unknown) =>
      normalizeSectionConfig("feature_listing", {
        presentation: { widgetKey: "feature_listing", preset: "featuresIndexGrid" },
        filterCategoryIds
      });
    expect(normalize([])).toMatchObject({ filterCategoryIds: [] });
    expect(normalize(["team", "work"])).toMatchObject({ filterCategoryIds: ["team", "work"] });
    for (const value of [["team", "team"], ["<a>"], [true], "team", [null]]) {
      expect(() => normalize(value)).toThrow(BadRequestException);
    }
  });

  it("normalizes strict Feature Detail settings and managed Hero CTAs", () => {
    expect(
      normalizeSectionConfig("feature_detail_hero", {
        presentation: {
          widgetKey: "feature_detail_hero",
          preset: "featureDetailHero"
        },
        featureDetail: { mediaId: "feature-board" },
        primaryCtaPageId: "free-trial-page",
        secondaryCtaExternalLinkKey: "pricing"
      })
    ).toMatchObject({
      featureDetail: { mediaId: "feature-board" },
      primaryCtaPageId: "free-trial-page",
      secondaryCtaExternalLinkKey: "pricing"
    });
  });

  it("requires exactly four unique related Feature Pages", () => {
    const config = (ids: string[]) => ({
      presentation: {
        widgetKey: "feature_listing",
        preset: "featureDetailRelated"
      },
      featureDetail: { relatedFeaturePageIds: ids }
    });

    expect(
      normalizeSectionConfig("feature_listing", config(["one", "two", "three", "four"]))
    ).toMatchObject({ featureDetail: { relatedFeaturePageIds: ["one", "two", "three", "four"] } });
    expect(() =>
      normalizeSectionConfig("feature_listing", config(["one", "two", "three"]))
    ).toThrow(BadRequestException);
    expect(() =>
      normalizeSectionConfig("feature_listing", config(["one", "one", "three", "four"]))
    ).toThrow(BadRequestException);
  });

  it("rejects unknown Feature Detail settings and mixed CTA destinations", () => {
    const base = {
      presentation: {
        widgetKey: "feature_detail_hero",
        preset: "featureDetailHero"
      }
    };

    expect(() =>
      normalizeSectionConfig("feature_detail_hero", {
        ...base,
        featureDetail: { unknown: true }
      })
    ).toThrow(BadRequestException);
    expect(() =>
      normalizeSectionConfig("feature_detail_hero", {
        ...base,
        featureDetail: {},
        primaryCtaPageId: "free-trial-page",
        primaryCtaLink: "/free-trial"
      })
    ).toThrow(BadRequestException);
  });

  it("normalizes the bounded Features Wheel V2 configuration", () => {
    expect(
      normalizeSectionConfig("cards_grid", {
        presentation: {
          widgetKey: "cards_grid",
          preset: "featuresWheelV2"
        },
        initialCardIndex: 24,
        showTerminalCard: false
      })
    ).toMatchObject({
      initialCardIndex: 24,
      showTerminalCard: false,
      presentation: {
        widgetKey: "cards_grid",
        preset: "featuresWheelV2"
      }
    });
  });

  it("rejects the retired Features Wheel V3 configuration", () => {
    try {
      normalizeSectionConfig("cards_grid", {
        presentation: {
          widgetKey: "cards_grid",
          preset: "featuresWheelV3"
        }
      });
      throw new Error("Expected presentation validation to fail.");
    } catch (error) {
      expect(error).toMatchObject({
        response: expect.objectContaining({
          code: "SECTION_CONFIG_VALIDATION_FAILED",
          issues: expect.arrayContaining([
            { code: "INVALID_CHOICE", path: "config.presentation.preset" }
          ])
        })
      });
    }
  });

  it("normalizes managed store keys and removes the legacy mobile-showcase QR URL", () => {
    const normalized = normalizeSectionConfig("app_store_links", {
      presentation: {
        widgetKey: "app_store_links",
        preset: "mobileShowcase"
      },
      mediaId: "media-mobile",
      appStoreBadgeMediaId: "media-apple",
      googlePlayBadgeMediaId: "media-google",
      appStoreExternalLinkKey: "app_store",
      googlePlayExternalLinkKey: "google_play",
      qrCodeUrl: "https://attacker.example",
      seedMigrations: { mobileShowcaseV3: true }
    });

    expect(normalized).toMatchObject({
      mediaId: "media-mobile",
      appStoreBadgeMediaId: "media-apple",
      googlePlayBadgeMediaId: "media-google",
      appStoreExternalLinkKey: "app_store",
      googlePlayExternalLinkKey: "google_play",
      seedMigrations: { mobileShowcaseV3: true },
      presentation: {
        widgetKey: "app_store_links",
        preset: "mobileShowcase"
      }
    });
    expect(normalized).not.toHaveProperty("qrCodeUrl");
  });

  it("rejects malformed or incomplete mobile-showcase routing keys", () => {
    expect(() =>
      normalizeSectionConfig("app_store_links", {
        presentation: {
          widgetKey: "app_store_links",
          preset: "mobileShowcase"
        },
        appStoreExternalLinkKey: "App Store",
        googlePlayExternalLinkKey: "google_play"
      })
    ).toThrow(BadRequestException);

    expect(() =>
      normalizeSectionConfig("app_store_links", {
        presentation: {
          widgetKey: "app_store_links",
          preset: "mobileShowcase"
        },
        appStoreExternalLinkKey: "app_store"
      })
    ).toThrow(BadRequestException);
  });

  it("preserves the existing store-download configuration behavior", () => {
    const normalized = normalizeSectionConfig("app_store_links", {
      presentation: {
        widgetKey: "app_store_links",
        preset: "storeDownload"
      },
      qrCodeUrl: "https://example.com/store-download",
      customDisplayOption: "kept"
    });

    expect(normalized).toMatchObject({
      qrCodeUrl: "https://example.com/store-download",
      customDisplayOption: "kept",
      presentation: {
        widgetKey: "app_store_links",
        preset: "storeDownload"
      }
    });
  });
});
