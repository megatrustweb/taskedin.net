import type { AboutCollectionSchema } from "./about-widget-editor-state";

export const aboutWidgetPresets = [
  "aboutHero",
  "aboutReasons",
  "aboutOriginTimeline",
  "aboutStory",
  "aboutPrinciples",
  "aboutProductSpotlight",
  "aboutCapabilities",
  "aboutResults",
  "aboutBrands",
  "aboutCta"
] as const;

export type AboutWidgetPreset = (typeof aboutWidgetPresets)[number];
export type AboutLocalizedFieldKind = "text" | "textarea" | "formattedText";

export type AboutLocalizedFieldConfig = {
  key: string;
  kind?: AboutLocalizedFieldKind;
  label: string;
};

export type AboutSharedFieldConfig = {
  key: string;
  kind: "media" | "metric" | "logoIcon" | "logoTone";
  label: string;
};

export type AboutCollectionConfig = AboutCollectionSchema & {
  addLabel: string;
  itemLabel: string;
  localizedFieldConfigs: readonly AboutLocalizedFieldConfig[];
  sharedFieldConfigs?: readonly AboutSharedFieldConfig[];
  title: string;
};

export type AboutWidgetEditorConfig = {
  actions?: readonly ("primary" | "secondary")[];
  collections?: readonly AboutCollectionConfig[];
  configFields?: readonly AboutSharedFieldConfig[];
  sectionFields: readonly AboutLocalizedFieldConfig[];
  title: string;
};

const headingFields = [
  { key: "eyebrow", label: "Eyebrow" },
  { key: "title", kind: "textarea", label: "Section title" },
  { key: "description", kind: "formattedText", label: "Description" }
] as const satisfies readonly AboutLocalizedFieldConfig[];

const mediaAlt = { key: "mediaAlt", label: "Image description" };

const localizedMediaFields = [
  { key: "mediaId", kind: "media", label: "Shared product media fallback" },
  { key: "mediaIdEn", kind: "media", label: "English product media override" },
  { key: "mediaIdAr", kind: "media", label: "Arabic product media override" }
] as const satisfies readonly AboutSharedFieldConfig[];

const descriptiveCards = {
  addLabel: "Add card",
  itemLabel: "Card",
  key: "cards_grid",
  localizedFieldConfigs: [
    { key: "title", label: "Card title" },
    { key: "description", kind: "formattedText", label: "Card description" }
  ],
  localizedFields: ["title", "description"],
  sharedFieldConfigs: [{ key: "iconMediaId", kind: "media", label: "Card icon" }],
  sharedFields: ["iconMediaId"],
  title: "Cards"
} as const satisfies AboutCollectionConfig;

const timeline = {
  addLabel: "Add milestone",
  itemLabel: "Milestone",
  key: "steps",
  localizedFieldConfigs: [
    { key: "dateLabel", label: "Milestone date" },
    { key: "label", label: "Milestone label" },
    { key: "title", label: "Milestone title" },
    { key: "description", kind: "formattedText", label: "Milestone description" }
  ],
  localizedFields: ["dateLabel", "label", "title", "description"],
  sharedFieldConfigs: [{ key: "mediaId", kind: "media", label: "Milestone product media" }],
  sharedFields: ["mediaId"],
  title: "Origin milestones"
} as const satisfies AboutCollectionConfig;

const capabilityCards = {
  ...descriptiveCards,
  localizedFieldConfigs: [
    { key: "title", label: "Collapsed label" },
    { key: "heading", label: "Expanded heading" },
    { key: "description", kind: "formattedText", label: "Capability description" }
  ],
  localizedFields: ["title", "heading", "description"],
  sharedFieldConfigs: [
    { key: "iconMediaId", kind: "media", label: "Capability icon" },
    { key: "mediaId", kind: "media", label: "Expanded product media" }
  ],
  sharedFields: ["iconMediaId", "mediaId"],
  title: "Capability cards"
} as const satisfies AboutCollectionConfig;

