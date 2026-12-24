import { z } from "zod";

export const permissionModules = [
  { key: "pages", labelKey: "admin.permissionModules.pages", order: 10 },
  { key: "page_builder", labelKey: "admin.permissionModules.pageBuilder", order: 20 },
  { key: "templates", labelKey: "admin.permissionModules.templates", order: 30 },
  { key: "blocks", labelKey: "admin.permissionModules.blocks", order: 40 },
  { key: "content", labelKey: "admin.permissionModules.content", order: 50 },
  { key: "popups", labelKey: "admin.permissionModules.popups", order: 55 },
  { key: "pricing", labelKey: "admin.permissionModules.pricing", order: 60 },
  { key: "forms", labelKey: "admin.permissionModules.forms", order: 70 },
  { key: "odoo", labelKey: "admin.permissionModules.odoo", order: 80 },
  { key: "media", labelKey: "admin.permissionModules.media", order: 90 },
  { key: "settings", labelKey: "admin.permissionModules.settings", order: 100 },
  { key: "administration", labelKey: "admin.permissionModules.administration", order: 110 },
  { key: "system", labelKey: "admin.permissionModules.system", order: 120 }
] as const;

export type PermissionModuleKey = (typeof permissionModules)[number]["key"];
export type PermissionAction = "view" | "manage" | "publish" | "export" | "retry" | "configure";

const rawPermissionCatalogue = [
  { key: "odoo.credentials.manage", module: "odoo", action: "configure" },
  { key: "odoo.connection.test", module: "odoo", action: "configure" },
  { key: "odoo.activate", module: "odoo", action: "configure" },
  { key: "system.email.configure", module: "system", action: "configure" },
  { key: "pages.read", module: "pages", action: "view" },
  { key: "pages.write", module: "pages", action: "manage" },
  { key: "pages.publish", module: "pages", action: "publish" },
  { key: "page_builder.read", module: "page_builder", action: "view" },
  { key: "page_builder.write", module: "page_builder", action: "manage" },
  { key: "templates.read", module: "templates", action: "view" },
  { key: "templates.write", module: "templates", action: "manage" },
  { key: "blocks.read", module: "blocks", action: "view" },
  { key: "blocks.write", module: "blocks", action: "manage" },
  { key: "blog.read", module: "content", action: "view" },
  { key: "blog.write", module: "content", action: "manage" },
  { key: "blog.publish", module: "content", action: "publish" },
  { key: "features.read", module: "content", action: "view" },
  { key: "features.write", module: "content", action: "manage" },
  { key: "features.publish", module: "content", action: "publish" },
  { key: "pricing.read", module: "pricing", action: "view" },
  { key: "pricing.write", module: "pricing", action: "manage" },
  { key: "forms.read", module: "forms", action: "view" },
  { key: "forms.write", module: "forms", action: "manage" },
  { key: "forms.export", module: "forms", action: "export" },
  { key: "odoo.read", module: "odoo", action: "view" },
  { key: "odoo.retry", module: "odoo", action: "retry" },
  { key: "odoo.configure", module: "odoo", action: "configure" },
  { key: "media.read", module: "media", action: "view" },
  { key: "media.write", module: "media", action: "manage" },
  { key: "settings.read", module: "settings", action: "view" },
  { key: "settings.write", module: "settings", action: "manage" },
  { key: "branding.read", module: "settings", action: "view" },
  { key: "branding.write", module: "settings", action: "manage" },
  { key: "external_links.read", module: "settings", action: "view" },
  { key: "external_links.write", module: "settings", action: "manage" },
  { key: "navigation.read", module: "settings", action: "view" },
  { key: "navigation.write", module: "settings", action: "manage" },
  { key: "staff.read", module: "administration", action: "view" },
  { key: "staff.write", module: "administration", action: "manage" },
  { key: "roles.read", module: "administration", action: "view" },
  { key: "roles.write", module: "administration", action: "manage" },
  { key: "audit.read", module: "administration", action: "view" },
  { key: "system.read", module: "system", action: "view" },
  { key: "system.write", module: "system", action: "manage" },
  { key: "pages.delete", module: "pages", action: "manage" },
  { key: "features.delete", module: "content", action: "manage" },
  { key: "blog.delete", module: "content", action: "manage" },
  { key: "features.taxonomy.delete", module: "content", action: "manage" },
  { key: "blog.taxonomy.delete", module: "content", action: "manage" },
  { key: "app_download.read", module: "pages", action: "view" },
  { key: "popups.read", module: "popups", action: "view" },
  { key: "popups.write", module: "popups", action: "manage" },
  { key: "popups.publish", module: "popups", action: "publish" },
  { key: "popup_leads.read", module: "popups", action: "view" },
  { key: "popup_leads.write", module: "popups", action: "manage" },
  { key: "quotes.read", module: "pricing", action: "view" },
  { key: "quotes.write", module: "pricing", action: "manage" },
  { key: "forms.types.write", module: "forms", action: "manage" },
  { key: "staff.delete", module: "administration", action: "manage" },
  { key: "system.logs.read", module: "system", action: "view" },
  { key: "system.email.test", module: "system", action: "configure" },
  { key: "system.jobs.retry", module: "system", action: "retry" },
  { key: "system.sessions.revoke", module: "system", action: "manage" },
  { key: "system.uploads.write", module: "system", action: "manage" },
  { key: "system.backups.read", module: "system", action: "view" }
] as const satisfies readonly {
  key: string;
  module: PermissionModuleKey;
  action: PermissionAction;
}[];

