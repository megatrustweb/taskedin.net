import type { PublicMedia } from "@taskedin/shared-types-validation";
import { selectPublicMedia } from "./public-media";
import { asObject, localizedString, pagePath } from "./i18n";
import type {
  JsonValue,
  JsonObject,
  PublicCollections,
  PublicFeature,
  SupportedLanguage
} from "./types";

export function featureCardTitle(feature: PublicFeature, language: SupportedLanguage) {
  return localizedString(language, {
    ar: feature.nameAr || feature.page.titleAr,
    en: feature.nameEn || feature.page.titleEn
  });
}

export function featureCardPresentation(
  feature: PublicFeature,
  language: SupportedLanguage,
  defaultLanguage: SupportedLanguage
) {
  return {
    title: featureCardTitle(feature, language),
    description: localizedString(language, { ar: feature.summaryAr, en: feature.summaryEn }),
    actionLabel:
      localizedString(language, { ar: feature.ctaLabelAr, en: feature.ctaLabelEn }) ||
      (language === "ar" ? "اعرف المزيد" : "Learn more"),
    action: {
      href: pagePath(feature.page, language, defaultLanguage),
      newTab: false,
      kind: "internal" as const
    },
    imageMediaId: feature.imageMediaId || "",
    iconMediaId: feature.iconMediaId || "",
    categoryIconKey: undefined
  };
}

interface CardSources {
  collections: Pick<PublicCollections, "featureCategories" | "features" | "featureIndexPage">;
  mediaById: ReadonlyMap<string, PublicMedia>;
}

function categoryCard(
  item: JsonObject,
  { collections, mediaById }: CardSources,
  language: SupportedLanguage,
  defaultLanguage: SupportedLanguage
) {
  const category = collections.featureCategories.find(
    (entry) => entry.id === item.featureCategoryId
  );
  if (!category) return undefined;
  const members = collections.features.filter((entry) => entry.category?.id === category.id);
  const index =
    collections.featureIndexPage ??
    members.find((entry) => entry.showOnIndex && entry.page.parent?.purpose === "FEATURES_INDEX")
      ?.page.parent;
  if (!members.length && !index) return undefined;
  const slug = language === "ar" ? category.slugAr : category.slugEn;
  const imageMediaId = [
    item.imageMediaId,
    item.mediaId,
    category.imageMediaId,
    ...members.map((member) => member.imageMediaId)
  ].find(
    (mediaId): mediaId is string =>
      typeof mediaId === "string" &&
      Boolean(
        selectPublicMedia(mediaById, { mediaId, language, usage: "decorative", required: false })
      )
  );
  return {
    item,
    details: {
      title: localizedString(language, { ar: category.nameAr, en: category.nameEn }),
      description:
        (language === "ar" ? category.descriptionAr : category.descriptionEn)?.trim() ?? "",
      imageMediaId: imageMediaId ?? "",
      iconMediaId: category.iconMediaId || "",
      categoryIconKey: category.iconKey || "layers",
      actionLabel: language === "ar" ? "عرض المميزات" : "View features",
      action:
        index && slug
          ? {
              href: `${pagePath(index, language, defaultLanguage)}?category=${encodeURIComponent(slug)}`,
              newTab: false,
              kind: "internal" as const
            }
          : undefined
    }
  };
}

export function resolveFeatureCard(
  item: JsonValue,
  feature: PublicFeature | undefined,
  preset: string,
  language: SupportedLanguage,
  defaultLanguage: SupportedLanguage,
  sources: CardSources
) {
  const card = asObject(item);
  if (card.featureCategoryId) return categoryCard(card, sources, language, defaultLanguage);
  const reference =
    item && typeof item === "object" && "featurePresentationId" in item
      ? item.featurePresentationId
      : undefined;
  const presentation = reference
    ? feature?.cardPresentations?.find((card) => card.id === reference && card.preset === preset)
    : undefined;
  if (reference && !presentation) return undefined;
  if (presentation) {
    return {
      item: language === "ar" ? presentation.contentAr : presentation.contentEn,
      details: undefined
    };
  }
  return {
    item,
    details: feature && featureCardPresentation(feature, language, defaultLanguage)
  };
}
