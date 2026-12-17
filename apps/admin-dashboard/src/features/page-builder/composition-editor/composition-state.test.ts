import { describe, expect, it } from "vitest";

import {
  blockDefaultsCapabilities,
  denseSectionOrder,
  normalizeSections,
  reconcileCompositionState,
  structuralActions
} from "./composition-state";
import type { CompositionState, SectionEditorSubject } from "./types";
import { projectedSections } from "./use-section-drag";

function section(id: string, ordering: number): SectionEditorSubject {
  return {
    id,
    ownerId: "owner-1",
    blockDefinitionId: `block-${id}`,
    blockKey: `standard.rich_text.${id}`,
    blockNameAr: `قسم ${id}`,
    blockNameEn: `Section ${id}`,
    category: "content",
    rendererDefinitionId: `renderer-${id}`,
    rendererKey: "rich_text",
    contentAr: { heading: `العنوان ${id}` },
    contentEn: { heading: `Heading ${id}` },
    config: {},
    ordering,
    status: "ACTIVE",
    version: 1
  };
}

describe("composition state", () => {
  it("projects the same order as drop, keeping the original objects and hidden sections intact", () => {
    const input = [section("one", 0), section("two", 1), section("three", 2)];
    input[1]!.status = "DRAFT";
    const move = { activeId: "one", overId: "three" };
    const result = projectedSections(input, move);
    expect(result.map(({ id }, ordering) => ({ id, ordering }))).toEqual(
      denseSectionOrder(input, move.activeId, move.overId)
    );
    expect(result[0]).toBe(input[1]);
    expect(result[2]).toBe(input[0]);
    expect(input.map(({ id }) => id)).toEqual(["one", "two", "three"]);
    expect(projectedSections(input, null)).toBe(input);
    expect(projectedSections(input, { ...move, activeId: "removed" })).toBe(input);
    expect(projectedSections(input, { ...move, overId: "one" })).toBe(input);
  });

  it("normalizes ordered sections without mutating the API response", () => {
    const input = [section("third", 9), section("first", 1), section("second", 4)];

    const normalized = normalizeSections(input);

    expect(normalized.map(({ id, ordering }) => ({ id, ordering }))).toEqual([
      { id: "first", ordering: 0 },
      { id: "second", ordering: 1 },
      { id: "third", ordering: 2 }
    ]);
    expect(input.map((item) => item.ordering)).toEqual([9, 1, 4]);
  });

  it("preserves drafts, removes deleted drafts, and falls back to a valid selection", () => {
    const current: CompositionState = {
      drafts: {
        first: {
          contentAr: { heading: "مسودة" },
          contentEn: { heading: "Draft" },
          config: {},
          status: "ACTIVE"
        },
        removed: {
          contentAr: {},
          contentEn: {},
          config: {},
          status: "ACTIVE"
        }
      },
      sections: [section("first", 0), section("removed", 1)],
      selectedId: "removed"
    };

    expect(reconcileCompositionState(current, [section("first", 0), section("new", 1)])).toEqual(
      expect.objectContaining({
        drafts: { first: current.drafts.first },
        selectedId: "first"
      })
    );
  });

  it("builds a dense reorder payload", () => {
    expect(
      denseSectionOrder([section("c", 2), section("a", 0), section("b", 1)], "c", "a")
    ).toEqual([
      { id: "c", ordering: 0 },
      { id: "a", ordering: 1 },
      { id: "b", ordering: 2 }
    ]);
  });

  it("exposes no structural action for a Block-default editor", () => {
    expect(structuralActions(blockDefaultsCapabilities)).toEqual([]);
  });
});
