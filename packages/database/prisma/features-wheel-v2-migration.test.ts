import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

const migration = readFileSync(
  new URL(
    "./migrations/20260929190000_rename_features_wheel_v3_to_v2/migration.sql",
    import.meta.url
  ),
  "utf8"
);

describe("Features Wheel V3 to V2 migration", () => {
  it("is replayable against a pristine shadow database with no seeded block rows", () => {
    expect(migration).toMatch(
      /IF\s+source_count\s*=\s*0\s+AND\s+target_count\s*=\s*0\s+THEN[\s\S]*?RETURN;/
    );
  });

  it("guards the one expected source row and any target-key collision before mutation", () => {
    expect(migration).toContain("DO $$");
    expect(migration).toMatch(/source_count\s*<>\s*1/);
    expect(migration).toMatch(/target_count\s*<>\s*0/);
    expect(migration).toMatch(/RAISE EXCEPTION[^;]*Features Wheel V3 source/);
    expect(migration).toMatch(/RAISE EXCEPTION[^;]*Features Wheel V2 target/);
  });

  it("renames the existing BlockDefinition in place with the V2 catalogue contract", () => {
    expect(migration).toContain("home.cards_grid.featuresWheelV2");
    expect(migration).toContain("\"styleKey\" = 'featuresWheelV2'");
    expect(migration).toContain("\"nameEn\" = 'Features V2'");
    expect(migration).toContain("\"nameAr\" = 'المميزات V2'");
    expect(migration).toContain('"catalogRevision" = 2');
    expect(migration).toContain('"schemaVersion" = 2');
    expect(migration).toContain('"version" = "version" + 1');
    expect(migration).toContain('"updatedAt" = CURRENT_TIMESTAMP');
    expect(migration).not.toMatch(/DELETE\s+FROM\s+"BlockDefinition"/i);
    expect(migration).not.toMatch(/INSERT\s+INTO\s+"BlockDefinition"/i);
  });

  it.each([
    ["BlockDefinition", "defaultConfig"],
    ["TemplateSection", "config"],
    ["PageWidget", "config"]
  ])("updates only exact V3 presentation presets in %s.%s", (table, column) => {
    expect(migration).toMatch(
      new RegExp(
        `UPDATE "${table}"[\\s\\S]*?jsonb_set\\([\\s\\S]*?"${column}"[\\s\\S]*?\\{presentation,preset\\}[\\s\\S]*?featuresWheelV2[\\s\\S]*?"${column}"\\s*#>>\\s*'\\{presentation,preset\\}'\\s*=\\s*'featuresWheelV3'`
      )
    );
  });

  it("changes only the exact seeded V3 eyebrow and explorer labels in every live content copy", () => {
    for (const [from, to] of [
      ["OUR FEATURES V3", "OUR FEATURES V2"],
      ["Taskedin Features V3 explorer", "Taskedin Features V2 explorer"],
      ["مميزاتنا — الإصدار الثالث", "مميزاتنا — الإصدار الثاني"],
      ["مستكشف مميزات Taskedin — الإصدار الثالث", "مستكشف مميزات Taskedin — الإصدار الثاني"]
    ]) {
      expect(migration).toContain(`'${from}'`);
      expect(migration).toContain(`'${to}'`);
    }
    expect(migration).toMatch(/"defaultContentEn"[\s\S]*?"defaultContentAr"/);
    expect(migration).toMatch(/"TemplateSection"[\s\S]*?"contentEn"[\s\S]*?"contentAr"/);
    expect(migration).toMatch(/"PageWidget"[\s\S]*?"contentEn"[\s\S]*?"contentAr"/);
  });

  it("does not reference the retired Template.defaultWidgets column", () => {
    expect(migration).not.toContain("defaultWidgets");
  });
});
