import { describe, expect, it } from "vitest";

import { sidebarGroups } from "./sidebar-config";

describe("Pages sidebar configuration", () => {
  it("groups request workflows and Odoo under one entry without widening access", () => {
    const group = sidebarGroups.find(({ key }) => key === "forms-requests");
    expect(group?.items.map(({ href, permissions }) => [href, permissions])).toEqual([
      ["/forms/requests", ["forms.read"]],
      ["/forms/request-types", ["forms.read"]],
      ["/forms/odoo", ["odoo.read"]],
      ["/forms/odoo/settings", ["odoo.read"]]
    ]);
    expect(sidebarGroups.some(({ key }) => key === "odoo-integration")).toBe(false);
    expect(new Set(group?.items.map(({ icon }) => icon)).size).toBe(4);
  });

  it("keeps Pages separate from Popups and never restores Widgets", () => {
    const pages = sidebarGroups.find((group) => group.key === "pages");
    expect(pages?.items.map(({ labelKey, href }) => [labelKey, href])).toEqual([
      ["shell.navigation.allPages", "/pages"],
      ["shell.navigation.addNewPage", "/pages/new"],
      ["shell.navigation.templates", "/pages/templates"],
      ["shell.navigation.blocksLibrary", "/pages/blocks"]
    ]);
    expect(JSON.stringify(sidebarGroups)).not.toContain('"label":');
    expect(JSON.stringify(sidebarGroups)).not.toContain("/pages/widgets");
  });

  it("groups campaigns, defaults and form leads by their own permissions", () => {
    const index = sidebarGroups.findIndex(({ key }) => key === "popups");
    expect(sidebarGroups[index - 1]?.key).toBe("blogs");
    expect(sidebarGroups[index + 1]?.key).toBe("pricing");
    const entries = sidebarGroups[index]!.items;
    expect(
      entries.map(({ href, permissions, allPermissions }) => [href, allPermissions ?? permissions])
    ).toEqual([
      ["/popups", ["popups.read"]],
      ["/popups/new", ["popups.read", "popups.write"]],
      ["/popups/types", ["popups.read"]],
      ["/popups/leads", ["popup_leads.read"]]
    ]);
    expect(entries.every(({ icon }) => Boolean(icon))).toBe(true);
    expect(new Set(entries.map(({ icon }) => icon)).size).toBe(4);
    expect(
      sidebarGroups
        .find(({ key }) => key === "forms-requests")
        ?.items.some(({ href }) => href.includes("popup"))
    ).toBe(false);
  });
});
