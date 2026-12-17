import type { PublicFeatureIconKey } from "@taskedin/shared-types-validation";

export type PublicFeatureCategoryKey =
  | "task-management"
  | "projects-workspaces"
  | "meetings"
  | "reports-dashboards"
  | "team-performance"
  | "communication"
  | "administration";

export type PublicFeatureDetailKey =
  | "project-task-management"
  | "task-checklists-recurring-tasks"
  | "goals-responsibilities"
  | "meetings-decisions"
  | "comments-files-updates"
  | "custom-workspaces"
  | "workload-view"
  | "time-tracking"
  | "detailed-reports"
  | "team-performance-tracking"
  | "roles-permissions"
  | "arabic-first-bilingual-support";

export type LocalizedFeatureText = Readonly<{ ar: string; en: string }>;
export type ThreeFeatureItems = readonly [
  LocalizedFeatureText,
  LocalizedFeatureText,
  LocalizedFeatureText
];
export type FourFeatureKeys = readonly [
  PublicFeatureDetailKey,
  PublicFeatureDetailKey,
  PublicFeatureDetailKey,
  PublicFeatureDetailKey
];
export type FiveFeatureItems = readonly [
  LocalizedFeatureText,
  LocalizedFeatureText,
  LocalizedFeatureText,
  LocalizedFeatureText,
  LocalizedFeatureText
];
export type SixFeatureItems = readonly [
  LocalizedFeatureText,
  LocalizedFeatureText,
  LocalizedFeatureText,
  LocalizedFeatureText,
  LocalizedFeatureText,
  LocalizedFeatureText
];

export interface PublicFeatureDetailNarrative {
  problemDescription: LocalizedFeatureText;
  processDescription: LocalizedFeatureText;
  benefitsDescription: LocalizedFeatureText;
  teamDescription: LocalizedFeatureText;
  mediaDescription: LocalizedFeatureText;
  relatedDescription: LocalizedFeatureText;
  ctaDescription: LocalizedFeatureText;
  problemDescriptions: FiveFeatureItems;
  stepDescriptions: FiveFeatureItems;
  benefitDescriptions: SixFeatureItems;
  teamUseCaseDescriptions: SixFeatureItems;
  mediaItemDescriptions: ThreeFeatureItems;
}

export type PublicFeatureDetailNarratives = Readonly<
  Record<PublicFeatureDetailKey, PublicFeatureDetailNarrative>
>;

export interface PublicFeaturePageSeed {
  pageKey: string;
  parentSlugEn: "features";
  titleEn: string;
  titleAr: string;
  slugEn: string;
  slugAr: string;
  templateKey: "feature_detail_template";
  categoryKey: PublicFeatureCategoryKey;
  summaryEn: string;
  summaryAr: string;
  iconKey: PublicFeatureIconKey;
}

export interface PublicFeatureDetailSeed extends PublicFeaturePageSeed {
  key: PublicFeatureDetailKey;
  heroTitle: LocalizedFeatureText;
  heroDescription: LocalizedFeatureText;
  challengeTitle: LocalizedFeatureText;
  processTitle: LocalizedFeatureText;
  benefitsTitle: LocalizedFeatureText;
  teamTitle: LocalizedFeatureText;
  mediaTitle: LocalizedFeatureText;
  ctaTitle: LocalizedFeatureText;
  problems: FiveFeatureItems;
  steps: FiveFeatureItems;
  benefits: SixFeatureItems;
  teamUseCases: SixFeatureItems;
  mediaItems: ThreeFeatureItems;
  relatedFeatureKeys: FourFeatureKeys;
  seo: {
    metaTitleAr: string;
    metaTitleEn: string;
    metaDescriptionAr: string;
    metaDescriptionEn: string;
  };
}

export type PublicFeatureDetailSeedInput = Omit<
  PublicFeatureDetailSeed,
  "pageKey" | "parentSlugEn" | "slugAr" | "slugEn" | "templateKey" | "seo"
>;

export const featureText = (en: string, ar: string): LocalizedFeatureText => ({ ar, en });

export function definePublicFeatureDetailSeed(
  seed: PublicFeatureDetailSeedInput
): PublicFeatureDetailSeed {
  return {
    ...seed,
    pageKey: `features/${seed.key}`,
    parentSlugEn: "features",
    slugAr: seed.key,
    slugEn: seed.key,
    templateKey: "feature_detail_template",
    seo: {
      metaTitleAr: `${seed.titleAr} | مميزات Taskedin`,
      metaTitleEn: `${seed.titleEn} | Taskedin Features`,
      metaDescriptionAr: seed.summaryAr,
      metaDescriptionEn: seed.summaryEn
    }
  };
}
