import { describe, expect, it } from "vitest";

import {
  createEmptyAboutCollectionItem,
  moveAboutCollectionItem,
  readAboutCollection,
  writeAboutCollection,
  type AboutCollectionSchema,
  type AboutEditorValue
} from "./about-widget-editor-state";

const cardsSchema = {
  key: "cards_grid",
  localizedFields: ["title", "description"],
  sharedFields: ["iconMediaId"]
} as const satisfies AboutCollectionSchema;

const value: AboutEditorValue = {
  config: { presentation: { preset: "aboutReasons" } },
  contentAr: {
    cards_grid: [
      { description: "الوصف الثاني", id: "second", title: "الثاني" },
      { description: "الوصف الأول", iconMediaId: "icon-one", id: "first", title: "الأول" }
    ],
    title: "العنوان"
  },
  contentEn: {
    cards_grid: [
      { description: "First description", iconMediaId: "icon-one", id: "first", title: "First" },
      { description: "Second description", id: "second", title: "Second" }
    ],
    title: "Title"
  },
  status: "ACTIVE"
};

describe("About widget editor state", () => {
  it("pairs independent Arabic and English items by stable ID", () => {
    expect(readAboutCollection(value, cardsSchema)).toEqual([
      {
        id: "first",
        localized: {
          description: { ar: "الوصف الأول", en: "First description" },
          title: { ar: "الأول", en: "First" }
        },
        shared: { iconMediaId: "icon-one" }
      },
      {
        id: "second",
        localized: {
          description: { ar: "الوصف الثاني", en: "Second description" },
          title: { ar: "الثاني", en: "Second" }
        },
        shared: { iconMediaId: "" }
      }
    ]);
  });

  it("writes shared fields into both languages without replacing section content", () => {
    const items = readAboutCollection(value, cardsSchema);
    const first = items[0];
    if (!first) throw new Error("Expected the first card.");
    items[0] = {
      ...first,
      localized: {
        ...first.localized,
        title: { ar: "عنوان مستقل", en: "Independent title" }
      },
      shared: { iconMediaId: "replacement-icon" }
    };

    const next = writeAboutCollection(value, cardsSchema, items);

    expect(next.contentAr.title).toBe("العنوان");
    expect(next.contentEn.title).toBe("Title");
    expect((next.contentAr.cards_grid as Array<{ title: string }>)[0]?.title).toBe("عنوان مستقل");
    expect((next.contentEn.cards_grid as Array<{ title: string }>)[0]?.title).toBe(
      "Independent title"
    );
    for (const language of [next.contentAr, next.contentEn]) {
      expect(language.cards_grid).toEqual(
        expect.arrayContaining([expect.objectContaining({ iconMediaId: "replacement-icon" })])
      );
    }
  });

  it("adds, reorders, and removes one synchronized item sequence", () => {
    const items = [
      ...readAboutCollection(value, cardsSchema),
      createEmptyAboutCollectionItem("third", cardsSchema)
    ];
    const reordered = moveAboutCollectionItem(items, 2, 0);
    const next = writeAboutCollection(value, cardsSchema, reordered.slice(0, 2));

    expect(reordered.map((item) => item.id)).toEqual(["third", "first", "second"]);
    expect((next.contentAr.cards_grid as Array<{ id: string }>).map((item) => item.id)).toEqual([
      "third",
      "first"
    ]);
    expect((next.contentEn.cards_grid as Array<{ id: string }>).map((item) => item.id)).toEqual([
      "third",
      "first"
    ]);
  });
});
