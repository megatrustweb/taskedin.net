import type { Prisma } from "@taskedin/database/client";
import {
  featureDetailLayoutSchema,
  featureDetailTemplates,
  type FeatureDetailLayout,
  publicFeatureDetailSettingsSchemaByPreset
} from "@taskedin/shared-types-validation";
import type { OwnedSectionData } from "./composition-snapshot.service.js";

type Target = { pageId: string } | { templateId: string };

const featureSections = {
  where: { status: "ACTIVE", blockDefinition: { key: { startsWith: "feature_detail." } } },
  select: { config: true }
} as const;
const templateIdentity = { key: true, isSystem: true } as const;

function isFeatureConfig(config: OwnedSectionData["config"]) {
  const presentation = config?.presentation;
  return (
    typeof presentation === "object" &&
    presentation !== null &&
    "preset" in presentation &&
    typeof presentation.preset === "string" &&
    Object.hasOwn(publicFeatureDetailSettingsSchemaByPreset, presentation.preset)
  );
}

function targetLayout(
  sections: readonly { config: Prisma.JsonValue }[],
  template: { key: string; isSystem: boolean },
  choice?: FeatureDetailLayout
) {
  const layouts = new Set(
    sections.flatMap(({ config }) => {
      if (
        !config ||
        typeof config !== "object" ||
        Array.isArray(config) ||
        !isFeatureConfig(config)
      )
        return [];
      const parsed = featureDetailLayoutSchema.safeParse(config.featureDetailLayout);
      return parsed.success ? [parsed.data] : [];
    })
  );
  if (layouts.size === 1) return [...layouts][0];
  if (layouts.size > 1 && choice) return featureDetailLayoutSchema.parse(choice);
  if (template.isSystem) {
    // Both active templates use the standard product sections. The guide owns its own reading layout.
    if (featureDetailTemplates.some(({ key }) => key === template.key)) return "v1";
  }
}

// Only a manual addition adapts to the receiving composition. Duplication and template
// application keep their own snapshots, including deliberately mixed layouts.
export async function configForBlockAddition(
  transaction: Prisma.TransactionClient,
  target: Target,
  config: OwnedSectionData["config"],
  choice?: FeatureDetailLayout
) {
  if (!isFeatureConfig(config)) return config;
  if ("pageId" in target) {
    const page = await transaction.page.findUnique({
      where: { id: target.pageId },
      select: {
        purpose: true,
        sourceTemplate: { select: templateIdentity },
        widgets: featureSections
      }
    });
    if (page?.purpose !== "FEATURE_DETAIL") return config;
    const layout = targetLayout(page.widgets, page.sourceTemplate, choice);
    return layout ? { ...config, featureDetailLayout: layout } : config;
  }

  const template = await transaction.template.findUnique({
    where: { id: target.templateId },
    select: { ...templateIdentity, purpose: true, sections: featureSections }
  });
  if (template?.purpose !== "FEATURE_DETAIL") return config;
  const layout = targetLayout(template.sections, template, choice);
  return layout ? { ...config, featureDetailLayout: layout } : config;
}
