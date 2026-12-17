import type { PublicFeatureIconKey } from "@taskedin/shared-types-validation";

import { publicFeatureDetailNarratives } from "./public-feature-detail-narratives.ts";
import { publicFeatureAdministrationSeeds } from "./public-feature-details-administration.ts";
import { publicFeatureCollaborationSeeds } from "./public-feature-details-collaboration.ts";
import { publicFeatureExecutionSeeds } from "./public-feature-details-execution.ts";
import { publicFeatureInsightsSeeds } from "./public-feature-details-insights.ts";
import type {
  LocalizedFeatureText,
  PublicFeatureDetailNarrative,
  PublicFeatureDetailSeed,
  PublicFeatureDetailKey
} from "./public-feature-detail-types.ts";

type JsonObject = Record<string, unknown>;

export const publicFeatureDetailSeeds = [
  ...publicFeatureExecutionSeeds,
  ...publicFeatureCollaborationSeeds,
  ...publicFeatureInsightsSeeds,
  ...publicFeatureAdministrationSeeds
] as const satisfies readonly PublicFeatureDetailSeed[];

export const publicFeatureDetailWidgetKeys = [
  "feature_detail_hero",
  "problem_solved",
  "how_it_works",
  "benefits",
  "media_gallery",
  "feature_listing",
  "cta_banner"
] as const;

export interface PublicFeatureDetailWidgetSeed {
  key: (typeof publicFeatureDetailWidgetKeys)[number];
  ordering: number;
  contentAr: JsonObject;
  contentEn: JsonObject;
  config: JsonObject;
  status: "ACTIVE";
}

const itemIcons: readonly PublicFeatureIconKey[] = [
  "check-square",
  "target",
  "layers",
  "activity",
  "shield",
  "calendar-check"
];

function localized(value: LocalizedFeatureText, language: "ar" | "en") {
  return value[language];
}

function detailItems(
  items: readonly LocalizedFeatureText[],
  descriptions: readonly LocalizedFeatureText[],
  prefix: string,
  language: "ar" | "en",
  icons = true
) {
  return items.map((item, index) => ({
    id: `${prefix}-${index + 1}`,
    ...(icons ? { iconKey: itemIcons[index % itemIcons.length] } : {}),
    title: localized(item, language),
    description: localized(descriptions[index]!, language)
  }));
}

function trustItems(language: "ar" | "en") {
  const items = [
    { id: "team-ready", iconKey: "users", en: "Built for teams", ar: "مصمم للفرق" },
    { id: "owned-work", iconKey: "check-square", en: "Clear ownership", ar: "مسؤولية واضحة" },
    { id: "bilingual", iconKey: "globe", en: "Bilingual workflows", ar: "مسارات ثنائية اللغة" }
  ] as const;
  return items.map((item) => ({ id: item.id, iconKey: item.iconKey, label: item[language] }));
}

function commonHeading(
  language: "ar" | "en",
  title: LocalizedFeatureText,
  description: LocalizedFeatureText
) {
  return {
    eyebrow: language === "ar" ? "Taskedin للعمل المنظم" : "Structured work with Taskedin",
    title: localized(title, language),
    description: localized(description, language)
  };
}

