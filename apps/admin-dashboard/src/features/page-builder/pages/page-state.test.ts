import { describe, expect, it, vi } from "vitest";
import { featureDetailTemplates } from "@taskedin/shared-types-validation";

import type { TemplateSummary } from "../types";
import {
  compatibleTemplateOptions,
  editorialTemplateOptions,
  compositionTemplateLabel,
  loadAvailableTemplates,
  templateApplicationCopy,
  templateSelectionLabel
} from "./page-state";

function template(overrides: Partial<TemplateSummary> = {}): TemplateSummary {
  return {
    id: "template-1",
    key: "standard",
    nameAr: "قياسي",
    nameEn: "Standard",
    purpose: "STANDARD",
    isSystem: true,
    status: "ACTIVE",
    revision: 1,
    version: 1,
    sectionCount: 3,
    pageCount: 0,
    updatedAt: "2026-08-28T08:00:00.000Z",
    ...overrides
  };
}

describe("Page composition state", () => {
  it("keeps the Feature template first, and offers other active snapshots to template editors", () => {
    const original = template({
      id: "feature",
      key: featureDetailTemplates[0].key,
      purpose: "FEATURE_DETAIL"
    });
    const custom = template({ isSystem: false });
    const home = template({ id: "home", purpose: "HOME" });
    const options = [custom, template({ id: "off", status: "ARCHIVED" }), original, home];
    expect(editorialTemplateOptions(options, "features", true)).toEqual([original, custom, home]);
    expect(editorialTemplateOptions(options, "features", false)).toEqual([original]);
    expect(editorialTemplateOptions(options, "blogs", true)).toEqual([]);
  });
  it("includes active templates past the first page without duplicates", async () => {
    const listTemplates = vi
      .fn()
      .mockResolvedValueOnce({
        items: [template()],
        pagination: { totalPages: 2 }
      })
      .mockResolvedValueOnce({
        items: [template(), template({ id: "second" })],
        pagination: { hasNextPage: false }
      });
    const options = await loadAvailableTemplates({ listTemplates });
    expect(options.map((item) => item.id)).toEqual(["template-1", "second"]);
    expect(listTemplates).toHaveBeenLastCalledWith("?status=ACTIVE&page=2&pageSize=100");
  });
  it("exposes every active Template while preserving the Page purpose independently", () => {
    const matching = template({ id: "matching" });
    const archived = template({ id: "archived", status: "ARCHIVED" });
    const wrongPurpose = template({ id: "home", purpose: "HOME" });

    expect(compatibleTemplateOptions([archived, wrongPurpose, matching], "STANDARD")).toEqual([
      wrongPurpose,
      matching
    ]);
  });

  it("uses normalized section counts without implying purpose compatibility", () => {
    expect(templateSelectionLabel(template({ sectionCount: 7 }))).toBe("Standard · 7 Sections");
  });

  it("distinguishes Template and Custom lineage without losing the source name", () => {
    const sourceTemplate = { nameAr: "قياسي", nameEn: "Standard" };

    expect(compositionTemplateLabel({ compositionMode: "TEMPLATE", sourceTemplate })).toBe(
      "Standard"
    );
    expect(compositionTemplateLabel({ compositionMode: "CUSTOM", sourceTemplate })).toBe(
      "Custom — based on Standard"
    );
  });

  it("makes Replace destructive and Append additive in their action copy", () => {
    expect(templateApplicationCopy("REPLACE")).toMatchObject({
      confirmationRequired: true,
      action: "Replace all Sections"
    });
    expect(templateApplicationCopy("APPEND")).toMatchObject({
      confirmationRequired: true,
      action: "Append Sections"
    });
  });
});
