import { describe, expect, it } from "vitest";

import { reconcileBlockSelection, selectedBlockKeys } from "./block-selection";

describe("selectedBlockKeys", () => {
  it("returns selected keys in stable table order", () => {
    const blocks = [
      { id: "block-1", key: "home.hero" },
      { id: "block-2", key: "home.features" },
      { id: "block-3", key: "home.cta" }
    ];

    expect(selectedBlockKeys(blocks, new Set(["block-2", "block-1"]))).toEqual([
      "home.hero",
      "home.features"
    ]);
  });
});

describe("reconcileBlockSelection", () => {
  it("clears selection when applied filters change even if rows remain available", () => {
    expect(
      reconcileBlockSelection({
        availableIds: new Set(["block-1", "block-2"]),
        filtersChanged: true,
        selectedIds: new Set(["block-1"])
      })
    ).toEqual(new Set());
  });

  it("preserves only available selections when filters are unchanged", () => {
    expect(
      reconcileBlockSelection({
        availableIds: new Set(["block-2"]),
        filtersChanged: false,
        selectedIds: new Set(["block-1", "block-2"])
      })
    ).toEqual(new Set(["block-2"]));
  });
});
