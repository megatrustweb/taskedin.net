import type {
  SectionBackground,
  SectionDecoration,
  SectionDecorationKind,
  SectionFill
} from "./section-background-values.ts";

type Gradient = Exclude<SectionFill, { type: "solid" }>;

const violet = "#71509c";
const turquoise = "#6ebbb9";
const white = "#ffffff";
const cloud = "#f8fafc";
const lavender = "#f7f5fa";
const featureTint = "#f0edf5";

// Count each Block identity once, even if a Page repeats it. A color can
// appear as a solid or as a stop in a Block's background gradient.
export const sectionColorPresets = [
  violet,
  turquoise,
  white,
  cloud,
  lavender,
  featureTint
] as const;

const solid = (color: string): SectionFill => ({ type: "solid", color });

function stops(from: string, to: string, end = 100) {
  return [
    { color: from, position: 0 },
    { color: to, position: end }
  ];
}

function linear(angle: number, from: string, to: string, end = 100): Gradient {
  return { type: "linear", angle, stops: stops(from, to, end) };
}

const brand = () => linear(135, violet, turquoise);
const surface = () => linear(180, white, lavender);

// The two circular palettes come from the violet and turquoise glows over
// Cloud shared by the card wheel, split feature and store download sections.
export const sectionGradientPresets: readonly {
  nameEn: string;
  nameAr: string;
  fill: Gradient;
}[] = [
  { nameEn: "Violet to turquoise", nameAr: "بنفسجي إلى فيروزي", fill: brand() },
  { nameEn: "Soft lavender", nameAr: "لافندر فاتح", fill: surface() },
  {
    nameEn: "Violet glow",
    nameAr: "توهج بنفسجي",
    fill: { type: "radial", x: 13, y: 50, stops: stops(violet, cloud, 31) }
  },
  {
    nameEn: "Turquoise glow",
    nameAr: "توهج فيروزي",
    fill: { type: "radial", x: 82, y: 82, stops: stops(turquoise, cloud, 30) }
  }
];

function decoration(
  kind: SectionDecorationKind,
  opacity: number,
  color = violet,
  animated = false
): SectionDecoration {
  return { kind, color, opacity, scale: 100, animated };
}

// Match the two original Device Hero glows without requiring Media Library IDs.
export function orbDecoration(kind: "leftOrb" | "rightOrb"): SectionDecoration {
  return kind === "leftOrb" ? decoration(kind, 18, "#7c3aed") : decoration(kind, 14, "#06b6d4");
}

export function splitGlowDecoration(): SectionDecoration {
  return decoration("splitGlow", 11);
}

export const heroGridStroke = "#f7f3fe";

export function deviceHeroDecorations(): SectionDecoration[] {
  return [
    decoration("sineGrid", 100, heroGridStroke, true),
    orbDecoration("leftOrb"),
    orbDecoration("rightOrb"),
    decoration("floatingShapes", 24, turquoise, true)
  ];
}

// The original Device Hero editor wrote a violet placeholder for the theme's
// pale full-opacity stroke when an author changed only the two orbs.
export function deviceHeroLayers(layers: SectionDecoration[] = deviceHeroDecorations()) {
  const first = layers[0];
  const last = layers.at(-1);
  if (
    first?.kind === "sineGrid" &&
    first.color === violet &&
    first.opacity === 42 &&
    first.animated &&
    first.scale === 100 &&
    last?.kind === "floatingShapes" &&
    last.color === turquoise &&
    last.opacity === 24 &&
    last.animated &&
    last.scale === 100 &&
    layers.slice(1, -1).every(({ kind }) => kind === "leftOrb" || kind === "rightOrb")
  ) {
    return [deviceHeroDecorations()[0]!, ...layers.slice(1)];
  }
  return layers;
}

// Store only independent editing seeds. An untouched layer always keeps the
// original renderer's exact theme, complex blending, artwork and motion.
function legacyFill(preset: string): SectionFill {
  switch (preset) {
    case "soft":
    case "gridDots":
    case "floatingShapes":
      return solid(lavender);
    case "brand":
      return brand();
    case "gradientGlow":
      return surface();
    default:
      return solid(white);
  }
}

