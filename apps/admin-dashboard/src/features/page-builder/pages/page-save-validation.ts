import {
  isBlockButtonStyles,
  publicChecklistContentSchema,
  publicDeviceHeroContentSchema,
  publicHomeHeroConfigSchema,
  publicListBannerContentSchema,
  publicActionBannerContentSchema,
  publicIntegrationsConfigSchema,
  publicIntegrationsContentSchema,
  publicBackdropCarouselContentSchema,
  publicPlatformCapabilitiesContentSchema,
  publicPolicyCtaContentSchema,
  publicPolicyDocumentContentSchema,
  publicPolicyHeroContentSchema,
  publicPolicyRelatedContentSchema,
  publicShowcaseSliderContentSchema,
  publicSolutionTabsContentSchema,
  publicWidgetPresentationSchema,
  sectionBackgroundSchema
} from "@taskedin/shared-types-validation";

import type { AdminTranslator } from "../../../i18n/translator";
import type { AdminEditorIssue } from "../../editor-safety/editor-issues";
import { resolveCompositionIssueTarget } from "../composition-editor/composition-issues";
import type { SectionDraft } from "../composition-editor/types";
import { hasSectionContentChanges } from "../composition-editor/composition-drafts";
import { localizedBlockName } from "../page-builder-localization";

// Only use the same synchronous schemas as the corresponding section write.
// Media ownership, cross-record checks and sanitization stay with the API.
function localizedSchema(preset: string) {
  switch (preset) {
    case "homeHeroV2":
      return publicDeviceHeroContentSchema;
    case "mediaSplit":
      return publicChecklistContentSchema;
    case "integrationsOrbit":
      return publicIntegrationsContentSchema;
    case "useCasesSlider":
      return publicBackdropCarouselContentSchema;
    case "capabilityColumns":
      return publicPlatformCapabilitiesContentSchema;
    case "showcaseSlider":
    case "featuresWheelV2":
      return publicShowcaseSliderContentSchema;
    case "solutionTabs":
      return publicSolutionTabsContentSchema;
    case "policyCta":
      return publicPolicyCtaContentSchema;
    case "policyDocument":
      return publicPolicyDocumentContentSchema;
    case "policyHero":
      return publicPolicyHeroContentSchema;
    case "policyRelated":
      return publicPolicyRelatedContentSchema;
    default:
      return undefined;
  }
}

function invalidPaths({ section, value }: SectionDraft): string[] {
  const paths: string[] = [];
  const { buttonStyles, presentation, sectionBackground } = value.config;
  if (buttonStyles !== undefined && !isBlockButtonStyles(buttonStyles)) {
    paths.push("config.buttonStyles");
  }
  if (
    sectionBackground !== undefined &&
    !sectionBackgroundSchema.safeParse(sectionBackground).success
  ) {
    paths.push("config.sectionBackground");
  }
  if (presentation === undefined || section.rendererKey === "custom_code") return paths;
  const parsed = publicWidgetPresentationSchema.safeParse(presentation);
  if (!parsed.success || parsed.data.widgetKey !== section.rendererKey) {
    return [...paths, "config.presentation"];
  }
  if (
    parsed.data.preset === "integrationsOrbit" &&
    !publicIntegrationsConfigSchema.safeParse(value.config).success
  ) {
    paths.push("config.hubMediaId");
  }
  if (parsed.data.preset === "homeHeroV2") {
    const result = publicHomeHeroConfigSchema.safeParse(value.config);
    if (!result.success) {
      for (const issue of result.error.issues) paths.push(["config", ...issue.path].join("."));
    }
  }
  const schema =
    section.rendererKey === "cta_banner" && parsed.data.preset === "default"
      ? publicListBannerContentSchema
      : section.rendererKey === "cta_banner" &&
          ["featuresIndex", "blogsIndexCta"].includes(parsed.data.preset)
        ? publicActionBannerContentSchema
        : localizedSchema(parsed.data.preset);
  if (!schema) return paths;
  for (const field of ["contentAr", "contentEn"] as const) {
    const result = schema.safeParse(value[field]);
    if (!result.success) {
      for (const issue of result.error.issues) {
        const path = [field, ...issue.path].join(".");
        paths.push(/^[a-zA-Z0-9_.-]{1,240}$/.test(path) ? path : field);
      }
    }
  }
  return [...new Set(paths)];
}

export function validatePageDrafts(drafts: readonly SectionDraft[], translator: AdminTranslator) {
  const issues: AdminEditorIssue[] = [];
  for (const draft of drafts) {
    if (!hasSectionContentChanges(draft)) continue;
    const { section } = draft;
    for (const fieldPath of invalidPaths(draft)) {
      const issue = {
        code: "INVALID",
        fieldPath,
        sectionId: section.id,
        sectionKey: section.blockKey,
        message: translator.t("pageBuilder.page.save.invalid", {
          name: localizedBlockName(section, translator.locale),
          field: fieldPath
        })
      };
      const target = resolveCompositionIssueTarget(issue, section);
      issues.push({ ...issue, fieldId: target.targetId, panel: target.tab });
      if (issues.length === 50) return issues;
    }
  }
  return issues;
}