function localizedWidgetContent(
  seed: PublicFeatureDetailSeed,
  narrative: PublicFeatureDetailNarrative,
  preset:
    | "featureDetailHero"
    | "featureDetailProblem"
    | "featureDetailProcess"
    | "featureDetailBenefits"
    | "featureDetailMedia"
    | "featureDetailRelated"
    | "featureDetailCta",
  language: "ar" | "en",
  mediaIds: Readonly<Record<string, string>>
): JsonObject {
  switch (preset) {
    case "featureDetailHero":
      return {
        ...commonHeading(language, seed.heroTitle, seed.heroDescription),
        primaryCtaLabel: language === "ar" ? "ابدأ التجربة المجانية" : "Start Free Trial",
        secondaryCtaLabel: language === "ar" ? "شاهد الأسعار" : "See Pricing",
        trustItems: trustItems(language)
      };
    case "featureDetailProblem":
      return {
        ...commonHeading(language, seed.challengeTitle, narrative.problemDescription),
        problems: detailItems(seed.problems, narrative.problemDescriptions, "problem", language)
      };
    case "featureDetailProcess":
      return {
        ...commonHeading(language, seed.processTitle, narrative.processDescription),
        steps: detailItems(seed.steps, narrative.stepDescriptions, "step", language, false)
      };
    case "featureDetailBenefits":
      return {
        ...commonHeading(language, seed.benefitsTitle, narrative.benefitsDescription),
        benefits: detailItems(seed.benefits, narrative.benefitDescriptions, "benefit", language),
        teamTitle: localized(seed.teamTitle, language),
        teamDescription: localized(narrative.teamDescription, language),
        teamUseCases: detailItems(
          seed.teamUseCases,
          narrative.teamUseCaseDescriptions,
          "team",
          language
        )
      };
    case "featureDetailMedia": {
      const roles = ["home-showcase-card-1", "home-showcase-card-2", "home-showcase-card-3"];
      return {
        ...commonHeading(language, seed.mediaTitle, narrative.mediaDescription),
        mediaItems: seed.mediaItems.map((item, index) => ({
          id: `media-${index + 1}`,
          title: localized(item, language),
          description: localized(narrative.mediaItemDescriptions[index]!, language),
          mediaId: requiredMediaId(mediaIds, roles[index]!)
        }))
      };
    }
    case "featureDetailRelated":
      return {
        ...commonHeading(
          language,
          language === "ar"
            ? { ar: "مميزات تعمل معًا", en: "Features that work together" }
            : { ar: "مميزات تعمل معًا", en: "Features that work together" },
          narrative.relatedDescription
        ),
        learnMoreLabel: language === "ar" ? "اعرف المزيد" : "Learn More"
      };
    case "featureDetailCta":
      return {
        ...commonHeading(language, seed.ctaTitle, narrative.ctaDescription),
        primaryCtaLabel: language === "ar" ? "ابدأ التجربة المجانية" : "Start Free Trial",
        secondaryCtaLabel: language === "ar" ? "تواصل معنا" : "Contact Us",
        trustItems: trustItems(language)
      };
  }
}

function requiredMediaId(mediaIds: Readonly<Record<string, string>>, role: string) {
  const id = mediaIds[role]?.trim();
  if (!id) throw new Error(`Missing Feature Detail media for ${role}.`);
  return id;
}

function relatedPageIds(
  seed: PublicFeatureDetailSeed,
  pageIds: ReadonlyMap<PublicFeatureDetailKey, string>
) {
  return seed.relatedFeatureKeys.map((key) => {
    const pageId = pageIds.get(key);
    if (!pageId) throw new Error(`Missing related Feature Page for ${key}.`);
    return pageId;
  });
}

export function buildPublicFeatureDetailWidgets(
  seed: PublicFeatureDetailSeed,
  mediaIds: Readonly<Record<string, string>>,
  relatedIds: ReadonlyMap<PublicFeatureDetailKey, string>
): PublicFeatureDetailWidgetSeed[] {
  const heroMediaId = requiredMediaId(mediaIds, "home-hero-browser");
  const presets = [
    "featureDetailHero",
    "featureDetailProblem",
    "featureDetailProcess",
    "featureDetailBenefits",
    "featureDetailMedia",
    "featureDetailRelated",
    "featureDetailCta"
  ] as const;

  return publicFeatureDetailWidgetKeys.map((key, ordering) => {
    const preset = presets[ordering]!;
    const narrative = publicFeatureDetailNarratives[seed.key];
    const featureDetail =
      preset === "featureDetailHero"
        ? { mediaId: heroMediaId }
        : preset === "featureDetailRelated"
          ? { relatedFeaturePageIds: relatedPageIds(seed, relatedIds) }
          : {};
    return {
      key,
      ordering,
      contentAr: localizedWidgetContent(seed, narrative, preset, "ar", mediaIds),
      contentEn: localizedWidgetContent(seed, narrative, preset, "en", mediaIds),
      config: {
        featureDetail,
        presentation: { preset, widgetKey: key },
        ...(preset === "featureDetailHero"
          ? { primaryCtaExternalLinkKey: "free_trial", secondaryCtaLink: "/pricing" }
          : preset === "featureDetailCta"
            ? { primaryCtaExternalLinkKey: "free_trial", secondaryCtaLink: "/contact-us" }
            : {})
      },
      status: "ACTIVE"
    };
  });
}
