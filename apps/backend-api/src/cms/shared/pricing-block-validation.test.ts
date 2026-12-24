import { BadRequestException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import { SectionWriteValidationService } from "./section-write-validation.service.js";
import { normalizeSectionContent } from "./section-content-validation.js";
import { normalizeSectionConfig } from "./section-config-validation.js";

describe.each(["pricing_teaser", "pricing_plans", "comparison_table"])(
  "%s plan selection",
  (key) => {
    it("keeps all plans by default and preserves the section order when specified", () => {
      expect(normalizeSectionConfig(key, {})).not.toHaveProperty("selectedPlanIds");
      for (const selectedPlanIds of [[], ["p2", "p1"], ["p4", "p2", "p1", "p3", "p5"]]) {
        expect(normalizeSectionConfig(key, { selectedPlanIds })).toMatchObject({ selectedPlanIds });
      }
    });
    it("rejects duplicate, invalid or oversized selections", () => {
      for (const selectedPlanIds of [["p1", "p1"], ["  "], ["1", "2", "3", "4", "5", "6"], "all"]) {
        expect(() => normalizeSectionConfig(key, { selectedPlanIds })).toThrow(BadRequestException);
      }
    });
  }
);

it.each(["pricing_teaser", "pricing_plans"])("preserves explicit blank %s plan headings", (key) => {
  const ar = { featuresLabel: "المزايا", limitsLabel: "", modulesLabel: "" };
  const en = { featuresLabel: "", limitsLabel: "Capacity", modulesLabel: "" };
  expect(normalizeSectionContent(key, ar, en, {})).toEqual({ contentAr: ar, contentEn: en });
});

describe("pricing comparison content", () => {
  const row = {
    id: "row",
    labelAr: "المزايا",
    labelEn: "Features",
    cells: { p1: { kind: "number", value: 0 } }
  };
  const group = { id: "g", moduleId: "m1", labelAr: "", labelEn: "", rows: [row] };
  const config = {
    presentation: { widgetKey: "comparison_table", preset: "pricingComparison" },
    comparisonGroups: [group],
    comparisonColumns: { p1: { ctaAr: "اختيار", externalLinkKey: "subscription" } }
  };
  it("persists supported nested values without converting zero or empty lists to defaults", () => {
    expect(normalizeSectionConfig("comparison_table", config)).toMatchObject(config);
    expect(normalizeSectionConfig("comparison_table", { comparisonGroups: [] })).toMatchObject({
      comparisonGroups: []
    });
    expect(normalizeSectionConfig("pricing_plans", { showModules: false })).toEqual({
      showModules: false
    });
  });
  it("accepts gallery icons and rejects missing comparison row images at the write boundary", async () => {
    const client = {
      widgetDefinition: { findUnique: vi.fn().mockResolvedValue({ key: "comparison_table" }) },
      mediaFile: { findMany: vi.fn().mockResolvedValue([]) }
    };
    const service = new SectionWriteValidationService(client as never);
    const comparisonGroups = [
      { ...group, iconKey: "clock", rows: [{ ...row, iconKey: "users", iconMediaId: "missing" }] }
    ];
    await expect(
      service.validate({
        rendererDefinitionId: "test",
        config: { ...config, comparisonGroups },
        contentAr: {},
        contentEn: {}
      })
    ).rejects.toThrow(BadRequestException);
    expect(client.mediaFile.findMany).toHaveBeenCalledOnce();
  });
  it("rejects invalid amounts, duplicate rows, HTML, arbitrary properties and raw destinations", () => {
    for (const change of [
      { comparisonColumns: { p1: { externalLinkKey: "https://example.test/" } } },
      { comparisonGroups: [group, group] },
      { comparisonGroups: [{ ...group, rows: [row, row] }] },
      { comparisonGroups: [{ ...group, rows: [{ ...row, labelEn: "<script>" }] }] },
      {
        comparisonGroups: [
          { ...group, rows: [{ ...row, cells: { p1: { kind: "number", value: -1 } } }] }
        ]
      },
      { comparisonGroups: [{ ...group, html: "<svg>" }] },
      { comparisonGroups: [{ ...group, rows: [{ ...row, labelAr: "", labelEn: "" }] }] }
    ])
      expect(() => normalizeSectionConfig("comparison_table", { ...config, ...change })).toThrow(
        BadRequestException
      );
  });
});
