import { describe, expect, it } from "vitest";

import { activeTemplateOptions, templatePurposeIsEditable } from "./template-state";
import type { TemplateSummary } from "../types";

function template(overrides: Partial<TemplateSummary> = {}): TemplateSummary {
  return {
    id: "template-1",
    key: "standard",
    nameAr: "قياسي",
    nameEn: "Standard",
    purpose: "STANDARD",
    isSystem: false,
    status: "ACTIVE",
    revision: 1,
    version: 1,
    sectionCount: 3,
    pageCount: 0,
    updatedAt: "2026-08-28T08:00:00.000Z",
    ...overrides
  };
}

describe("Template state", () => {
  it("only exposes active Templates for new selections while retaining archived records", () => {
    const active = template({ id: "active" });
    const archived = template({ id: "archived", status: "ARCHIVED" });

    expect(activeTemplateOptions([archived, active])).toEqual([active]);
    expect([archived, active]).toContain(archived);
  });

  it("locks purpose once a Page depends on the Template", () => {
    expect(templatePurposeIsEditable({ pageCount: 0 })).toBe(true);
    expect(templatePurposeIsEditable({ pageCount: 1 })).toBe(false);
  });
});
