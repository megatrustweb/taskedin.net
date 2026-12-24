import { describe, expect, it } from "vitest";

import type { WidgetEditorValue } from "../../features/page-builder/section-editors/registry";
import { colorTone, logoColors, solutionColors, toneColor } from "./home-tone-presets";
import {
  createEmptySolutionSlide,
  createEmptySolutionTab,
  moveSolutionItem,
  readSolutionTabs,
  writeSolutionTabs
} from "./solution-tabs-editor-state";

const value: WidgetEditorValue = {
  config: { autoplay: true, presentation: { preset: "solutionTabs" } },
  contentAr: {
    preservedAr: "يبقى",
    solutions: [
      {
        ctaLabel: "ابدأ",
        visual: { title: "عرض بديل" },
        externalLinkKey: "free_trial",
        id: "marketing",
        slides: [
          { id: "marketing-two", label: "الصورة الثانية", mediaId: "media-two" },
          { id: "marketing-one", label: "الصورة الأولى", mediaId: "media-one" }
        ],
        tabLabel: "التسويق",
        tags: ["الحملات"],
        title: "نسّق حملاتك",
        tone: "purple"
      }
    ]
  },
  contentEn: {
    preservedEn: "stays",
    solutions: [
      {
        ctaLabel: "Get started",
        visual: { title: "Fallback visual" },
        externalLinkKey: "free_trial",
        id: "marketing",
        slides: [
          { id: "marketing-one", label: "First image", mediaId: "media-one" },
          { id: "marketing-two", label: "Second image", mediaId: "media-two" }
        ],
        tabLabel: "Marketing",
        tags: ["Campaigns"],
        title: "Coordinate campaigns",
        tone: "purple"
      }
    ]
  },
  status: "ACTIVE"
};

describe("solution tabs editor state", () => {
  it("keeps named presets and round trips a custom color in both languages", () => {
    expect(colorTone(solutionColors, "#7C3AED")).toBe("purple");
    expect(toneColor(logoColors, "cyan")).toBe("#1887a0");
    const edited = readSolutionTabs(value);
    edited[0]!.tone = colorTone(solutionColors, "#BC8767");
    const next = writeSolutionTabs(value, edited);
    for (const locale of [next.contentAr, next.contentEn]) {
      expect(locale.solutions).toMatchObject([{ tone: "#bc8767" }]);
    }
    expect(readSolutionTabs(next)[0]?.tone).toBe("#bc8767");
  });

  it("pairs bilingual tabs and nested slides by stable IDs", () => {
    expect(readSolutionTabs(value)).toEqual([
      expect.objectContaining({
        ctaLabel: { ar: "ابدأ", en: "Get started" },
        externalLinkKey: "free_trial",
        id: "marketing",
        slides: [
          {
            id: "marketing-one",
            label: { ar: "الصورة الأولى", en: "First image" },
            mediaId: "media-one"
          },
          {
            id: "marketing-two",
            label: { ar: "الصورة الثانية", en: "Second image" },
            mediaId: "media-two"
          }
        ],
        tabLabel: { ar: "التسويق", en: "Marketing" },
        tags: { ar: ["الحملات"], en: ["Campaigns"] },
        title: { ar: "نسّق حملاتك", en: "Coordinate campaigns" },
        tone: "purple"
      })
    ]);
  });

  it("writes one synchronized order while preserving section-level content and config", () => {
    const tabs = readSolutionTabs(value);
    const nextTab = createEmptySolutionTab("operations");
    nextTab.tone = "teal";
    nextTab.slides = [createEmptySolutionSlide("operations-slide-1")];
    const next = writeSolutionTabs(value, [nextTab, tabs[0]!]);

    expect(next.config).toEqual(value.config);
    expect(next.contentAr.preservedAr).toBe("يبقى");
    expect(next.contentEn.preservedEn).toBe("stays");
    expect(next.contentAr.solutions).toMatchObject([{}, { visual: { title: "عرض بديل" } }]);
    expect(next.contentEn.solutions).toMatchObject([{}, { visual: { title: "Fallback visual" } }]);
    for (const content of [next.contentAr, next.contentEn]) {
      expect((content.solutions as Array<{ id: string }>).map(({ id }) => id)).toEqual([
        "operations",
        "marketing"
      ]);
      expect(content.solutions).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            id: "marketing",
            externalLinkKey: "free_trial",
            tone: "purple"
          })
        ])
      );
    }
  });

  it("creates empty records and keeps reordering bounded", () => {
    expect(createEmptySolutionTab("new-tab")).toMatchObject({
      id: "new-tab",
      slides: [],
      tone: "teal"
    });
    expect(createEmptySolutionSlide("new-slide")).toEqual({
      id: "new-slide",
      label: { ar: "", en: "" },
      mediaId: ""
    });
    const items = ["one", "two", "three"];
    expect(moveSolutionItem(items, 2, 0)).toEqual(["three", "one", "two"]);
    expect(moveSolutionItem(items, -1, 2)).toEqual(items);
  });
});