const storyBullets = {
  addLabel: "Add point",
  itemLabel: "Point",
  key: "bullets",
  localizedFieldConfigs: [{ key: "label", kind: "formattedText", label: "Point" }],
  localizedFields: ["label"],
  title: "Story check points"
} as const satisfies AboutCollectionConfig;

const storySteps = {
  addLabel: "Add story step",
  itemLabel: "Story step",
  key: "steps",
  localizedFieldConfigs: [
    { key: "label", label: "Step title" },
    { key: "description", kind: "formattedText", label: "Step description" }
  ],
  localizedFields: ["label", "description"],
  title: "Story visual steps"
} as const satisfies AboutCollectionConfig;

const productCallouts = {
  addLabel: "Add callout",
  itemLabel: "Callout",
  key: "bullets",
  localizedFieldConfigs: [{ key: "label", kind: "formattedText", label: "Callout" }],
  localizedFields: ["label"],
  title: "Product callouts"
} as const satisfies AboutCollectionConfig;

const results = {
  ...descriptiveCards,
  localizedFieldConfigs: [
    { key: "value", label: "Approved value or TBD" },
    { key: "title", label: "Outcome title" },
    { key: "description", kind: "formattedText", label: "Outcome description" }
  ],
  localizedFields: ["value", "title", "description"],
  sharedFieldConfigs: [],
  sharedFields: [],
  title: "Outcome cards"
} as const satisfies AboutCollectionConfig;

const logos = {
  addLabel: "Add approved logo",
  itemLabel: "Logo",
  key: "logos",
  localizedFieldConfigs: [{ key: "label", label: "Accessible brand label" }],
  localizedFields: ["label"],
  sharedFieldConfigs: [{ key: "mediaId", kind: "media", label: "Approved logo media" }],
  sharedFields: ["mediaId"],
  title: "Approved customer logos"
} as const satisfies AboutCollectionConfig;

const badges = {
  addLabel: "Add benefit badge",
  itemLabel: "Benefit badge",
  key: "badges",
  localizedFieldConfigs: [{ key: "label", label: "Badge label" }],
  localizedFields: ["label"],
  title: "Optional benefit badges"
} as const satisfies AboutCollectionConfig;

export const aboutWidgetEditorConfigs: Record<AboutWidgetPreset, AboutWidgetEditorConfig> = {
  aboutHero: {
    actions: ["primary", "secondary"],
    configFields: localizedMediaFields,
    sectionFields: [...headingFields, mediaAlt],
    title: "About hero"
  },
  aboutReasons: {
    collections: [descriptiveCards],
    sectionFields: headingFields,
    title: "Why Taskedin"
  },
  aboutOriginTimeline: {
    collections: [timeline],
    sectionFields: headingFields,
    title: "Origin timeline"
  },
  aboutStory: {
    collections: [storyBullets, storySteps],
    sectionFields: headingFields,
    title: "Our story"
  },
  aboutPrinciples: {
    collections: [{ ...descriptiveCards, title: "Principle cards" }],
    sectionFields: headingFields,
    title: "Principles"
  },
  aboutProductSpotlight: {
    collections: [productCallouts],
    actions: ["primary", "secondary"],
    configFields: localizedMediaFields,
    sectionFields: [...headingFields, mediaAlt],
    title: "Product spotlight"
  },
  aboutCapabilities: {
    collections: [capabilityCards],
    actions: ["primary", "secondary"],
    sectionFields: headingFields,
    title: "Capabilities"
  },
  aboutResults: {
    collections: [results],
    sectionFields: headingFields,
    title: "Results"
  },
  aboutBrands: {
    collections: [logos],
    sectionFields: headingFields,
    title: "Brands"
  },
  aboutCta: {
    collections: [badges],
    actions: ["primary", "secondary"],
    sectionFields: headingFields,
    title: "About call to action"
  }
};

export function isAboutWidgetPreset(value: unknown): value is AboutWidgetPreset {
  return typeof value === "string" && aboutWidgetPresets.includes(value as AboutWidgetPreset);
}
