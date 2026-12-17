import { publicFeatureAdministrationNarratives } from "./public-feature-detail-narratives-administration.ts";
import { publicFeatureCollaborationNarratives } from "./public-feature-detail-narratives-collaboration.ts";
import { publicFeatureExecutionNarratives } from "./public-feature-detail-narratives-execution.ts";
import { publicFeatureInsightsNarratives } from "./public-feature-detail-narratives-insights.ts";
import type { PublicFeatureDetailNarratives } from "./public-feature-detail-types.ts";

export const publicFeatureDetailNarratives = {
  ...publicFeatureExecutionNarratives,
  ...publicFeatureCollaborationNarratives,
  ...publicFeatureInsightsNarratives,
  ...publicFeatureAdministrationNarratives
} as const satisfies PublicFeatureDetailNarratives;
