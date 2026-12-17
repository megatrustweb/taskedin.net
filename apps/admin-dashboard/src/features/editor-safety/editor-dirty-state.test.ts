import { describe, expect, it } from "vitest";

import { activeDirtySources, sameEditorBaseline } from "./editor-dirty-state";

describe("sameEditorBaseline", () => {
  it("recognizes clean, changed, and reverted values", () => {
    const saved = { title: { ar: "عنوان", en: "Title" }, status: "DRAFT" };

    expect(sameEditorBaseline(saved, saved)).toBe(true);
    expect(sameEditorBaseline({ ...saved, status: "PUBLISHED" }, saved)).toBe(false);
    expect(sameEditorBaseline({ ...saved, status: "DRAFT" }, saved)).toBe(true);
  });

  it("normalizes object key order deterministically", () => {
    expect(sameEditorBaseline({ second: 2, first: 1 }, { first: 1, second: 2 })).toBe(true);
  });

  it("normalizes empty optional strings only when the caller names their paths", () => {
    expect(
      sameEditorBaseline(
        { title: "Page", description: "" },
        { title: "Page" },
        { emptyStringAsUndefined: ["description"] }
      )
    ).toBe(true);
    expect(sameEditorBaseline({ title: "Page", description: "" }, { title: "Page" })).toBe(false);
  });
});

describe("activeDirtySources", () => {
  it("returns only dirty sources and clears only the source saved by its owner", () => {
    const sources = [
      { id: "metadata", label: "Page details", dirty: true },
      { id: "section-one", label: "Hero", dirty: true },
      { id: "section-two", label: "Pricing", dirty: false }
    ];

    expect(activeDirtySources(sources).map((source) => source.id)).toEqual([
      "metadata",
      "section-one"
    ]);
    expect(
      activeDirtySources(
        sources.map((source) =>
          source.id === "section-one" ? { ...source, dirty: false } : source
        )
      ).map((source) => source.id)
    ).toEqual(["metadata"]);
  });
});
