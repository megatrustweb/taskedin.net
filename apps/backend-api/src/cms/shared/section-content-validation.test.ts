import { describe, expect, it } from "vitest";

import { normalizeSectionContent } from "./section-content-validation.js";

const v2Config = {
  presentation: {
    widgetKey: "cards_grid",
    preset: "featuresWheelV2"
  }
};

function localizedContent(title: string, terminalPageId = "page-features") {
  return {
    cards_grid: [
      {
        ctaPageId: "page-feature-automation",
        description: `${title} description`,
        iconMediaId: "media-feature-icon",
        id: "workflow-automation",
        imageMediaId: "media-feature-image",
        openInNewTab: false,
        title
      }
    ],
    terminalCard: {
      ctaLabel: `Explore ${title}`,
      ctaPageId: terminalPageId,
      openInNewTab: false,
      title: `All ${title}`,
      wheelLabel: `See ${title}`
    }
  };
}

describe("normalizeSectionContent", () => {
  it("delegates strict Feature Detail content validation before legacy branches", () => {
    const config = {
      presentation: {
        widgetKey: "feature_detail_hero",
        preset: "featureDetailHero"
      },
      featureDetail: {}
    };
    const localizedHero = (language: "ar" | "en", firstId = "free") => ({
      eyebrow: language === "ar" ? "الميزة" : "Feature",
      title: language === "ar" ? "إدارة المهام" : "Task management",
      description: language === "ar" ? "وصف" : "Description",
      primaryCtaLabel: language === "ar" ? "ابدأ" : "Start",
      secondaryCtaLabel: language === "ar" ? "الأسعار" : "Pricing",
      trustItems: [firstId, "card", "ready"].map((id) => ({
        id,
        iconKey: "shield",
        label: `${language}-${id}`
      }))
    });

    expect(
      normalizeSectionContent(
        "feature_detail_hero",
        localizedHero("ar"),
        localizedHero("en"),
        config
      ).contentEn
    ).toMatchObject({ title: "Task management" });
    expect(() =>
      normalizeSectionContent(
        "feature_detail_hero",
        localizedHero("ar"),
        localizedHero("en", "different"),
        config
      )
    ).toThrow(/synchronized/i);
  });

  it("accepts synchronized bilingual Features Wheel V2 cards and terminal card", () => {
    const normalized = normalizeSectionContent(
      "cards_grid",
      localizedContent("الميزات"),
      localizedContent("Features"),
      v2Config
    );

    expect(normalized.contentAr).toMatchObject({
      cards_grid: [expect.objectContaining({ id: "workflow-automation" })],
      terminalCard: expect.objectContaining({ ctaPageId: "page-features" })
    });
    expect(normalized.contentEn).toMatchObject({
      cards_grid: [expect.objectContaining({ id: "workflow-automation" })],
      terminalCard: expect.objectContaining({ ctaPageId: "page-features" })
    });
  });

  it("rejects mismatched Features Wheel V2 terminal-card destinations", () => {
    try {
      normalizeSectionContent(
        "cards_grid",
        localizedContent("الميزات"),
        localizedContent("Features", "page-pricing"),
        v2Config
      );
      throw new Error("Expected synchronized content validation to fail.");
    } catch (error) {
      expect(error).toMatchObject({
        response: expect.objectContaining({
          code: "SECTION_CONTENT_VALIDATION_FAILED",
          issues: [
            {
              code: "LOCALIZED_STRUCTURE_MISMATCH",
              path: "contentAr.terminalCard"
            }
          ]
        })
      });
    }
  });

  it("preserves the repeated English field path for invalid content", () => {
    try {
      normalizeSectionContent(
        "cards_grid",
        localizedContent("الميزات"),
        localizedContent("x".repeat(161)),
        v2Config
      );
      throw new Error("Expected English content validation to fail.");
    } catch (error) {
      expect(error).toMatchObject({
        response: expect.objectContaining({
          code: "SECTION_CONTENT_VALIDATION_FAILED",
          issues: expect.arrayContaining([
            { code: "TOO_LONG", path: "contentEn.cards_grid.0.title" }
          ])
        })
      });
    }
  });
});
