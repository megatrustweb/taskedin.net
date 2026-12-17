import type { JsonObject } from "../../lib/types";

// Match the content renderer. A rail, a wheel and a static grid can share a
// renderer key, but changing the grid of an interactive rail breaks its controls.
const gridPresets = new Set([
  "aboutReasons",
  "aboutPrinciples",
  "aboutResults",
  "featureDetailProblem",
  "featureDetailProcess",
  "featureDetailBenefits",
  "featureDetailMedia",
  "featureDetailRelated",
  "featuresIndexGrid",
  "pricingPlans",
  "pricingExplainer",
  "contactDetails",
  "contactHelpPaths",
  "faqsNextSteps",
  "onboardingLearningPath",
  "policyRelated"
]);
const splitPresets = new Set([
  "mediaSplit",
  "editorialFeature",
  "integrationsOrbit",
  "mobileShowcase",
  "aboutHero",
  "aboutStory",
  "aboutProductSpotlight",
  "contactHero",
  "faqsHero",
  "onboardingHero",
  "blogsIndexHero"
]);
const homeGrids = new Set(["blog_listing", "pricing_teaser", "faq_accordion"]);

export function widgetStyleOptions(key: string, preset: string, config: JsonObject) {
  const detailHero = preset === "featureDetailHero" && config.featureDetailLayout !== "v3";
  const split = detailHero || splitPresets.has(preset);
  const grid = gridPresets.has(preset) || (preset === "default" && homeGrids.has(key));
  return {
    layouts: split
      ? ["default", "stack", "split"]
      : grid
        ? ["default", "stack", "grid", "columns"]
        : [],
    mediaPosition: detailHero,
    motion: !preset.startsWith("policy") && preset !== "aboutOriginTimeline"
  };
}

export function patchWindowSetting(
  windows: JsonObject,
  windowClass: string,
  key: string,
  next: string
) {
  const result = { ...windows };
  const current = windows[windowClass];
  const settings: JsonObject =
    current && typeof current === "object" && !Array.isArray(current) ? { ...current } : {};
  if (next) settings[key] = next;
  else delete settings[key];
  if (Object.keys(settings).length) result[windowClass] = settings;
  else delete result[windowClass];
  return result;
}
