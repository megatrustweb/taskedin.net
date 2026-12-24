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
import {
  currentSectionId,
  restoreStructureState,
  structurePair,
  structureRequest
} from "./composition-history";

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
  it("restores removed sections, keeps drafts local and remaps IDs across repeated undo", () => {
    const a = section("a", 0),
      b = section("b", 1);
    const draft = { ...a, contentEn: { heading: "Unpublished" } };
    const [undo, redo] = structurePair(
      { sections: [a, b], drafts: { a: draft }, selectedId: "a" },
      [b],
      "a"
    );
    const aliases = new Map<string, string>();
    const request = structureRequest(undo, [b], 5, aliases)!;
    expect(request.sections[0]).toMatchObject({ contentEn: a.contentEn });
    expect(request.sections[0]).not.toHaveProperty("id");
    expect(request.sections[1]).toEqual({ id: "b" });
    const next = restoreStructureState(
      undo,
      { sections: [b], drafts: {}, selectedId: "b" },
      {
        sections: [
          { id: "restored", version: 1, ordering: 0 },
          { id: "b", version: 2, ordering: 1 }
        ]
      },
      aliases
    );
    expect(next.drafts.restored).toBe(draft);
    expect(currentSectionId("a", aliases)).toBe("restored");
    expect(structureRequest(redo, next.sections, 6, aliases)).toEqual({
      expectedOwnerVersion: 6,
      removed: [{ id: "restored", expectedSectionVersion: 1 }],
      sections: [{ id: "b" }]
    });
    expect(structureRequest(redo, [...next.sections, section("other", 2)], 7, aliases)).toBeNull();
    const concurrent = {
      ...next.sections[0],
      contentEn: { heading: "Another staff edit" },
      version: 2
    };
    expect(structureRequest(redo, [concurrent, next.sections[1]], 7, aliases)).toBeNull();
  });
  it("keeps unsaved content when a template section is hidden outside the inspector", () => {
    const a = section("a", 0);
    const draft = { ...a, contentEn: { heading: "local" } };
    const current = { sections: [a], drafts: { a: draft }, selectedId: "a" };
    const hidden = { ...a, status: "DRAFT" as const, version: 2 };
    const updated = reconcileCompositionState(current, [hidden]);
    expect(updated.drafts.a).toEqual({ ...draft, status: "DRAFT" });
    expect(reconcileCompositionState(updated, [a]).drafts.a).toEqual(draft);
  });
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
