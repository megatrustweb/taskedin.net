import { publicFeatureDetailSeeds } from "./public-feature-details.ts";
import { publicFeatureRedirectMappings } from "./public-feature-redirects.ts";

type JsonObject = Record<string, unknown>;

export interface PublicFeatureCatalogueMigrationPage {
  id: string;
  parentId: string | null;
  purpose: string;
  slugEn: string;
  createdById: string | null;
  widgets: Array<{
    config: unknown;
    key: string;
    ordering: number;
  }>;
}

type ConflictReason =
  | "admin-owned-legacy-page"
  | "duplicate-legacy-slug"
  | "missing-features-parent"
  | "unrecognized-legacy-composition";

interface MigrationConflict {
  pageId: string | null;
  reason: ConflictReason;
  slugEn: string | null;
}

interface MigrationPlan {
  canonicalPageIdsToReplace: string[];
  conflicts: MigrationConflict[];
  markedPageIdsToSkip: string[];
  retiredPageIdsToRemove: string[];
}

export const publicFeatureCatalogueV1MigrationKey = "featureDetailCatalogueV1";

const canonicalSlugs = new Set(publicFeatureDetailSeeds.map((seed) => seed.slugEn));
const retiredSlugs = new Set(publicFeatureRedirectMappings.map(([slug]) => slug));
const recognizedSlugs = new Set([...canonicalSlugs, ...retiredSlugs]);
const recognizedCompositions = [
  [],
  ["feature_detail_hero", "cta_banner"],
  ["feature_detail_hero", "problem_solved", "how_it_works", "benefits", "cta_banner"]
] as const;

function objectValue(value: unknown): JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as JsonObject)
    : {};
}

function hasMigrationMarker(page: PublicFeatureCatalogueMigrationPage) {
  return page.widgets.some((widget) => {
    const migrations = objectValue(objectValue(widget.config).seedMigrations);
    return migrations[publicFeatureCatalogueV1MigrationKey] === true;
  });
}

function hasRecognizedComposition(page: PublicFeatureCatalogueMigrationPage) {
  const keys = [...page.widgets]
    .sort((left, right) => left.ordering - right.ordering)
    .map((widget) => widget.key);
  return recognizedCompositions.some(
    (composition) =>
      composition.length === keys.length && composition.every((key, index) => keys[index] === key)
  );
}

export function planPublicFeatureCatalogueMigration(input: {
  featuresParentId: string | null;
  pages: readonly PublicFeatureCatalogueMigrationPage[];
}): MigrationPlan {
  const plan: MigrationPlan = {
    canonicalPageIdsToReplace: [],
    conflicts: [],
    markedPageIdsToSkip: [],
    retiredPageIdsToRemove: []
  };
  if (!input.featuresParentId) {
    plan.conflicts.push({ pageId: null, reason: "missing-features-parent", slugEn: null });
    return plan;
  }

  const candidates = input.pages.filter(
    (page) =>
      page.parentId === input.featuresParentId &&
      page.purpose === "FEATURE_DETAIL" &&
      recognizedSlugs.has(page.slugEn)
  );
  const slugCounts = new Map<string, number>();
  for (const page of candidates) {
    slugCounts.set(page.slugEn, (slugCounts.get(page.slugEn) ?? 0) + 1);
  }

  for (const page of candidates) {
    if ((slugCounts.get(page.slugEn) ?? 0) > 1) {
      plan.conflicts.push({
        pageId: page.id,
        reason: "duplicate-legacy-slug",
        slugEn: page.slugEn
      });
      continue;
    }
    if (page.createdById !== null) {
      plan.conflicts.push({
        pageId: page.id,
        reason: "admin-owned-legacy-page",
        slugEn: page.slugEn
      });
      continue;
    }
    if (hasMigrationMarker(page)) {
      plan.markedPageIdsToSkip.push(page.id);
      continue;
    }
    if (!hasRecognizedComposition(page)) {
      plan.conflicts.push({
        pageId: page.id,
        reason: "unrecognized-legacy-composition",
        slugEn: page.slugEn
      });
      continue;
    }
    if (canonicalSlugs.has(page.slugEn)) {
      plan.canonicalPageIdsToReplace.push(page.id);
    } else {
      plan.retiredPageIdsToRemove.push(page.id);
    }
  }

  return plan;
}
