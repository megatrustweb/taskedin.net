/** Fixed copy boundary and package checks for the 1.1.0 content transition. */
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { resolve } from "node:path";

export const release = "1.1.0";
export const marker = "cms.content-release." + release;
export const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
export const digest = (value) => hash(JSON.stringify(value));
export const hex = /^[a-f0-9]{64}$/u;
export const workspace = (name) => createRequire(resolve("packages", name, "package.json"));

export class ReleaseError extends Error {}
export function check(ok, reason) {
  if (!ok) throw new ReleaseError(reason);
}

// Insert parents first. Reverse order for replacement. Keep access tables separate.
export const authored = [
  "MediaFolder",
  "MediaFile",
  "SiteSettings",
  "BrandingSettings",
  "ExternalLink",
  "WidgetDefinition",
  "BlockDefinition",
  "Template",
  "TemplateSection",
  "Page",
  "PageWidget",
  "PublicRedirect",
  "PopupTypeDefaults",
  "PopupCampaign",
  "PopupCampaignTargetPage",
  "NavigationItem",
  "FooterSection",
  "BlogCategory",
  "BlogTag",
  "BlogPost",
  "BlogPostTag",
  "FeatureCategory",
  "Feature",
  "FeatureCardPresentation",
  "RequestType",
  "PricingPlan",
  "PricingModule",
  "PricingPlanModule",
  "PricingComparisonRow",
  "FAQCategory",
  "FAQItem",
  "OnboardingCategory",
  "OnboardingVideo"
];
export const access = ["Role", "Permission", "RolePermission"];
export const scope = [...authored, ...access];

export function checkShape(tables, fields) {
  check(Object.keys(tables).sort().join() === [...scope].sort().join(), "unexpected-table");
  for (const key of scope) {
    const rows = tables[key];
    check(Array.isArray(rows) && rows.length <= 50000, "invalid-record-count-" + key);
    for (const row of rows) {
      check(row && Object.keys(row).sort().join() === fields[key], "invalid-columns-" + key);
      for (const field of ["createdById", "updatedById", "uploadedById"]) {
        if (Object.hasOwn(row, field)) check(row[field] === null, "source-actor");
      }
    }
  }
  check(
    tables.SiteSettings.length === 1 && tables.BrandingSettings.length === 1,
    "missing-settings"
  );
  check(
    tables.MediaFile.length &&
      tables.Template.length &&
      tables.PageWidget.length &&
      tables.Page.some((p) => p.purpose === "HOME" && p.status === "PUBLISHED"),
    "empty-content"
  );
  const admin = tables.Role.find((r) => r.key === "super_admin" && r.isSystem);
  const grants = new Set(
    tables.RolePermission.filter((g) => g.roleId === admin?.id).map((g) => g.permissionId)
  );
  check(
    admin && tables.Permission.length > 0 && tables.Permission.every((p) => grants.has(p.id)),
    "invalid-admin-grants"
  );
}

// This offline import accepts only the pinned trusted export. Reject mixed environments.
export function parseArgs([action, profile, dir, manifestSha256, planSha256, ...extra], env) {
  check(["staging", "production"].includes(profile) && !extra.length, "invalid-arguments");
  check(
    action === "export"
      ? manifestSha256 === undefined
      : hex.test(manifestSha256) &&
          ((action === "plan" && planSha256 === undefined) ||
            (action === "apply" && hex.test(planSha256))),
    "invalid-command"
  );
  const db = new URL(env.DATABASE_URL);
  check(
    ["postgres:", "postgresql:"].includes(db.protocol) &&
      !["false", "0"].includes(env.NODE_TLS_REJECT_UNAUTHORIZED),
    "unsafe-runtime"
  );
  if (action === "export") {
    check(
      env.APP_ENV === "local" &&
        ["localhost", "127.0.0.1", "[::1]"].includes(db.hostname) &&
        db.pathname === "/taskedin_cms_dev",
      "source-environment"
    );
  } else {
    check(
      env.APP_ENV === profile &&
        env.NODE_ENV === "production" &&
        db.pathname.length > 1 &&
        db.pathname !== "/taskedin_cms_dev",
      "environment-mismatch"
    );
    check(
      profile === "production" ? env.STORAGE_PROVIDER === "s3" : !!env.MEDIA_LOCAL_UPLOAD_DIR,
      "wrong-target-storage"
    );
    check(env.ODOO_SYNC_ENABLED !== "true" && env.ODOO_LIVE_ENABLED !== "true", "provider-active");
  }
  return { action, profile, dir, manifestSha256, planSha256 };
}
