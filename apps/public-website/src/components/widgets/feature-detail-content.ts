import {
  publicFeatureDetailContentSchemaByPreset,
  publicFeatureDetailSettingsSchemaByPreset,
  type PublicFeatureDetailBenefitsContent,
  type PublicFeatureDetailCtaContent,
  type PublicFeatureDetailHeroContent,
  type PublicFeatureDetailMediaContent,
  type PublicFeatureDetailPreset,
  type PublicFeatureDetailProblemContent,
  type PublicFeatureDetailProcessContent,
  type PublicFeatureDetailRelatedContent
} from "@taskedin/shared-types-validation";

import type { JsonObject } from "../../lib/types";
import type { PublicWidgetViewModel } from "./widget-types";

export type FeatureDetailContentByPreset = {
  featureDetailBenefits: PublicFeatureDetailBenefitsContent;
  featureDetailCta: PublicFeatureDetailCtaContent;
  featureDetailHero: PublicFeatureDetailHeroContent;
  featureDetailMedia: PublicFeatureDetailMediaContent;
  featureDetailProblem: PublicFeatureDetailProblemContent;
  featureDetailProcess: PublicFeatureDetailProcessContent;
  featureDetailRelated: PublicFeatureDetailRelatedContent;
};

export type FeatureDetailSettingsByPreset = {
  featureDetailBenefits: Record<string, never>;
  featureDetailCta: Record<string, never>;
  featureDetailHero: ReturnType<
    typeof publicFeatureDetailSettingsSchemaByPreset.featureDetailHero.parse
  >;
  featureDetailMedia: Record<string, never>;
  featureDetailProblem: Record<string, never>;
  featureDetailProcess: Record<string, never>;
  featureDetailRelated: { relatedFeaturePageIds: string[] };
};

function featureDetailSettings(widget: PublicWidgetViewModel): JsonObject {
  const value = widget.config.featureDetail;
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}

export function parseFeatureDetailContent<Preset extends PublicFeatureDetailPreset>(
  widget: PublicWidgetViewModel,
  preset: Preset
): FeatureDetailContentByPreset[Preset] | null {
  const result = publicFeatureDetailContentSchemaByPreset[preset].safeParse(widget.content);
  return result.success ? (result.data as FeatureDetailContentByPreset[Preset]) : null;
}

export function parseFeatureDetailSettings<Preset extends PublicFeatureDetailPreset>(
  widget: PublicWidgetViewModel,
  preset: Preset
): FeatureDetailSettingsByPreset[Preset] | null {
  const result = publicFeatureDetailSettingsSchemaByPreset[preset].safeParse(
    featureDetailSettings(widget)
  );
  return result.success ? (result.data as FeatureDetailSettingsByPreset[Preset]) : null;
}
