import { describe, expect, it } from "vitest";

import {
  aboutWidgetEditorConfigs,
  aboutWidgetPresets,
  isAboutWidgetPreset
} from "./about-widget-editor-config";

import {
  readAboutCollection,
  writeAboutCollection,
  type AboutEditorValue
} from "./about-widget-editor-state";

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
      new Set(["accents", "cards_grid", "steps", "bullets", "logos", "workspaceExamples", "badges"])
    );
    for (const collection of collections) {
      expect(collection.localizedFieldConfigs.map((field) => field.key)).toEqual(
        collection.localizedFields
      );
    }
  });

  it("preserves each localized point and a disabled icon backdrop through editor changes", () => {
    const value: AboutEditorValue = {
      config: {},
      contentAr: { bullets: ["التسليم"] },
      contentEn: { bullets: ["Delivery"] },
      status: "DRAFT"
    };
    const points = aboutWidgetEditorConfigs.aboutStory.collections!.find(
      ({ key }) => key === "bullets"
    )!;
    const items = readAboutCollection(value, points);
    const next = writeAboutCollection(value, points, [
      { ...items[0]!, shared: { iconKey: "users", iconColor: "#5938aa" } }
    ]);
    expect(next.contentAr.bullets).toEqual([
      expect.objectContaining({ label: "التسليم", iconKey: "users" })
    ]);
    expect(next.contentEn.bullets).toEqual([
      expect.objectContaining({ label: "Delivery", iconColor: "#5938aa" })
    ]);
    const accents = aboutWidgetEditorConfigs.aboutHero.collections![0]!;
    const item = {
      id: "first",
      localized: {},
      shared: {
        iconKey: "users",
        iconColor: "#8961bb",
        backgroundColor: "#f7f8fa",
        showBackground: false
      }
    };
    expect(
      readAboutCollection(writeAboutCollection(value, accents, [item]), accents)[0]?.shared
    ).toMatchObject(item.shared);
  });

  it("edits the primary action under both grids and shares badge icons across languages", () => {
    for (const key of ["aboutReasons", "aboutPrinciples"] as const) {
      expect(aboutWidgetEditorConfigs[key].actions).toEqual(["primary"]);
      expect(aboutWidgetEditorConfigs[key].collections![0]!.sharedFields).toContain("iconMediaId");
    }
    const badges = aboutWidgetEditorConfigs.aboutCta.collections![0]!;
    expect(badges.sharedFieldConfigs).toContainEqual(
      expect.objectContaining({ kind: "icon", key: "iconKey" })
    );
    expect(badges.sharedFieldConfigs).toContainEqual(
      expect.objectContaining({ kind: "media", key: "iconMediaId" })
    );
    const value: AboutEditorValue = {
      config: {},
      status: "DRAFT",
      contentAr: { badges: ["الوقت"] },
      contentEn: { badges: ["Time"] }
    };
    const [item] = readAboutCollection(value, badges);
    const shared = { iconKey: "clock", iconMediaId: "time-icon" };
    const next = writeAboutCollection(value, badges, [{ ...item!, shared }]);
    expect(next.contentAr.badges).toEqual([expect.objectContaining({ ...shared, label: "الوقت" })]);
    expect(next.contentEn.badges).toEqual([expect.objectContaining({ ...shared, label: "Time" })]);
  });

  it("uses one language-aware image field instead of separate product override pickers", () => {
    const fields = aboutWidgetEditorConfigs.aboutHero.configFields?.filter(
      (field) => field.kind === "media"
    );
    expect(fields?.map((field) => field.key)).toEqual(["mediaId"]);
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