export type PermissionKey = (typeof rawPermissionCatalogue)[number]["key"];

const permissionDependencies: Partial<Record<PermissionKey, readonly PermissionKey[]>> = {
  "pages.write": ["pages.read"],
  "pages.publish": ["pages.write", "pages.read"],
  "page_builder.write": ["page_builder.read"],
  "templates.write": ["templates.read"],
  "blocks.write": ["blocks.read"],
  "blog.write": ["blog.read"],
  "blog.publish": ["blog.write", "blog.read"],
  "features.write": ["features.read"],
  "features.publish": ["features.write", "features.read"],
  "pricing.write": ["pricing.read"],
  "forms.write": ["forms.read"],
  "forms.export": ["forms.read"],
  "odoo.retry": ["odoo.read"],
  "odoo.configure": ["odoo.read"],
  "odoo.credentials.manage": ["odoo.read"],
  "odoo.connection.test": ["odoo.read"],
  "odoo.activate": ["odoo.read"],
  "system.email.configure": ["system.write", "system.read"],
  "media.write": ["media.read"],
  "settings.write": ["settings.read"],
  "branding.write": ["branding.read"],
  "external_links.write": ["external_links.read"],
  "navigation.write": ["navigation.read"],
  "staff.write": ["staff.read", "roles.read"],
  "roles.write": ["roles.read"],
  "system.write": ["system.read"],
  "pages.delete": ["pages.write"],
  "features.delete": ["features.write", "pages.delete"],
  "blog.delete": ["blog.write", "pages.delete"],
  "features.taxonomy.delete": ["features.write"],
  "blog.taxonomy.delete": ["blog.write"],
  "popups.write": ["popups.read"],
  "popups.publish": ["popups.write"],
  "popup_leads.write": ["popup_leads.read"],
  "quotes.write": ["quotes.read"],
  "forms.types.write": ["forms.read"],
  "staff.delete": ["staff.write"],
  "system.logs.read": ["system.read"],
  "system.email.test": ["system.read"],
  "system.jobs.retry": ["system.read"],
  "system.sessions.revoke": ["system.read"],
  "system.uploads.write": ["system.read"],
  "system.backups.read": ["system.read"]
};

export type PermissionCatalogueEntry = Readonly<{
  key: PermissionKey;
  module: PermissionModuleKey;
  action: PermissionAction;
  labelKey: string;
  descriptionKey: string;
  dependencies: readonly PermissionKey[];
  order: number;
}>;

export const permissionCatalogue: readonly PermissionCatalogueEntry[] = rawPermissionCatalogue.map(
  (permission, index) => ({
    ...permission,
    labelKey: `admin.permissions.${permission.key}.label`,
    descriptionKey: `admin.permissions.${permission.key}.description`,
    dependencies: permissionDependencies[permission.key] ?? [],
    order: (index + 1) * 10
  })
);

const permissionKeySet = new Set<string>(permissionCatalogue.map(({ key }) => key));

export function isPermissionKey(value: string): value is PermissionKey {
  return permissionKeySet.has(value);
}

function assertPermissionKeys(keys: readonly string[]): asserts keys is readonly PermissionKey[] {
  const unknown = keys.find((key) => !isPermissionKey(key));
  if (unknown) throw new Error(`Unknown permission: ${unknown}`);
}

export type PermissionDependencyIssue = Readonly<{
  permission: PermissionKey;
  missing: readonly PermissionKey[];
}>;

export function findMissingPermissionDependencies(
  keys: readonly string[]
): PermissionDependencyIssue[] {
  assertPermissionKeys(keys);
  const selected = new Set<PermissionKey>(keys);
  return keys.flatMap((permission) => {
    const missing = (permissionDependencies[permission] ?? []).filter(
      (dependency) => !selected.has(dependency)
    );
    return missing.length ? [{ permission, missing }] : [];
  });
}

export function expandPermissionSelection(keys: readonly string[]): PermissionKey[] {
  assertPermissionKeys(keys);
  const selected = new Set<PermissionKey>();
  const add = (permission: PermissionKey) => {
    for (const dependency of permissionDependencies[permission] ?? []) add(dependency);
    selected.add(permission);
  };
  for (const permission of keys) add(permission);
  return permissionCatalogue.filter(({ key }) => selected.has(key)).map(({ key }) => key);
}

export const permissionKeySchema = z.string().refine(isPermissionKey, "Unknown permission");

export const permissionSelectionSchema = z
  .array(permissionKeySchema)
  .max(permissionCatalogue.length)
  .transform((keys) => [...new Set(keys)] as PermissionKey[])
  .superRefine((keys, context) => {
    for (const issue of findMissingPermissionDependencies(keys)) {
      context.addIssue({
        code: "custom",
        message: `${issue.permission} requires ${issue.missing.join(", ")}`
      });
    }
  });
