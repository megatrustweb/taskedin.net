import { describe, expect, it } from "vitest";

import {
  aboutWidgetEditorConfigs,
  aboutWidgetPresets,
  isAboutWidgetPreset
} from "./about-widget-editor-config";

describe("About widget editor configuration", () => {
  it("registers one structured editor for every About presentation preset", () => {
    expect(Object.keys(aboutWidgetEditorConfigs)).toEqual(aboutWidgetPresets);
    for (const preset of aboutWidgetPresets) {
      expect(aboutWidgetEditorConfigs[preset].sectionFields.length).toBeGreaterThan(0);
      expect(isAboutWidgetPreset(preset)).toBe(true);
    }
    expect(isAboutWidgetPreset("showcaseSlider")).toBe(false);
  });

  it("uses structured collections for every repeated About field", () => {
    const collections = Object.values(aboutWidgetEditorConfigs).flatMap(
      (config) => config.collections ?? []
    );

    expect(new Set(collections.map((collection) => collection.key))).toEqual(
      new Set(["cards_grid", "steps", "bullets", "logos", "badges"])
    );
    for (const collection of collections) {
      expect(collection.localizedFieldConfigs.map((field) => field.key)).toEqual(
        collection.localizedFields
      );
    }
  });

  it("offers shared fallback plus Arabic and English media overrides for product visuals", () => {
    for (const preset of ["aboutHero", "aboutProductSpotlight"] as const) {
      expect(aboutWidgetEditorConfigs[preset].configFields).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ key: "mediaId" }),
          expect.objectContaining({ key: "mediaIdAr" }),
          expect.objectContaining({ key: "mediaIdEn" })
        ])
      );
    }
  });

  it("keeps managed descriptions on the allowlisted formatting editor", () => {
    for (const config of Object.values(aboutWidgetEditorConfigs)) {
      const description = config.sectionFields.find((field) => field.key === "description");
      if (description) expect(description.kind).toBe("formattedText");
      for (const collection of config.collections ?? []) {
        const itemDescription = collection.localizedFieldConfigs.find(
          (field) => field.key === "description"
        );
        if (itemDescription) expect(itemDescription.kind).toBe("formattedText");
      }
    }
  });

  it("lets editors replace each timeline placeholder date independently per language", () => {
    const timeline = aboutWidgetEditorConfigs.aboutOriginTimeline.collections?.find(
      (collection) => collection.key === "steps"
    );

    expect(timeline?.localizedFields).toContain("dateLabel");
    expect(timeline?.localizedFieldConfigs).toContainEqual({
      key: "dateLabel",
      label: "Milestone date"
    });
  });
});
