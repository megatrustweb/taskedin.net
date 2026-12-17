import type { PublicFeatureDetailPreset } from "@taskedin/shared-types-validation";

import type { FieldConfig, WidgetConfig } from "../types";
import { bilingualText, sectionCta } from "./base-fields";

export { FeatureDetailWidgetEditor } from "../../../../components/widgets/feature-detail-widget-editor";

type FeatureDetailEditorDefinition = {
  fields: FieldConfig[];
  preset: PublicFeatureDetailPreset;
  rendererKey: string;
};

const commonFields = (preset: PublicFeatureDetailPreset): FieldConfig[] => [
  bilingualText("eyebrow", "Eyebrow", "text", [preset]),
  bilingualText("title", "Title", "textarea", [preset]),
  bilingualText("description", "Description", "formattedText", [preset])
];

const definitions: FeatureDetailEditorDefinition[] = [
  {
    rendererKey: "feature_detail_hero",
    preset: "featureDetailHero",
    fields: [
      ...commonFields("featureDetailHero"),
      sectionCta("primary", "Primary action", ["featureDetailHero"]),
      sectionCta("secondary", "Secondary action", ["featureDetailHero"])
    ]
  },
  {
    rendererKey: "problem_solved",
    preset: "featureDetailProblem",
    fields: commonFields("featureDetailProblem")
  },
  {
    rendererKey: "how_it_works",
    preset: "featureDetailProcess",
    fields: commonFields("featureDetailProcess")
  },
  {
    rendererKey: "benefits",
    preset: "featureDetailBenefits",
    fields: [
      ...commonFields("featureDetailBenefits"),
      bilingualText("teamTitle", "Team use-cases title", "textarea", ["featureDetailBenefits"]),
      bilingualText("teamDescription", "Team use-cases description", "formattedText", [
        "featureDetailBenefits"
      ])
    ]
  },
  {
    rendererKey: "media_gallery",
    preset: "featureDetailMedia",
    fields: commonFields("featureDetailMedia")
  },
  {
    rendererKey: "feature_listing",
    preset: "featureDetailRelated",
    fields: [
      ...commonFields("featureDetailRelated"),
      bilingualText("learnMoreLabel", "Learn-more label", "text", ["featureDetailRelated"])
    ]
  },
  {
    rendererKey: "cta_banner",
    preset: "featureDetailCta",
    fields: [
      ...commonFields("featureDetailCta"),
      sectionCta("primary", "Primary action", ["featureDetailCta"]),
      sectionCta("secondary", "Secondary action", ["featureDetailCta"])
    ]
  }
];

export function isFeatureDetailEditorPair(rendererKey: string, preset: string): boolean {
  return definitions.some(
    (definition) => definition.rendererKey === rendererKey && definition.preset === preset
  );
}

export function withFeatureDetailSectionConfigs(
  configs: Record<string, WidgetConfig>
): Record<string, WidgetConfig> {
  const result = { ...configs };
  for (const definition of definitions) {
    const current = result[definition.rendererKey];
    if (!current) continue;
    result[definition.rendererKey] = {
      ...current,
      fields: [
        ...current.fields.map((field) => ({
          ...field,
          excludePresets: [...(field.excludePresets ?? []), definition.preset]
        })),
        ...definition.fields
      ]
    };
  }
  return result;
}
