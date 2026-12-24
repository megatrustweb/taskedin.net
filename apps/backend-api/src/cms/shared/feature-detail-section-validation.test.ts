import { BadRequestException } from "@nestjs/common";
import { describe, expect, it } from "vitest";

import { normalizeFeatureDetailSectionContent } from "./feature-detail-section-validation.js";

const heading = (language: "ar" | "en") => ({
  eyebrow: language === "ar" ? "الميزة" : "Feature",
  title:
    language === "ar"
      ? "عنوان <highlight>عربي</highlight>"
      : "English <highlight>title</highlight>",
  description: language === "ar" ? "وصف عربي" : "English description"
});

const item = (id: string, language: "ar" | "en") => ({
  id,
  iconKey: "layers",
  title: `${language} ${id}`,
  description: `${language} description ${id}`
});

const trustItem = (id: string, language: "ar" | "en") => ({
  id,
  iconKey: "shield",
  label: `${language} ${id}`
});

function content(preset: string, language: "ar" | "en"): Record<string, unknown> {
  const base = heading(language);
  switch (preset) {
    case "featureDetailHero":
    case "featureDetailCta":
      return {
        ...base,
        primaryCtaLabel: language === "ar" ? "ابدأ" : "Start",
        secondaryCtaLabel: language === "ar" ? "تواصل" : "Contact",
        trustItems: ["free", "card", "ready"].map((id) => trustItem(id, language))
      };
    case "featureDetailProblem":
      return {
        ...base,
        problems: Array.from({ length: 5 }, (_, index) => item(`problem-${index + 1}`, language))
      };
    case "featureDetailProcess":
      return {
        ...base,
        steps: Array.from({ length: 5 }, (_, index) => ({
          id: `step-${index + 1}`,
          title: `${language} step ${index + 1}`,
          description: `${language} step description ${index + 1}`
        }))
      };
    case "featureDetailBenefits":
      return {
        ...base,
        benefits: Array.from({ length: 6 }, (_, index) => item(`benefit-${index + 1}`, language)),
        teamTitle: language === "ar" ? "للفرق الحقيقية" : "For real teams",
        teamDescription: language === "ar" ? "استخدامات الفرق" : "Team use cases",
        teamUseCases: Array.from({ length: 6 }, (_, index) =>
          item(`use-case-${index + 1}`, language)
        )
      };
    case "featureDetailMedia":
      return {
        ...base,
        mediaItems: Array.from({ length: 3 }, (_, index) => ({
          id: `media-${index + 1}`,
          title: `${language} media ${index + 1}`,
          description: `${language} media description ${index + 1}`,
          mediaId: `feature-media-${index + 1}`,
          ...(index === 0
            ? {
                actionLabel: language === "ar" ? "افتح" : "Open",
                actionPageId: "feature-page",
                openInNewTab: false
              }
            : {})
        }))
      };
    case "featureDetailRelated":
      return {
        ...base,
        learnMoreLabel: language === "ar" ? "اعرف المزيد" : "Learn more"
      };
    default:
      throw new Error(`Unknown fixture preset: ${preset}`);
  }
}

const pairs = [
  ["feature_detail_hero", "featureDetailHero"],
  ["problem_solved", "featureDetailProblem"],
  ["how_it_works", "featureDetailProcess"],
  ["benefits", "featureDetailBenefits"],
  ["media_gallery", "featureDetailMedia"],
  ["feature_listing", "featureDetailRelated"],
  ["cta_banner", "featureDetailCta"]
] as const;

function normalize(rendererKey: string, preset: string, english = content(preset, "en")) {
  return normalizeFeatureDetailSectionContent({
    rendererKey,
    preset,
    contentAr: content(preset, "ar"),
    contentEn: english
  });
}

describe("normalizeFeatureDetailSectionContent", () => {
  it.each(pairs)("normalizes independent bilingual copy for %s / %s", (rendererKey, preset) => {
    const result = normalize(rendererKey, preset);

    expect(result).not.toBeNull();
    expect(result?.contentAr.title).not.toBe(result?.contentEn.title);
  });

  it("returns null for a non-Feature-Detail renderer/preset pair", () => {
    expect(
      normalizeFeatureDetailSectionContent({
        rendererKey: "hero",
        preset: "homeHeroV2",
        contentAr: {},
        contentEn: {}
      })
    ).toBeNull();
  });

  it("rejects an invalid locale payload", () => {
    expect(() => normalize("feature_detail_hero", "featureDetailHero", {})).toThrow(
      BadRequestException
    );
  });

  it.each([
    ["feature_detail_hero", "featureDetailHero", "trustItems", "iconKey", "target"],
    ["problem_solved", "featureDetailProblem", "problems", "id", "changed-id"],
    ["how_it_works", "featureDetailProcess", "steps", "id", "changed-id"],
    ["benefits", "featureDetailBenefits", "benefits", "iconKey", "target"],
    ["benefits", "featureDetailBenefits", "teamUseCases", "id", "changed-id"],
    ["benefits", "featureDetailBenefits", "teamUseCases", "iconColor", "#123456"],
    ["media_gallery", "featureDetailMedia", "mediaItems", "mediaId", "other-media"],
    ["media_gallery", "featureDetailMedia", "mediaItems", "actionPageId", "other-page"],
    ["cta_banner", "featureDetailCta", "trustItems", "id", "changed-id"]
  ] as const)(
    "rejects shared bilingual drift for %s / %s %s.%s",
    (rendererKey, preset, collectionKey, field, value) => {
      const english = structuredClone(content(preset, "en"));
      const collection = english[collectionKey] as Record<string, unknown>[];
      collection[0] = { ...collection[0], [field]: value };

      expect(() => normalize(rendererKey, preset, english)).toThrow(BadRequestException);
    }
  );

  it("rejects shared item-order drift while keeping localized text independent", () => {
    const english = structuredClone(content("featureDetailProblem", "en"));
    const problems = english.problems as Record<string, unknown>[];
    [problems[0], problems[1]] = [problems[1]!, problems[0]!];

    expect(() => normalize("problem_solved", "featureDetailProblem", english)).toThrow(
      /synchronized/i
    );
  });
});
