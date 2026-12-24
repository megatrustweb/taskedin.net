import { describe, expect, it } from "vitest";

import {
  buildEarlierPublicFooterNavigationGroups,
  buildLegacyPublicFooterNavigationGroups,
  buildPreviousPublicFooterNavigationGroups,
  buildPublicFooterNavigationGroups,
  publicFooterNavigationLabels
} from "./public-footer-navigation.ts";
import { migratePublicFooterContentV2 } from "./public-footer-refinement-migration.ts";

const navigationByLabel = new Map(
  [...publicFooterNavigationLabels, "Smart Dashboards", "Task Execution Tracking"].map((label) => [
    label,
    { id: `navigation-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}` }
  ])
);

describe("public footer navigation seed", () => {
  it("builds the requested ordered bilingual footer columns", () => {
    const groups = buildPublicFooterNavigationGroups(navigationByLabel);

    expect(groups.map((group) => group.title.en)).toEqual([
      "Platform",
      "Work management",
      "Performance",
      "Resources"
    ]);
    expect(groups.map((group) => group.title.ar)).toEqual([
      "المنصة",
      "إدارة العمل",
      "متابعة الأداء",
      "المصادر والدعم"
    ]);
    expect(groups.map((group) => group.items.map((item) => item.label.en))).toEqual([
      ["Home", "All features", "Pricing", "About us"],
      ["Tasks & projects", "Checklists", "Goals", "Meetings"],
      ["Workload", "Time tracking", "Reports", "Team performance"],
      ["Getting started", "Blog", "FAQs", "Contact us"]
    ]);
    const rows = groups.flatMap((group) => group.items);
    expect(new Set(rows.map((item) => item.navigationItemId)).size).toBe(16);
    expect(rows.every((item) => item.label.ar.trim())).toBe(true);
  });

  it("updates only known defaults once and retains custom groups and hidden details", () => {
    const earlierNavigationGroups = buildEarlierPublicFooterNavigationGroups(navigationByLabel);
    const refinedNavigationGroups = buildPublicFooterNavigationGroups(navigationByLabel);
    const migration = {
      legacyNavigationGroups: buildLegacyPublicFooterNavigationGroups(navigationByLabel),
      earlierNavigationGroups,
      refinedNavigationGroups
    };
    const current = {
      version: 1,
      navigationGroups: earlierNavigationGroups,
      contactValues: [{ id: "saved" }],
      companyProfile: { mediaId: "file" }
    };
    const result = migratePublicFooterContentV2(current, migration);
    expect(result).toEqual({
      changed: true,
      value: { ...current, navigationGroups: refinedNavigationGroups }
    });
    expect(migratePublicFooterContentV2(result.value, migration).changed).toBe(false);
    const custom = { ...current, navigationGroups: earlierNavigationGroups.slice(1) };
    expect(migratePublicFooterContentV2(custom, migration)).toEqual({
      changed: false,
      value: custom
    });
  });

  it("retains the exact previous default for guarded migration matching", () => {
    const groups = buildLegacyPublicFooterNavigationGroups(navigationByLabel);
    const previous = buildPreviousPublicFooterNavigationGroups(navigationByLabel);

    expect(groups.map((group) => group.id)).toEqual([
      "footer-product",
      "footer-company",
      "footer-resources",
      "footer-explore"
    ]);
    expect(groups[0]?.items[0]?.navigationItemId).toBe("navigation-features");
    expect(previous[0]?.items.map((item) => item.label.en)).toEqual([
      "All Features",
      "Smart Dashboards",
      "Task Execution Tracking",
      "Pricing"
    ]);
  });

  it("fails clearly when a required managed page is unavailable", () => {
    expect(() => buildPublicFooterNavigationGroups(new Map())).toThrow(
      "Footer navigation target was not seeded: Home"
    );
  });
});
