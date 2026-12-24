import { describe, expect, it } from "vitest";
import {
  expandPermissionSelection,
  findMissingPermissionDependencies,
  permissionCatalogue,
  permissionModules,
  permissionSelectionSchema
} from "./admin-permissions.ts";

const expectedPermissionKeys = [
  "odoo.credentials.manage",
  "odoo.connection.test",
  "odoo.activate",
  "system.email.configure",
  "pages.read",
  "pages.write",
  "pages.publish",
  "page_builder.read",
  "page_builder.write",
  "templates.read",
  "templates.write",
  "blocks.read",
  "blocks.write",
  "blog.read",
  "blog.write",
  "blog.publish",
  "features.read",
  "features.write",
  "features.publish",
  "pricing.read",
  "pricing.write",
  "forms.read",
  "forms.write",
  "forms.export",
  "odoo.read",
  "odoo.retry",
  "odoo.configure",
  "media.read",
  "media.write",
  "settings.read",
  "settings.write",
  "branding.read",
  "branding.write",
  "external_links.read",
  "external_links.write",
  "navigation.read",
  "navigation.write",
  "staff.read",
  "staff.write",
  "roles.read",
  "roles.write",
  "audit.read",
  "system.read",
  "system.write",
  "pages.delete",
  "features.delete",
  "blog.delete",
  "features.taxonomy.delete",
  "blog.taxonomy.delete",
  "app_download.read",
  "popups.read",
  "popups.write",
  "popups.publish",
  "popup_leads.read",
  "popup_leads.write",
  "quotes.read",
  "quotes.write",
  "forms.types.write",
  "staff.delete",
  "system.logs.read",
  "system.email.test",
  "system.jobs.retry",
  "system.sessions.revoke",
  "system.uploads.write",
  "system.backups.read"
] as const;

describe("admin permission catalogue", () => {
  it("owns every current permission key once in stable module order", () => {
    expect(permissionCatalogue.map(({ key }) => key)).toEqual(expectedPermissionKeys);
    expect(new Set(permissionCatalogue.map(({ key }) => key))).toHaveLength(
      expectedPermissionKeys.length
    );
    expect(permissionModules.map(({ key }) => key)).toEqual([
      "pages",
      "page_builder",
      "templates",
      "blocks",
      "content",
      "popups",
      "pricing",
      "forms",
      "odoo",
      "media",
      "settings",
      "administration",
      "system"
    ]);
  });

  it("places role permissions in Administration with complete label metadata", () => {
    const roles = permissionCatalogue.filter(({ key }) => key.startsWith("roles."));

    expect(roles.map(({ key }) => key)).toEqual(["roles.read", "roles.write"]);
    expect(roles.every(({ module }) => module === "administration")).toBe(true);
    for (const permission of permissionCatalogue) {
      expect(permission.labelKey).toMatch(/^admin\.permissions\..+\.label$/);
      expect(permission.descriptionKey).toMatch(/^admin\.permissions\..+\.description$/);
    }
  });

  it("expands dependencies and keeps the canonical catalogue order", () => {
    expect(expandPermissionSelection(["staff.write", "staff.write"])).toEqual([
      "staff.read",
      "staff.write",
      "roles.read"
    ]);
    expect(expandPermissionSelection(["pages.publish"])).toEqual([
      "pages.read",
      "pages.write",
      "pages.publish"
    ]);
    expect(expandPermissionSelection(["forms.export", "odoo.configure"])).toEqual([
      "forms.read",
      "forms.export",
      "odoo.read",
      "odoo.configure"
    ]);
  });

  it("reports every missing prerequisite and rejects unknown or incomplete sets", () => {
    expect(findMissingPermissionDependencies(["staff.write"])).toEqual([
      { permission: "staff.write", missing: ["staff.read", "roles.read"] }
    ]);
    expect(permissionSelectionSchema.safeParse(["roles.write"]).success).toBe(false);
    expect(permissionSelectionSchema.safeParse(["made_up.read"]).success).toBe(false);
    expect(permissionSelectionSchema.parse(["roles.read", "roles.write", "roles.read"])).toEqual([
      "roles.read",
      "roles.write"
    ]);
    expect(() => expandPermissionSelection(["made_up.read"])).toThrow("Unknown permission");
  });
});
