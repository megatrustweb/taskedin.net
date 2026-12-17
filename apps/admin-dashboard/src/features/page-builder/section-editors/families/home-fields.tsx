import { featureDirectoryFields } from "@taskedin/shared-types-validation";
import type { WidgetConfig } from "../types";
import { bilingualText, media, sectionCta } from "./base-fields";

export { BenefitItemsEditor } from "../../../../components/widgets/benefit-items-editor";
export { FeatureHighlightsEditor } from "../../../../components/widgets/feature-highlights-editor";
export { IntegrationItemsEditor } from "../../../../components/widgets/integration-items-editor";
export { PricingTeaserSettingsEditor } from "../../../../components/widgets/pricing-teaser-settings-editor";
export { ShowcaseCardsEditor } from "../../../../components/widgets/showcase-cards-editor";
export { SolutionTabsEditor } from "../../../../components/widgets/solution-tabs-editor";

export const homeSectionConfigs: Record<string, WidgetConfig> = {
  cards_grid: {
    title: "Cards Grid",
    fields: [
      bilingualText("eyebrow", "Eyebrow"),
      bilingualText("title", "Section title"),
      {
        ...bilingualText("description", "Description", "formattedText"),
        excludePresets: ["featuresWheelV2"]
      },
      sectionCta("primary", "See All action", ["showcaseSlider"]),
      bilingualText("carouselLabel", "Feature selector accessible label", "text", [
        "showcaseSlider",
        "featuresWheelV2",
        "solutionTabs",
        "testimonialCarousel"
      ]),
      bilingualText("immersivePresentationLabel", "Features V2 explorer label", "text", [
        "featuresWheelV2"
      ]),
      bilingualText("previousLabel", "Previous button label", "text", [
        "showcaseSlider",
        "solutionTabs",
        "testimonialCarousel"
      ]),
      bilingualText("nextLabel", "Next button label", "text", [
        "showcaseSlider",
        "solutionTabs",
        "testimonialCarousel"
      ]),
      bilingualText("slideLabel", "Slide label", "text", [
        "showcaseSlider",
        "solutionTabs",
        "testimonialCarousel"
      ]),
      bilingualText("autoplayStartLabel", "Resume animation label", "text", ["showcaseSlider"]),
      bilingualText("autoplayStopLabel", "Pause animation label", "text", ["showcaseSlider"]),
      {
        defaultValue: true,
        key: "autoplay",
        label: "Autoplay",
        kind: "boolean",
        presets: ["showcaseSlider"],
        target: "config"
      },
      {
        defaultValue: false,
        key: "autoplay",
        label: "Autoplay testimonials",
        kind: "boolean",
        presets: ["testimonialCarousel"],
        target: "config"
      },
      {
        defaultValue: true,
        key: "autoplay",
        label: "Tab media autoplay",
        kind: "boolean",
        presets: ["solutionTabs"],
        target: "config"
      },
      {
        defaultValue: 3_500,
        key: "autoplayIntervalMs",
        label: "Autoplay interval (milliseconds)",
        kind: "number",
        min: 3_000,
        max: 60_000,
        presets: ["showcaseSlider"],
        step: 500,
        target: "config"
      },
      {
        defaultValue: 5_000,
        key: "autoplayIntervalMs",
        label: "Tab media interval (milliseconds)",
        kind: "number",
        min: 3_000,
        max: 60_000,
        presets: ["solutionTabs"],
        step: 500,
        target: "config"
      },
      {
        defaultValue: 6_000,
        key: "autoplayIntervalMs",
        label: "Testimonial interval (milliseconds)",
        kind: "number",
        min: 3_000,
        max: 60_000,
        presets: ["testimonialCarousel"],
        step: 500,
        target: "config"
      },
      {
        defaultValue: true,
        key: "loop",
        label: "Loop slides",
        kind: "boolean",
        presets: ["showcaseSlider"],
        target: "config"
      },
      {
        defaultValue: true,
        key: "loop",
        label: "Loop testimonials",
        kind: "boolean",
        presets: ["testimonialCarousel"],
        target: "config"
      },
      {
        defaultValue: true,
        key: "showTerminalCard",
        label: "Show final See all features card",
        kind: "boolean",
        presets: ["featuresWheelV2"],
        target: "config",
        tab: "content"
      },
      {
        defaultValue: true,
        key: "showCardIndex",
        label: "Show card numbers",
        kind: "boolean",
        presets: ["featuresWheelV2"],
        target: "config",
        tab: "content"
      }
    ],
    repeatedJson: ["cards"]
  },
  logo_grid: {
    title: "Logo Grid",
    fields: [
      bilingualText("eyebrow", "Eyebrow"),
      bilingualText("title", "Title"),
      bilingualText("description", "Description", "formattedText"),
      bilingualText("metricsLabel", "Metrics accessible label", "text", ["default"]),
      bilingualText("mapLabel", "Integration map accessible label", "text", ["integrationsOrbit"]),
      media("hubMediaId", "Center logo", ["integrationsOrbit"]),
      {
        ...bilingualText("hubText", "Text below the logo", "text", ["integrationsOrbit"]),
        max: 120
      },
      bilingualText("hubLabel", "Taskedin hub label", "text", ["integrationsOrbit"]),
      sectionCta("primary", "Primary action", ["integrationsOrbit"])
    ]
  },
  feature_listing: {
    title: "Feature Listing",
    fields: [
      bilingualText("title", "Title"),
      bilingualText("eyebrow", "Eyebrow", "text", ["capabilityColumns", "useCasesSlider"]),
      bilingualText("description", "Description", "formattedText", [
        "featuresIndexGrid",
        "capabilityColumns",
        "useCasesSlider"
      ]),
      sectionCta("primary", "Primary action", ["capabilityColumns", "useCasesSlider"]),
      {
        defaultValue: 0,
        key: "initialCapabilityIndex",
        label: "Initially selected column",
        kind: "number",
        min: 0,
        presets: ["capabilityColumns"],
        step: 1,
        target: "config",
        tab: "content"
      },
      bilingualText("carouselLabel", "Carousel label", "text", ["useCasesSlider"]),
      bilingualText("previousLabel", "Previous button label", "text", ["useCasesSlider"]),
      bilingualText("nextLabel", "Next button label", "text", ["useCasesSlider"]),
      bilingualText("slideLabel", "Slide label", "text", ["useCasesSlider"]),
      ...featureDirectoryFields.map((key) => ({
        key,
        defaultValue: true,
        label: `Show card ${key.slice(8).toLowerCase()}`,
        kind: "boolean" as const,
        presets: ["featuresIndexGrid"],
        target: "config" as const,
        tab: "content" as const
      })),
      bilingualText("filterLabel", "Filter label", "text", ["default", "featuresIndexGrid"]),
      bilingualText("searchLabel", "Search features label", "text", ["featuresIndexGrid"]),
      bilingualText("allLabel", "All filter label", "text", ["default", "featuresIndexGrid"]),
      bilingualText("learnMoreLabel", "Learn More label", "text", ["default", "featuresIndexGrid"]),
      bilingualText("emptyStateLabel", "Empty-state label", "text", [
        "default",
        "featuresIndexGrid"
      ]),
      {
        defaultValue: true,
        key: "autoplay",
        label: "Autoplay",
        kind: "boolean",
        presets: ["useCasesSlider"],
        target: "config"
      },
      {
        defaultValue: 3_000,
        key: "autoplayIntervalMs",
        label: "Autoplay interval (milliseconds)",
        kind: "number",
        max: 60_000,
        min: 3_000,
        presets: ["useCasesSlider"],
        step: 500,
        target: "config"
      },
      {
        defaultValue: true,
        key: "loop",
        label: "Loop slides",
        kind: "boolean",
        presets: ["useCasesSlider"],
        target: "config"
      },
      {
        key: "sourceMode",
        label: "Source mode",
        kind: "text",
        presets: ["default"],
        target: "config"
      },
      {
        key: "categoryKey",
        label: "Category filter",
        kind: "text",
        presets: ["default"],
        target: "config"
      },
      {
        key: "displayStyle",
        label: "Display style",
        kind: "text",
        presets: ["default"],
        target: "config"
      },
      {
        key: "filterCategoryIds",
        label: "Ordered visible category IDs",
        kind: "json",
        presets: ["default"],
        target: "config"
      }
    ],
    repeatedJson: ["featureHighlights"]
  },
  benefits: {
    title: "Benefits",
    fields: [
      bilingualText("eyebrow", "Eyebrow", "text", ["mediaSplit", "editorialFeature"]),
      bilingualText("title", "Title"),
      bilingualText("description", "Description", "formattedText"),
      sectionCta("primary", "Primary CTA"),
      sectionCta("secondary", "Secondary CTA"),
      media("mediaId", "Section product image", ["mediaSplit", "editorialFeature"])
    ],
    repeatedJson: ["benefits"]
  },
  pricing_teaser: {
    title: "Pricing Teaser",
    fields: [
      bilingualText("eyebrow", "Eyebrow"),
      bilingualText("title", "Title"),
      bilingualText("description", "Description", "formattedText"),
      bilingualText("monthlyLabel", "Monthly label"),
      bilingualText("yearlyLabel", "Yearly label"),
      bilingualText("annualBillingLabel", "Annual billing label"),
      bilingualText("offerLabel", "Seasonal-offer label"),
      bilingualText("offerEndsLabel", "Offer-end label"),
      bilingualText("saveLabel", "Per-plan savings label"),
      bilingualText("popularLabel", "Most-popular label"),
      bilingualText("currentPriceLabel", "Current-price label"),
      bilingualText("beforePriceLabel", "Before-price label"),
      bilingualText("missingPriceLabel", "Unavailable-price label"),
      bilingualText("monthlyPeriodLabel", "Monthly period label"),
      bilingualText("yearlyPeriodLabel", "Yearly period label"),
      bilingualText("featuresLabel", "Included-features label"),
      sectionCta("primary", "Comparison action"),
      bilingualText("pricingNote", "Pricing note", "formattedText"),
      {
        key: "showBillingToggle",
        defaultValue: true,
        label: "Show monthly/yearly toggle",
        kind: "boolean",
        target: "config"
      }
    ]
  },
  app_store_links: {
    title: "App Store Links",
    fields: [
      bilingualText("title", "Section title", "textarea"),
      bilingualText("description", "Description", "formattedText"),
      media("mediaId", "Mobile app artwork", ["mobileShowcase"]),
      media("mediaId", "Multi-device artwork", ["storeDownload"]),
      bilingualText("mediaAlt", "Image description"),
      bilingualText("qrLabel", "QR code label", "text", ["mobileShowcase"]),
      bilingualText("qrDescription", "Scan instructions", "textarea", ["mobileShowcase"]),
      {
        defaultValue: "app_store",
        externalLinkTypes: ["APP_STORE"],
        key: "appStoreExternalLinkKey",
        label: "iOS App Store link",
        kind: "externalLink",
        target: "config"
      },
      {
        defaultValue: "google_play",
        externalLinkTypes: ["GOOGLE_PLAY"],
        key: "googlePlayExternalLinkKey",
        label: "Android Google Play link",
        kind: "externalLink",
        target: "config"
      }
    ]
  },
  company_profile_download: {
    title: "Company Profile Download",
    fields: [
      bilingualText("title", "Title", "textarea"),
      bilingualText("description", "Description", "formattedText"),
      media("backgroundMediaId", "Background media"),
      media("pdfMediaId", "Company Profile PDF"),
      bilingualText("buttonLabel", "Button label")
    ]
  }
};
