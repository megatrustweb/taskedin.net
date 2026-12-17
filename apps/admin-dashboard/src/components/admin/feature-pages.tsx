import type { PublicFeatureIconKey } from "@taskedin/shared-types-validation";
import type { AdminMessageKey } from "../../i18n/messages/catalog";
import type { FeatureCategory, FeatureMetadata } from "../../lib/types";

export interface FeatureDraft {
  categoryId: string;
  ctaLabelAr: string;
  ctaLabelEn: string;
  iconKey: PublicFeatureIconKey;
  nameAr?: string;
  nameEn?: string;
  imageMediaId: string;
  iconMediaId: string;
  showOnIndex: boolean;
  summaryAr: string;
  summaryEn: string;
}

export function featureDraft(
  feature: FeatureMetadata | undefined,
  categories: readonly FeatureCategory[]
): FeatureDraft {
  return {
    categoryId: feature ? (feature.categoryId ?? "") : (categories[0]?.id ?? ""),
    ctaLabelAr: feature?.ctaLabelAr ?? "",
    ctaLabelEn: feature?.ctaLabelEn ?? "",
    iconKey: feature?.iconKey ?? "layers",
    nameAr: feature?.nameAr ?? undefined,
    nameEn: feature?.nameEn ?? undefined,
    imageMediaId: feature?.imageMediaId ?? "",
    iconMediaId: feature?.iconMediaId ?? "",
    showOnIndex: feature?.showOnIndex ?? false,
    summaryAr: feature?.summaryAr ?? "",
    summaryEn: feature?.summaryEn ?? ""
  };
}

export function featureValidationKey(
  draft: FeatureDraft,
  titles?: { titleAr: string; titleEn: string },
  allowUnassigned = false
): AdminMessageKey | null {
  if (!allowUnassigned && !draft.categoryId) return "content.features.validation.category";
  if (
    titles &&
    (!(draft.nameAr ?? titles.titleAr).trim() || !(draft.nameEn ?? titles.titleEn).trim())
  ) {
    return "content.features.validation.name";
  }
  if (draft.showOnIndex && (!draft.summaryAr.trim() || !draft.summaryEn.trim())) {
    return "content.features.validation.summary";
  }
  return null;
}

export function featureCardPayload(draft: FeatureDraft) {
  return {
    ...draft,
    nameAr: draft.nameAr?.trim() || null,
    nameEn: draft.nameEn?.trim() || null,
    imageMediaId: draft.imageMediaId || null,
    iconMediaId: draft.iconMediaId || null
  };
}
