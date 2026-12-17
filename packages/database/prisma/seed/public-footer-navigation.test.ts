import { describe, expect, it } from "vitest";

import {
  buildLegacyPublicFooterNavigationGroups,
  buildPreviousPublicFooterNavigationGroups,
  buildPublicFooterNavigationGroups
} from "./public-footer-navigation.ts";

const navigationByLabel = new Map(
  [
    "Home",
    "About",
    "Features",
    "Pricing",
    "Blogs",
    "Onboarding",
    "FAQs",
    "Contact",
    "Dashboards & Detailed Reports",
    "Task & Project Management",
    "Smart Dashboards",
    "Task Execution Tracking"
  ].map((label) => [label, { id: `navigation-${label.toLowerCase().replaceAll(" ", "-")}` }])
);

describe("public footer navigation seed", () => {
  it("builds the requested ordered bilingual footer columns", () => {
    const groups = buildPublicFooterNavigationGroups(navigationByLabel);

    expect(groups.map((group) => group.title.en)).toEqual([
      "Features",
      "Quick Links",
      "Company",
      "Resources"
    ]);
    expect(groups.map((group) => group.title.ar)).toEqual([
      "المميزات",
      "روابط سريعة",
      "الشركة",
      "المصادر"
    ]);
    expect(groups[0]?.items.map((item) => item.label.en)).toEqual([
      "All Features",
      "Dashboards & Detailed Reports",
      "Task & Project Management",
      "Pricing"
    ]);
    expect(groups[1]?.items.map((item) => item.label.en)).toEqual([
      "Home",
      "Pricing",
      "Onboarding",
      "Contact"
    ]);
    expect(groups[2]?.items.map((item) => item.label.en)).toEqual(["About Us", "Blogs", "Contact"]);
    expect(groups[3]?.items.map((item) => item.label.en)).toEqual([
      "Help Center",
      "Onboarding",
      "Blog",
      "Support"
    ]);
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
      "Footer navigation target was not seeded: Features"
    );
  });
});