function legacyDecorations(preset: string): SectionDecoration[] {
  switch (preset) {
    case "soft":
      return [decoration("soft", 6)];
    case "gradientGlow":
      return [decoration("gradientGlow", 18)];
    case "gridDots":
      return [decoration("gridDots", 22)];
    case "floatingShapes":
      return [decoration("floatingShapes", 20)];
    default:
      return [];
  }
}

// Some historical renderers specify only a shell preset. Others own the
// whole background in CSS regardless of the saved presentation value.
function defaultPreset(key: string): string {
  switch (key) {
    case "about.cta_banner.aboutCta":
    case "about.how_it_works.aboutOriginTimeline":
    case "faq.cta_banner.faqsCta":
    case "onboarding.cta_banner.onboardingCta":
    case "pricing.cta_banner.pricingCta":
      return "brand";
    case "about.inner_hero.aboutHero":
    case "home.cards_grid.testimonialCarousel":
    case "home.faq_accordion.default":
    case "home.logo_grid.integrationsOrbit":
    case "pricing.inner_hero.pricingHero":
      return "gradientGlow";
    case "home.company_profile_download.default":
    case "home.pricing_teaser.default":
      return "gridDots";
    case "about.logo_grid.aboutBrands":
    case "about.media_gallery.aboutProductSpotlight":
    case "about.rich_text.aboutStory":
    case "blog_index.cta_banner.blogsIndexCta":
    case "contact.inner_hero.contactHero":
    case "contact.service_request_form.contactServiceRequest":
    case "faq.cards_grid.faqsNextSteps":
    case "faq.inner_hero.faqsHero":
    case "home.app_store_links.mobileShowcase":
    case "home.benefits.editorialFeature":
    case "home.benefits.mediaSplit":
    case "home.cards_grid.featuresWheelV2":
    case "home.cards_grid.solutionTabs":
    case "home.feature_listing.useCasesSlider":
    case "onboarding.inner_hero.onboardingHero":
    case "policy.cards_grid.policyRelated":
    case "policy.cta_banner.policyCta":
    case "policy.inner_hero.policyHero":
    case "pricing.comparison_table.pricingComparison":
    case "pricing.faq_accordion.pricingFaq":
      return "soft";
    default:
      return "none";
  }
}

function blockFill(key: string, preset: string): SectionFill {
  switch (key) {
    case "home.hero.homeHeroV2":
    case "home.cards_grid.showcaseSlider":
    case "home.cards_grid.featuresWheelV2":
    case "home.cards_grid.solutionTabs":
    case "home.benefits.editorialFeature":
    case "home.logo_grid.integrationsOrbit":
    case "home.blog_listing.default":
    case "home.faq_accordion.default":
    case "home.app_store_links.storeDownload":
    case "features_index.cta_banner.featuresIndex":
    case "features_index.feature_listing.featuresIndexGrid":
    case "faq.faq_accordion.faqsDirectory":
    case "onboarding.onboarding_videos.onboardingLibrary":
      return solid(cloud);
    case "feature_detail.media_gallery.featureDetailMedia":
    case "feature_detail.how_it_works.featureDetailProcess":
      return linear(125, lavender, cloud);
    case "feature_detail.feature_guide.default":
    case "policy.policy_rich_text.policyDocument":
      return solid(cloud);
    case "feature_detail.cta_banner.featureDetailCta":
      return linear(125, "#493269", violet);
    case "home.app_store_links.mobileShowcase":
    case "home.benefits.mediaSplit":
    case "about.cards_grid.aboutResults":
      return solid(lavender);
    case "home.feature_listing.capabilityColumns":
      return solid("#25212a");
    case "about.cards_grid.aboutCapabilities":
      return solid("#211b27");
    case "home.cta_banner.default":
      return brand();
    case "about.inner_hero.aboutHero":
    case "contact.inner_hero.contactHero":
    case "faq.inner_hero.faqsHero":
    case "policy.inner_hero.policyHero":
    case "feature_detail.feature_detail_hero.featureDetailHero":
    case "onboarding.inner_hero.onboardingHero":
    case "features_index.inner_hero.featuresIndexHero":
      return linear(130, featureTint, cloud, 78);
    case "blog_index.inner_hero.blogsIndexHero":
      return linear(125, lavender, white);
    case "blog_post.inner_hero.default":
      return linear(120, "#f1eef5", lavender);
    case "about.how_it_works.aboutOriginTimeline":
      return {
        type: "linear",
        angle: 148,
        stops: [
          { color: "#17111f", position: 0 },
          { color: "#281a35", position: 46 },
          { color: "#172b32", position: 100 }
        ]
      };
    case "about.rich_text.aboutStory":
    case "contact.contact_info.contactDetails":
    case "contact.cards_grid.contactHelpPaths":
      return solid(white);
    case "contact.service_request_form.contactServiceRequest":
      return linear(125, lavender, cloud);
    case "faq.cards_grid.faqsNextSteps":
    case "policy.cards_grid.policyRelated":
      return linear(125, lavender, white);
    case "about.media_gallery.aboutProductSpotlight":
    case "about.logo_grid.aboutBrands":
      return solid(cloud);
    case "about.cta_banner.aboutCta":
    case "faq.cta_banner.faqsCta":
    case "onboarding.cta_banner.onboardingCta":
    case "policy.cta_banner.policyCta":
      return linear(125, "#493269", violet);
    case "pricing.cta_banner.pricingCta":
      // The legacy two-layer CTA composites a navy veil over the brand gradient.
      if (preset === "brand") return linear(110, "#463261", "#645f91");
      return legacyFill(preset);
    default:
      return legacyFill(preset);
  }
}

