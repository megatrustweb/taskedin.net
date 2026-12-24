import { describe, expect, it } from "vitest";

import {
  createEmptyFeatureHighlight,
  moveFeatureHighlight,
  readFeatureHighlights,
  writeFeatureHighlights
} from "./feature-highlights-editor-state";
import type { WidgetEditorValue } from "../../features/page-builder/section-editors/registry";

const value: WidgetEditorValue = {
  config: { preserved: true },
  contentAr: {
    featureHighlights: [
      {
        id: "second",
        title: "الثاني",
        heading: "عنوان ثانٍ",
        description: "وصف ثانٍ",
        boardTitle: "لوحة ثانية",
        mediaId: "media-second",
        tone: "orange"
      },
      {
        id: "first",
        actionLabel: "اعرف المزيد",
        actionLink: "/features",
        title: "الأول",
        heading: "عنوان أول",
        description: "وصف أول",
        boardTitle: "لوحة أولى"
      }
    ],
    preservedAr: "يبقى"
  },
  contentEn: {
    featureHighlights: [
      {
        id: "first",
        actionLink: "/features",
        title: "First",
        heading: "First heading",
        description: "First description",
        boardTitle: "First board",
        mediaId: "media-first",
        tone: "purple",
        boardItems: [{ label: "Legacy fallback" }],
        advancedFlag: true
      },
      {
        id: "second",
        actionLabel: "Learn more",
        title: "Second",
        heading: "Second heading",
        description: "Second description",
        boardTitle: "Second board",
        mediaId: "media-second",
        tone: "not-allowed"
      }
    ],
    preservedEn: "stays"
  },
  status: "ACTIVE" as const
};

describe("feature highlights editor state", () => {
  it("keeps custom colors across languages, sources and reorder", () => {
    const items = [
      createEmptyFeatureHighlight("manual", "#0a12bc"),
      { ...createEmptyFeatureHighlight("category", "#aabbcc"), featureCategoryId: "one" },
      { ...createEmptyFeatureHighlight("page", "#EFD230"), featurePageId: "two" }
    ];
    const saved = writeFeatureHighlights(value, moveFeatureHighlight(items, 0, 2));
    expect(readFeatureHighlights(saved).map((item) => item.tone)).toEqual([
      "#aabbcc",
      "#EFD230",
      "#0a12bc"
    ]);
    expect(writeFeatureHighlights(saved, readFeatureHighlights(saved))).toEqual(saved);
  });
  it("stores a category, tone and image independently of feature and manual cards", () => {
    const reference = {
      id: "linked",
      tone: "purple" as const,
      featureCategoryId: "category",
      mediaId: "image"
    };
    const saved = writeFeatureHighlights(value, [
      { ...createEmptyFeatureHighlight("linked"), ...reference }
    ]);
    expect(saved.contentAr.featureHighlights).toEqual([reference]);
    expect(saved.contentEn.featureHighlights).toEqual([reference]);
    const cards = readFeatureHighlights(saved);
    expect(cards[0]).toMatchObject(reference);
    expect(writeFeatureHighlights(saved, cards)).toEqual(saved);
    const cleared = writeFeatureHighlights(saved, [createEmptyFeatureHighlight("linked")]);
    expect(cleared.contentAr.featureHighlights).not.toContainEqual(
      expect.objectContaining({ featureCategoryId: "category" })
    );
  });

  it("preserves whitespace between keystrokes in both languages", () => {
    const items = readFeatureHighlights(value);
    const copy = { ar: "نص عربي ", en: "Two words\n" };
    items[0]!.description = copy;
    const roundTrip = readFeatureHighlights(writeFeatureHighlights(value, items));
    expect(roundTrip[0]!.description).toEqual(copy);
  });
  it("pairs localized content by stable ID and allowlists shared visual settings", () => {
    expect(readFeatureHighlights(value)).toEqual([
      {
        id: "first",
        actionExternalLinkKey: "",
        actionLabel: { ar: "اعرف المزيد", en: "" },
        actionLink: "/features",
        actionPageId: "",
        title: { ar: "الأول", en: "First" },
        heading: { ar: "عنوان أول", en: "First heading" },
        description: { ar: "وصف أول", en: "First description" },
        boardTitle: { ar: "لوحة أولى", en: "First board" },
        mediaId: "media-first",
        preserved: {
          ar: expect.objectContaining({ id: "first", title: "الأول" }),
          en: expect.objectContaining({
            advancedFlag: true,
            boardItems: [{ label: "Legacy fallback" }],
            id: "first",
            title: "First"
          })
        },
        tone: "purple"
      },
      {
        id: "second",
        actionExternalLinkKey: "",
        actionLabel: { ar: "", en: "Learn more" },
        actionLink: "",
        actionPageId: "",
        title: { ar: "الثاني", en: "Second" },
        heading: { ar: "عنوان ثانٍ", en: "Second heading" },
        description: { ar: "وصف ثانٍ", en: "Second description" },
        boardTitle: { ar: "لوحة ثانية", en: "Second board" },
        mediaId: "media-second",
        preserved: {
          ar: expect.objectContaining({ id: "second", title: "الثاني" }),
          en: expect.objectContaining({ id: "second", title: "Second" })
        },
        tone: "orange"
      }
    ]);
  });

  it("serializes shared media and tone identically while preserving unrelated values", () => {
    const items = readFeatureHighlights(value);
    const next = writeFeatureHighlights(value, [items[1]!, items[0]!]);

    expect(next.config).toEqual({ preserved: true });
    expect(next.contentAr.preservedAr).toBe("يبقى");
    expect(next.contentEn.preservedEn).toBe("stays");
    expect(next.contentAr.featureHighlights).toEqual([
      expect.objectContaining({ id: "second", mediaId: "media-second", tone: "orange" }),
      expect.objectContaining({ id: "first", mediaId: "media-first", tone: "purple" })
    ]);
    expect(next.contentEn.featureHighlights).toEqual([
      expect.objectContaining({ id: "second", mediaId: "media-second", tone: "orange" }),
      expect.objectContaining({
        id: "first",
        actionLink: "/features",
        mediaId: "media-first",
        tone: "purple",
        boardItems: [{ label: "Legacy fallback" }],
        advancedFlag: true
      })
    ]);
  });

  it("removes only editor-owned media when an image is cleared", () => {
    const items = readFeatureHighlights(value);
    const first = items[0]!;
    const next = writeFeatureHighlights(value, [{ ...first, mediaId: "" }, items[1]!]);
    const saved = (next.contentEn.featureHighlights as Array<Record<string, unknown>>)[0];

    expect(saved).not.toHaveProperty("mediaId");
    expect(saved).toMatchObject({
      boardItems: [{ label: "Legacy fallback" }],
      advancedFlag: true
    });
  });

  it("creates complete empty records and bounds reorder operations", () => {
    expect(createEmptyFeatureHighlight("feature-new", "pink")).toEqual({
      id: "feature-new",
      actionExternalLinkKey: "",
      actionLabel: { ar: "", en: "" },
      actionLink: "",
      actionPageId: "",
      title: { ar: "", en: "" },
      heading: { ar: "", en: "" },
      description: { ar: "", en: "" },
      boardTitle: { ar: "", en: "" },
      mediaId: "",
      preserved: { ar: {}, en: {} },
      tone: "pink"
    });

    const items = readFeatureHighlights(value);
    expect(moveFeatureHighlight(items, 0, 1).map(({ id }) => id)).toEqual(["second", "first"]);
    expect(moveFeatureHighlight(items, -1, 1)).toEqual(items);
    expect(moveFeatureHighlight(items, 0, 20)).toEqual(items);
  });
});
