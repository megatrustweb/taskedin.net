import type { AboutCollectionSchema } from "./about-widget-editor-state";

export const aboutWidgetPresets = [
  "aboutHero",
  "aboutReasons",
  "aboutOriginTimeline",
  "aboutStory",
  "aboutPrinciples",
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
  kind: "icon" | "media" | "speakerPhoto" | "metric" | "logoIcon" | "logoTone";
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
  { key: "mediaId", kind: "media", label: "Product media" }
] as const satisfies readonly AboutSharedFieldConfig[];

export const heroAccentsCollection = {
  key: "accents",
  title: "Floating icons",
  addLabel: "Add icon",
  itemLabel: "Icon",
  localizedFields: [],
  localizedFieldConfigs: [],
  sharedFields: ["iconKey", "iconMediaId", "iconColor", "backgroundColor", "showBackground"]
} as const satisfies AboutCollectionConfig;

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
    { key: "description", kind: "formattedText", label: "Capability description" },
    { key: "ctaLabel", label: "Button label" }
  ],
  localizedFields: ["title", "heading", "description", "ctaLabel"],
  sharedFieldConfigs: [
    { key: "iconMediaId", kind: "media", label: "Capability icon" },
    { key: "mediaId", kind: "media", label: "Expanded product media" }
  ],
  sharedFields: [
    "iconMediaId",
    "mediaId",
    "tone",
    "featurePageId",
    "featureCategoryId",
    "link",
    "ctaPageId",
    "externalLinkKey"
  ],
  title: "Capability cards"
} as const satisfies AboutCollectionConfig;

const storyBullets = {
  addLabel: "Add point",
  itemLabel: "Point",
  key: "bullets",
  stringField: "label",
  localizedFieldConfigs: [{ key: "label", kind: "formattedText", label: "Point" }],
  localizedFields: ["label"],
  sharedFields: ["iconKey", "iconMediaId", "iconColor"],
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

const results = {
  ...descriptiveCards,
  localizedFieldConfigs: [
    { key: "value", label: "Value to display" },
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
  sharedFieldConfigs: [
    { key: "mediaId", kind: "media", label: "Approved logo media" },
    { key: "iconKey", kind: "logoIcon", label: "Fallback icon" },
    { key: "tone", kind: "logoTone", label: "Icon color" }
  ],
  sharedFields: ["mediaId", "iconKey", "tone"],
  title: "Approved customer logos"
} as const satisfies AboutCollectionConfig;

const workspaceExamples = {
  addLabel: "Add example",
  itemLabel: "Example",
  key: "workspaceExamples",
  localizedFieldConfigs: [
    { key: "label", label: "Example title" },
    { key: "description", kind: "formattedText", label: "Description" }
  ],
  localizedFields: ["label", "description"],
  sharedFields: ["iconKey"],
  sharedFieldConfigs: [{ key: "iconKey", kind: "icon", label: "Icon" }],
  title: "Workspace examples"
} as const satisfies AboutCollectionConfig;

const badges = {
  addLabel: "Add benefit badge",
  itemLabel: "Benefit badge",
  key: "badges",
  stringField: "label",
  sharedFields: ["iconKey", "iconMediaId"],
  sharedFieldConfigs: [
    { key: "iconKey", kind: "icon", label: "Icon" },
    { key: "iconMediaId", kind: "media", label: "Badge image" }
  ],
  localizedFieldConfigs: [{ key: "label", label: "Badge label" }],
  localizedFields: ["label"],
  title: "Optional benefit badges"
} as const satisfies AboutCollectionConfig;

export const aboutWidgetEditorConfigs: Record<AboutWidgetPreset, AboutWidgetEditorConfig> = {
  aboutHero: {
    collections: [heroAccentsCollection],
    actions: ["primary", "secondary"],
    configFields: localizedMediaFields,
    sectionFields: [...headingFields, mediaAlt],
    title: "About hero"
  },
  aboutReasons: {
    actions: ["primary"],
    collections: [
      {
        ...descriptiveCards,
        sharedFields: ["iconKey", "iconMediaId"],
        sharedFieldConfigs: [
          { key: "iconKey", kind: "icon", label: "Icon" },
          ...descriptiveCards.sharedFieldConfigs
        ]
      }
    ],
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
    actions: ["primary"],
    collections: [
      {
        ...descriptiveCards,
        sharedFields: [...descriptiveCards.sharedFields, "showBorderGlow"],
        title: "Principle cards"
      }
    ],
    sectionFields: headingFields,
    title: "Principles"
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
    collections: [logos, workspaceExamples],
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
