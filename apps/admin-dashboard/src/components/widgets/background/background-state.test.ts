import {
  blockBackgroundDefault,
  isSectionBackground,
  sectionDecorationKinds,
  type SectionFill
} from "@taskedin/shared-types-validation/section-background";
import { describe, expect, it } from "vitest";
import type { SectionEditorValue } from "../../../features/page-builder/section-editors/types";
import {
  addStop,
  chooseFill,
  moveLayer,
  parseHex,
  toggleDecoration,
  withBackground
} from "./background-state";

describe("section background editing", () => {
  it("restores the original palette and ordering after removing and adding a layer", () => {
    for (const key of ["home.hero.homeHeroV2", "home.benefits.mediaSplit"]) {
      const original = blockBackgroundDefault(key).decorations!;
      for (const { kind } of original) {
        const removed = toggleDecoration(original, kind, original);
        expect(toggleDecoration(removed, kind, original)).toEqual(original);
      }
    }
  });

  const solid: SectionFill = { type: "solid", color: "#abcdef" };
  it("keeps original design settings, content and unrelated properties on independent changes and resets", () => {
    const source: SectionEditorValue = {
      status: "ACTIVE",
      contentAr: { title: "تجربة" },
      contentEn: { title: "Test" },
      config: {
        presentation: { preset: "homeHeroV2", background: "gridDots" },
        mediaId: "hero-image"
      }
    };
    const clearLayers = withBackground(source, { decorations: [] });
    expect(clearLayers.config.sectionBackground).toEqual({ version: 1, decorations: [] });
    const filled = withBackground(clearLayers, { fill: solid, decorations: [] });
    expect(filled.config.sectionBackground).toEqual({ version: 1, fill: solid, decorations: [] });
    const restored = withBackground(filled, { fill: solid });
    expect(restored.config.sectionBackground).toEqual({ version: 1, fill: solid });
    expect(withBackground(restored, {})).toEqual(source);
    expect(source.config).not.toHaveProperty("sectionBackground");
  });
  it("accepts pasted hex values but rejects untrusted fragments", () => {
    for (const value of ["ABCdef", "#aBcDef", "  #abcdef "])
      expect(parseHex(value)).toBe("#abcdef");
    for (const value of [
      "#abc",
      "#aabbccdd",
      "var(--primary)",
      "url(a)",
      "javascript:alert(1)",
      "##abcdef",
      "#abczz0"
    ])
      expect(parseHex(value)).toBeNull();
  });
  it("uses the selected solid as the first stop and preserves colors between gradient modes", () => {
    const start = chooseFill("linear", solid);
    expect(start).toMatchObject({
      type: "linear",
      stops: [{ color: solid.color, position: 0 }, { position: 100 }]
    });
    expect(chooseFill("solid", start)).toEqual(solid);
    const radial = chooseFill("radial", start);
    if (radial.type !== "radial" || start.type !== "linear") throw Error("gradient required");
    expect(radial.stops).toEqual(start.stops);
    expect(isSectionBackground({ fill: radial })).toBe(true);
  });
  it("inserts a blended midpoint and never writes duplicate positions or a sixth stop", () => {
    const stops = [
      { color: "#000000", position: 0 },
      { color: "#ffffff", position: 100 }
    ];
    expect(addStop(stops)?.stops[1]).toEqual({ color: "#808080", position: 50 });
    expect(stops).toHaveLength(2);
    for (const positions of [
      [0, 100],
      [0, 1],
      [99, 100],
      [30, 31],
      [0, 33, 34, 99]
    ]) {
      let active = positions.map((position) => ({ color: solid.color, position }));
      while (active.length < 5) {
        active = addStop(active)!.stops;
        expect(isSectionBackground({ fill: { type: "linear", angle: 90, stops: active } })).toBe(
          true
        );
      }
      expect(addStop(active)).toBeNull();
    }
  });
  it.each(["leftOrb", "rightOrb"] as const)(
    "removes and re-adds %s independently using the Device Hero preset",
    (kind) => {
      const original = blockBackgroundDefault("home.hero.homeHeroV2").decorations!;
      const orb = original.find((layer) => layer.kind === kind);
      const other = original.filter((layer) => layer.kind !== kind);
      const removed = toggleDecoration(original, kind);
      expect(removed).toEqual(other);
      expect(removed).toHaveLength(3);
      expect(toggleDecoration(removed, kind)).toEqual(original);
      expect(toggleDecoration([], kind)).toEqual([orb]);
      expect(toggleDecoration(original, "rings")).toBe(original);
    }
  );
  it("keeps orbs between the wave grid and floating shapes without reordering custom stacks", () => {
    const original = blockBackgroundDefault("home.hero.homeHeroV2").decorations!;
    const outer = original.filter(({ kind }) => kind === "sineGrid" || kind === "floatingShapes");
    expect(toggleDecoration(toggleDecoration(outer, "rightOrb"), "leftOrb")).toEqual(original);
    const reordered = [...outer].reverse();
    expect(toggleDecoration(reordered, "leftOrb")).toEqual([...reordered, original[1]]);
  });
  it("toggles each supported pattern, enforces four layers and preserves settings while sorting", () => {
    for (const kind of sectionDecorationKinds) {
      const layers = toggleDecoration([], kind);
      expect(isSectionBackground({ decorations: layers })).toBe(true);
      expect(toggleDecoration(layers, kind)).toEqual([]);
    }
    const layers = sectionDecorationKinds.slice(0, 4).map((kind) => toggleDecoration([], kind)[0]!);
    const moved = moveLayer(layers, 0, 1);
    expect(moved).toEqual([layers[1], layers[0], ...layers.slice(2)]);
    expect(moveLayer(moved, 1, -1)).toEqual(layers);
    expect(moveLayer(moved, 0, -1)).toBe(moved);
    expect(toggleDecoration(moved, sectionDecorationKinds[4])).toBe(moved);
  });
});