function blockDecorations(key: string, preset: string): SectionDecoration[] {
  switch (key) {
    case "home.hero.homeHeroV2":
      return deviceHeroDecorations();
    case "home.benefits.mediaSplit":
      return [splitGlowDecoration(), decoration("gravity", 35, violet, true)];
    case "home.benefits.editorialFeature":
      return [...legacyDecorations(preset), decoration("antigravity", 35, violet, true)];
    case "home.logo_grid.integrationsOrbit":
      return [decoration("magneticGlow", 10, "#7c3aed", true)];
    case "home.logo_grid.default":
      return [decoration("halo", 34, turquoise)];
    case "home.cards_grid.featuresWheelV2":
      return [decoration("mesh", 12)];
    case "home.cards_grid.solutionTabs":
    case "home.app_store_links.mobileShowcase":
      return [];
    case "home.faq_accordion.default":
      return [decoration("halo", 100, lavender)];
    case "home.app_store_links.storeDownload":
      return [decoration("mesh", 18), decoration("fallingRays", 32, violet, true)];
    case "home.cta_banner.default":
      return [decoration("halo", 8, white)];
    case "about.inner_hero.aboutHero":
      return [
        decoration("gradientGlow", 23, turquoise),
        decoration("gridDots", 14, violet),
        decoration("rightOrb", 10, violet)
      ];
    case "about.cards_grid.aboutReasons":
      return [decoration("halo", 9, turquoise)];
    case "about.rich_text.aboutStory":
      return [decoration("gradientGlow", 11, violet)];
    case "about.media_gallery.aboutProductSpotlight":
      return [decoration("gradientGlow", 14, turquoise), decoration("gridDots", 9, violet)];
    case "about.cards_grid.aboutPrinciples":
      return [decoration("halo", 10, violet)];
    case "about.cards_grid.aboutCapabilities":
      return [decoration("gradientGlow", 18, violet), decoration("mesh", 8, turquoise)];
    case "about.cards_grid.aboutResults":
      return [decoration("halo", 12, turquoise)];
    case "about.logo_grid.aboutBrands":
      return [decoration("gridDots", 9, violet)];
    case "about.cta_banner.aboutCta":
      return [decoration("mesh", 12, white), decoration("rightOrb", 17, turquoise)];
    case "about.how_it_works.aboutOriginTimeline":
      return [decoration("floatingShapes", 24, turquoise, true)];
    case "pricing.inner_hero.pricingHero":
      return [
        decoration("gridDots", 24, "#25212a"),
        ...legacyDecorations(preset).filter((layer) => layer.kind !== "gridDots")
      ];
    case "blog_index.inner_hero.blogsIndexHero":
      return [decoration("halo", 20, turquoise)];
    case "contact.contact_info.contactDetails":
      return [decoration("halo", 7, turquoise)];
    case "contact.service_request_form.contactServiceRequest":
      return [decoration("gradientGlow", 13, violet), decoration("gridDots", 9, turquoise)];
    case "contact.cards_grid.contactHelpPaths":
      return [decoration("gradientGlow", 9, turquoise)];
    case "contact.inner_hero.contactHero":
    case "faq.inner_hero.faqsHero":
      return [
        decoration("gradientGlow", 23, turquoise),
        decoration("gridDots", 12, violet),
        decoration("rightOrb", 12, violet)
      ];
    case "faq.faq_accordion.faqsDirectory":
      return [decoration("halo", 6, turquoise)];
    case "policy.inner_hero.policyHero":
      return [decoration("gradientGlow", 20, turquoise), decoration("gridDots", 11, violet)];
    case "policy.cards_grid.policyRelated":
      return [decoration("gradientGlow", 10, violet)];
    case "faq.cards_grid.faqsNextSteps":
      return [decoration("gradientGlow", 15, violet), decoration("gridDots", 9, turquoise)];
    case "faq.cta_banner.faqsCta":
      return [decoration("mesh", 13, white), decoration("rightOrb", 17, turquoise)];
    case "onboarding.cards_grid.onboardingLearningPath":
      return [decoration("halo", 8, turquoise)];
    case "onboarding.onboarding_videos.onboardingLibrary":
      return [decoration("gradientGlow", 9, violet)];
    case "onboarding.cta_banner.onboardingCta":
      return [decoration("mesh", 12, white), decoration("rightOrb", 17, turquoise)];
    case "onboarding.inner_hero.onboardingHero":
    case "features_index.inner_hero.featuresIndexHero":
      return [
        decoration("leftOrb", 10, violet),
        decoration("gradientGlow", 24, turquoise),
        decoration("gridDots", 14, violet)
      ];
    case "blog_post.inner_hero.default":
      return [decoration("gradientGlow", 23, turquoise)];
    case "feature_detail.feature_detail_hero.featureDetailHero":
      return [
        decoration("gradientGlow", 22, turquoise),
        decoration("gridDots", 12, violet),
        decoration("rightOrb", 13, violet)
      ];
    case "feature_detail.problem_solved.featureDetailProblem":
    case "feature_detail.feature_guide.default":
      return [decoration("halo", 7, turquoise)];
    case "feature_detail.how_it_works.featureDetailProcess":
      return [decoration("mesh", 9, violet), decoration("gradientGlow", 12, turquoise)];
    case "feature_detail.media_gallery.featureDetailMedia":
      return [decoration("gridDots", 10, violet)];
    case "feature_detail.benefits.featureDetailBenefits":
    case "feature_detail.feature_listing.featureDetailRelated":
      return [decoration("gradientGlow", 9, violet)];
    case "feature_detail.cta_banner.featureDetailCta":
      return [decoration("mesh", 13, white), decoration("rightOrb", 17, turquoise)];
    case "policy.cta_banner.policyCta":
      return [decoration("mesh", 13, white), decoration("halo", 24, turquoise)];
    default:
      // Only these families mount the shared legacy BackgroundDecoration.
      return /^(home|about|pricing)\./.test(key) ? legacyDecorations(preset) : [];
  }
}

// V2 renders these sections as a single transparent guide over the canvas.
// The hero and the closing action remain independent in all three layouts.
const guideBody = new Set([
  "feature_detail.problem_solved.featureDetailProblem",
  "feature_detail.how_it_works.featureDetailProcess",
  "feature_detail.benefits.featureDetailBenefits",
  "feature_detail.media_gallery.featureDetailMedia",
  "feature_detail.feature_listing.featureDetailRelated"
]);

export function blockBackgroundDefault(
  blockKey: string,
  legacyPreset?: string,
  featureLayout?: unknown
): SectionBackground {
  const preset = legacyPreset ?? defaultPreset(blockKey);
  return {
    fill:
      featureLayout === "v2" && guideBody.has(blockKey)
        ? solid(cloud)
        : blockFill(blockKey, preset),
    decorations: blockDecorations(blockKey, preset)
  };
}
