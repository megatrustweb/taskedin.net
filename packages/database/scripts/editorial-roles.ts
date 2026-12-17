import { expandPermissionSelection, type PermissionKey } from "@taskedin/shared-types-validation";

const editorResources = [
  "templates.read",
  "blocks.read",
  "media.read",
  "settings.read",
  "branding.read",
  "external_links.read",
  "navigation.read"
] as const;

function role(key: string, nameAr: string, nameEn: string, grants: readonly PermissionKey[]) {
  return { key, nameAr, nameEn, grants: expandPermissionSelection(grants) };
}

export const staffRolePresets = [
  role("page_author", "محرر صفحات", "Page Author", [
    "pages.write",
    "page_builder.write",
    "media.write",
    ...editorResources
  ]),
  role("publishing_manager", "مدير النشر", "Publishing Manager", [
    "pages.publish",
    "page_builder.write",
    "features.publish",
    "blog.publish",
    "media.write",
    ...editorResources
  ]),
  role("campaign_manager", "مدير الحملات", "Campaign Manager", [
    "popups.publish",
    "pages.read",
    "media.write",
    "external_links.read",
    "app_download.read"
  ]),
  role("pricing_specialist", "مسؤول التسعير", "Pricing Specialist", [
    "pricing.write",
    "media.read",
    "quotes.write"
  ]),
  role("customer_support", "دعم العملاء", "Customer Support", [
    "forms.write",
    "popup_leads.write",
    "quotes.write"
  ]),
  role("audit_reviewer", "مراجع العمليات", "Audit Reviewer", ["audit.read", "roles.read"])
] as const;
