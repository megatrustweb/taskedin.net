import { describe, expect, it } from "vitest";
import type { TemplateSection } from "@taskedin/database/client";
import { planSections } from "./section-plan.js";

const source = (blockDefinitionId: string, sourceTemplateSectionId: string | null = null) => ({
  blockDefinitionId,
  sourceTemplateSectionId,
  contentAr: { title: "قسم" },
  contentEn: { title: "Section" },
  config: { presentation: { density: "comfortable" } },
  status: "ACTIVE" as const
});
const existing = (key: string, ordering: number) =>
  ({
    ...source(key),
    id: key + ordering,
    ordering,
    isRequired: true
  }) as unknown as TemplateSection;
describe("default template planning", () => {
  it("preserves lineage and required flags when inserting repeated blocks", () => {
    const item = existing("about", 0);
    const plans = planSections([item], [source("about"), source("about", item.id)]);
    expect(plans.map((p) => p.previous?.id)).toEqual([undefined, item.id]);
    expect(plans[1].previous?.isRequired).toBe(true);
  });
  it("keeps identity on reorder and notices changes to either language, style and visibility", () => {
    const a = existing("a", 0),
      b = existing("b", 1);
    expect(planSections([a, b], [source("b"), source("a")]).map((p) => p.previous?.id)).toEqual([
      b.id,
      a.id
    ]);
    expect(planSections([a], [source("a")])[0].changed).toBe(false);
    for (const field of [
      { contentAr: {} },
      { contentEn: {} },
      { config: null },
      { status: "ARCHIVED" as const }
    ]) {
      expect(planSections([a], [{ ...source("a"), ...field }])[0].changed).toBe(true);
    }
  });
  it("rejects silent removal", () => {
    expect(() => planSections([existing("x", 0)], [])).toThrow("manual review");
  });
});
