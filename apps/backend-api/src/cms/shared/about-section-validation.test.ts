import { describe, expect, it } from "vitest";
import { normalizeSectionConfig } from "./section-config-validation.js";
import { normalizeSectionContent } from "./section-content-validation.js";

describe("About content", () => {
  it.each(["aboutHero", "contactHero"])(
    "keeps %s floating icons synchronized, allowlisted and limited to five",
    (preset) => {
      const settings = { presentation: { preset, widgetKey: "inner_hero" } };
      const accents = Array.from({ length: 5 }, (_, index) => ({
        id: String(index),
        iconKey: "users"
      }));
      const check = (value: unknown) =>
        normalizeSectionContent("inner_hero", { accents: value }, { accents: value }, settings);
      const customized = [
        { ...accents[0], iconColor: "#6750A4", showBackground: false, backgroundColor: "#f8fafc" }
      ];
      expect(check(customized).contentAr.accents).toEqual(customized);
      expect(() => check([{ ...customized[0], backgroundColor: "url(image.png)" }])).toThrow();
      expect(() => check([{ ...customized[0], iconColor: "inherit" }])).toThrow();
      expect(() => check([{ ...customized[0], showBackground: "false" }])).toThrow();
      expect(check([]).contentEn.accents).toEqual([]);
      expect(check([{ id: "icon", iconMediaId: "media" }]).contentEn.accents).toEqual([
        { id: "icon", iconMediaId: "media" }
      ]);
      expect(check(accents).contentEn.accents).toEqual(accents);
      expect(() => check([...accents, { id: "6", iconKey: "users" }])).toThrow();
      expect(() => check([{ id: "1", iconKey: "custom" }])).toThrow();
      expect(() =>
        normalizeSectionContent("inner_hero", { accents }, { accents: [] }, settings)
      ).toThrow();
    }
  );
  it("allows bilingual point labels but validates and synchronizes the selected icon", () => {
    const settings = { presentation: { preset: "aboutStory", widgetKey: "rich_text" } };
    const point = { id: "owner", iconKey: "users", iconColor: "#3322bb", label: "Owners" };
    const check = (other: Record<string, unknown>) =>
      normalizeSectionContent("rich_text", { bullets: [other] }, { bullets: [point] }, settings);
    expect(check({ ...point, label: "المسؤولون" }).contentEn.bullets).toEqual([point]);
    expect(() => check({ ...point, iconKey: "badge-check" })).toThrow();
    expect(() => check({ ...point, iconColor: "var(--red)" })).toThrow();
    const old = { bullets: ["First"] };
    expect(normalizeSectionContent("rich_text", old, old, settings).contentEn.bullets).toEqual([
      "First"
    ]);
  });
  it.each([
    ["cta_banner", "aboutCta", "badges"],
    ["cards_grid", "aboutReasons", "cards_grid"]
  ] as const)("validates synchronized %s gallery choices", (renderer, preset, key) => {
    const settings = { presentation: { widgetKey: renderer, preset } };
    const content = (iconKey: string, label: string) => ({
      [key]: [{ id: "delivery", label, iconKey }]
    });
    const write = (ar: string, en: string) =>
      normalizeSectionContent(renderer, content(ar, "التسليم"), content(en, "Handoff"), settings);
    expect(write("clock", "clock").contentAr).toEqual(content("clock", "التسليم"));
    expect(() => write("clock", "target")).toThrow();
    expect(() => write("unregistered", "unregistered")).toThrow();
  });

  it("validates the timing and mode of the capability rail", () => {
    const check = (config: Record<string, unknown>) =>
      normalizeSectionConfig("cards_grid", {
        presentation: {
          widgetKey: "cards_grid",
          preset: "aboutCapabilities",
          motion: "reveal",
          intensity: 35
        },
        ...config
      });
    expect(check({ autoplay: true, loop: false, autoplayIntervalMs: 5000 })).toMatchObject({
      autoplay: true,
      loop: false,
      autoplayIntervalMs: 5000
    });
    const pauses = { pauseOnHover: true, pauseOnHold: false, autoplayIntervalMs: 5001 };
    expect(check(pauses)).toMatchObject(pauses);
    expect(() => check({ pauseOnHover: "true" })).toThrow();
    expect(() => check({ pauseOnHold: 0 })).toThrow();
    expect(() => check({ autoplayIntervalMs: 100 })).toThrow();
    expect(() => check({ loop: "false" })).toThrow();
  });
  it("accepts a named tone or a color and prevents ambiguous feature sources", () => {
    const settings = { presentation: { preset: "aboutCapabilities", widgetKey: "cards_grid" } };
    const check = (card: Record<string, unknown>) => {
      const content = { cards_grid: [card] };
      return normalizeSectionContent("cards_grid", content, content, settings);
    };
    for (const tone of ["orange", "lavender", "#2277ff"])
      expect(check({ tone }).contentAr.cards_grid).toEqual([{ tone }]);
    expect(() => check({ tone: "initial" })).toThrow();
    expect(() => check({ featurePageId: "page", featureCategoryId: "cat" })).toThrow();
    expect(() => check({ link: "javascript:alert(1)" })).toThrow();
  });
});
