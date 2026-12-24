import { describe, expect, it } from "vitest";
import { blockMetadata } from "./block-metadata.ts";
import {
  blockBackgroundDefault,
  deviceHeroDecorations,
  deviceHeroLayers,
  readSectionBackground,
  sectionColorPresets,
  sectionDecorationKinds,
  sectionFillCss,
  sectionGradientPresets,
  type SectionDecoration,
  type SectionFill
} from "./section-background.ts";
import { sectionBackgroundSchema } from "./section-background-schema.ts";

const dots: SectionDecoration = {
  kind: "gridDots",
  color: "#71509c",
  opacity: 25,
  scale: 100,
  animated: false
};
const stops = [
  { color: "#FeFefa", position: 0 },
  { color: "#71509c", position: 36 },
  { color: "#6ebbb9", position: 100 }
];
const linear = { type: "linear", angle: 135, stops } as const;
const radial = { type: "radial", x: 25, y: 70, stops } as const;

describe("section background layers", () => {
  it("restricts reverse direction to the scroll mask and retains legacy values", () => {
    const layer = { ...dots, kind: "scrollMask", animated: true };
    const accepts = (value: object) =>
      sectionBackgroundSchema.safeParse({ version: 1, decorations: [value] }).success;
    expect(accepts(layer)).toBe(true);
    expect(accepts({ ...layer, reverse: true })).toBe(true);
    expect(accepts({ ...layer, reverse: "false" })).toBe(false);
    expect(accepts({ ...dots, reverse: true })).toBe(false);
  });
  it("uses a soft Checklist fill independently of the particle layer and old shell preset", () => {
    expect(blockBackgroundDefault("home.benefits.mediaSplit", "gradientGlow")).toMatchObject({
      fill: { type: "solid", color: "#f7f5fa" },
      decorations: [
        { kind: "splitGlow", opacity: 11, scale: 100, animated: false },
        { kind: "gravity", opacity: 35, animated: true }
      ]
    });
  });

  it("retains the Device Hero paint order and original orb tints as editable layers", () => {
    const hero = blockBackgroundDefault("home.hero.homeHeroV2");
    expect(sectionBackgroundSchema.parse(hero).decorations).toMatchObject([
      { kind: "sineGrid", color: "#f7f3fe", opacity: 100 },
      { kind: "leftOrb", color: "#7c3aed", opacity: 18, scale: 100, animated: false },
      { kind: "rightOrb", color: "#06b6d4", opacity: 14, scale: 100, animated: false },
      { kind: "floatingShapes" }
    ]);
  });

  it("reads old Device Hero placeholder layers without overwriting explicit edits", () => {
    const original = deviceHeroDecorations();
    const saved = original.map((item) =>
      item.kind === "sineGrid" ? { ...item, color: "#71509c", opacity: 42 } : item
    );
    expect(deviceHeroLayers(saved)).toEqual(original);
    expect(saved[0]?.opacity).toBe(42);
    expect(deviceHeroLayers([])).toEqual([]);
    const edited = original.map((item) => ({ ...item, scale: 140 }));
    expect(deviceHeroLayers(edited)).toBe(edited);
  });

  it("keeps missing paint, no decorations and multiple ordered overlays distinct", () => {
    expect(readSectionBackground(undefined)).toBeUndefined();
    for (const spec of [
      { decorations: [] },
      { fill: linear },
      { fill: radial, decorations: [] },
      { version: 1, decorations: [dots, { ...dots, kind: "sineGrid", animated: true }] }
    ]) {
      expect(sectionBackgroundSchema.parse(spec)).toEqual(spec);
      expect(readSectionBackground(spec)).toEqual(spec);
    }
  });

  it("uses the same deterministic CSS for swatches, preview and server rendering", () => {
    expect(sectionFillCss({ type: "solid", color: "#6ebbb9" })).toBe("#6ebbb9");
    expect(sectionFillCss(linear)).toBe(
      "linear-gradient(135deg, #FeFefa 0%, #71509c 36%, #6ebbb9 100%)"
    );
    expect(sectionFillCss(radial)).toBe(
      "radial-gradient(circle at 25% 70%, #FeFefa 0%, #71509c 36%, #6ebbb9 100%)"
    );
    expect(sectionFillCss({ type: "solid", color: "url(https://example.invalid/test)" })).toBe(
      "transparent"
    );
  });

  it("only offers shared colors in palettes and preserves single-use colors on the relevant blocks", () => {
    expect(new Set(sectionColorPresets).size).toBe(sectionColorPresets.length);
    for (const hex of sectionColorPresets) expect(hex).toMatch(/^#[a-f0-9]{6}$/);
    expect(sectionColorPresets).not.toContain("#25212a");
    expect(blockBackgroundDefault("home.feature_listing.capabilityColumns").fill).toEqual({
      type: "solid",
      color: "#25212a"
    });
    for (const { fill } of sectionGradientPresets) {
      expect(readSectionBackground({ fill })).toBeDefined();
      for (const stop of fill.stops) expect(sectionColorPresets).toContain(stop.color);
    }
    expect(new Set(sectionGradientPresets.map(({ fill }) => fill.type))).toEqual(
      new Set(["linear", "radial"])
    );
  });

  it("derives independent, valid editing seeds for every registered Block", () => {
    for (const key of Object.keys(blockMetadata)) {
      for (const legacy of [
        undefined,
        "gradientGlow",
        "gridDots",
        "soft",
        "brand",
        "floatingShapes",
        "none"
      ]) {
        const seed = blockBackgroundDefault(key, legacy);
        expect(readSectionBackground(seed), key).toBeDefined();
        expect(seed.fill, key).toBeDefined();
      }
    }
    for (const kind of sectionDecorationKinds) {
      expect(readSectionBackground({ decorations: [{ ...dots, kind }] })).toBeDefined();
    }
  });

  it("rejects malformed and out-of-range paint before writing or interpolation", () => {
    for (const fill of [
      { type: "image", url: "https://example.invalid" },
      { type: "solid", color: "red" },
      { type: "solid", color: "#ffffff; color: red" },
      { ...linear, angle: -1 },
      { ...linear, angle: 361 },
      { ...linear, angle: 0.1 },
      { ...radial, x: "2" },
      { ...radial, y: NaN },
      { ...radial, x: 101 },
      { ...radial, stops: [stops[0]] },
      { ...linear, stops: [...stops, ...stops] },
      { ...linear, stops: [stops[0], stops[0]] },
      { ...linear, stops: [...stops].reverse() },
      { ...linear, stops: [stops[0], { ...stops[1], color: "var(--unsafe)" }] },
      { ...linear, stops: [stops[0], { ...stops[1], position: 101 }] },
      { ...radial, css: "display:none" }
    ]) {
      expect(sectionBackgroundSchema.safeParse({ fill }).success).toBe(false);
      expect(readSectionBackground({ fill })).toBeUndefined();
      expect(sectionFillCss(fill as SectionFill)).toBe("transparent");
    }
  });

  it("requires plain data, known fields and up to four distinct bounded decorations", () => {
    for (const value of [
      null,
      {},
      [],
      { version: 2, fill: linear },
      { fill: linear, css: "" },
      { decorations: "none" },
      JSON.parse('{"decorations":[],"__proto__":{}}'),
      { decorations: [dots, dots] },
      { decorations: sectionDecorationKinds.slice(0, 5).map((kind) => ({ ...dots, kind })) },
      ...[
        { kind: "unknown" },
        { scale: 24 },
        { scale: 201 },
        { opacity: 101 },
        { opacity: -1 },
        { opacity: Infinity },
        { animated: "yes" },
        { color: "#fff" },
        { source: "image.png" }
      ].map((changes) => ({ decorations: [{ ...dots, ...changes }] }))
    ]) {
      expect(sectionBackgroundSchema.safeParse(value).success).toBe(false);
      expect(readSectionBackground(value)).toBeUndefined();
    }
  });
});
