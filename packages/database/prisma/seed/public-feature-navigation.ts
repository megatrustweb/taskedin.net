import { publicFeatureDetailSeeds } from "./public-feature-details.ts";

export interface PublicFeatureNavigationPage {
  id: string;
  slugAr: string;
  slugEn: string;
  titleAr: string;
  titleEn: string;
}

export interface PublicFeatureNavigationSeed {
  labelAr: string;
  labelEn: string;
  pageId: string;
  ordering: number;
  visibleInAr: true;
  visibleInEn: true;
  metadata: {
    presentation: "compact";
    version: 1;
  };
}

export const retiredPublicFeatureNavigationLabels = [
  "Business Management",
  "Custom Interface",
  "Data Safety & Documentation",
  "Self-Hosting",
  "Task Execution Tracking",
  "Meeting Minutes",
  "Smart Dashboards",
  "Knowledge Base",
  "Approvals"
] as const;

export function buildPublicFeaturesNavigationMetadata(featuredMediaId?: string) {
  return {
    columns: 2 as const,
    ...(featuredMediaId ? { featuredMediaId } : {}),
    presentation: "megaMenu" as const,
    version: 1 as const
  };
}

export function buildPublicFeatureNavigationSeeds(
  pages: ReadonlyMap<string, PublicFeatureNavigationPage>
): PublicFeatureNavigationSeed[] {
  return publicFeatureDetailSeeds.map((seed, ordering) => {
    const page = pages.get(seed.pageKey);
    if (!page) throw new Error(`Missing Feature navigation Page ${seed.pageKey}.`);
    return {
      labelAr: seed.titleAr,
      labelEn: seed.titleEn,
      metadata: { presentation: "compact", version: 1 },
      ordering,
      pageId: page.id,
      visibleInAr: true,
      visibleInEn: true
    };
  });
}
