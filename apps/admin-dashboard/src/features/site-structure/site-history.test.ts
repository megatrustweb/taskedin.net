import { describe, expect, it } from "vitest";
import type { FooterSection, NavigationItem } from "../../lib/types";
import { sameEditorBaseline } from "../editor-safety/editor-dirty-state";
import { restoreSiteRows } from "./site-history";

const row = { id: "first", version: 1, ordering: 1, visibleInAr: true, visibleInEn: true };

describe("site editor history", () => {
  it("keeps the server revision and returns to a clean header on redo after a save", () => {
    const initial: NavigationItem = { ...row, labelAr: "أ", labelEn: "A" };
    const draft = { ...initial, labelAr: "ب", ordering: 2 };
    const saved = { ...draft, version: 3, updatedAt: "2026-01-01T00:00:00.000Z" };
    expect(restoreSiteRows([initial], [saved])).toEqual([
      { ...saved, labelAr: initial.labelAr, ordering: initial.ordering }
    ]);
    expect(sameEditorBaseline(restoreSiteRows([draft], [saved]), [saved])).toBe(true);
    expect(initial.version).toBe(1);
  });

  it("restores independent footer documents by id after a partial save", () => {
    const initial: FooterSection = { ...row, contentAr: { text: "أ" }, contentEn: { text: "A" } };
    const second = { ...initial, id: "second", ordering: 2 };
    const accepted = { ...initial, version: 2, contentAr: { text: "ب" } };
    const pending = { ...second, contentEn: { text: "B" } };
    const restored = restoreSiteRows([pending, initial], [accepted, second]);
    expect(restored).toEqual([{ ...initial, version: 2 }, pending]);
    expect(accepted.contentAr.text).toBe("ب");
  });
});
