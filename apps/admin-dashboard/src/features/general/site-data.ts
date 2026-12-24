import {
  maintenanceBlockSchema,
  resolveSiteSeo,
  siteSeoSchema,
  normalizedSiteAddress,
  siteGa4Id,
  siteGtmId,
  readRobotsPaths,
  siteRobotsText
} from "@taskedin/shared-types-validation";
import type { BrandingSnapshot, SiteSettings } from "../../lib/types";
import type { AdminMessageKey } from "../../i18n/messages/catalog";
import type { GeneralTab } from "./general-tabs";
import { serializeBrandingUpdate } from "../../lib/branding-update";
import { sameEditorBaseline } from "../editor-safety/editor-dirty-state";

export type SiteTab = Exclude<GeneralTab, "external-links" | "branding">;
export type EditorRecord =
  | { kind: "branding"; value: BrandingSnapshot }
  | { kind: SiteTab; value: SiteSettings };

export function invalidSiteSettings({ kind, value }: EditorRecord): AdminMessageKey | undefined {
  if (
    kind === "site" &&
    (["siteUrl", "adminUrl", "apiUrl"] as const).some(
      (key) => value[key]?.trim() && !normalizedSiteAddress(value[key], key)
    )
  )
    return "general.urlInvalid";
  if (
    kind === "site" &&
    value.maintenanceBlock &&
    !maintenanceBlockSchema.safeParse(value.maintenanceBlock).success
  )
    return "general.maintenance.invalid";
  if (kind === "seo" && !siteSeoSchema.safeParse(value.seo ?? {}).success)
    return "general.patternHint";
  if (
    kind === "robots" &&
    (!readRobotsPaths(value.robotsTxt) || siteRobotsText(value.robotsTxt).length > 8000)
  )
    return "general.invalidPaths";
  if (kind === "analytics") {
    const { ga4MeasurementId: ga, gtmContainerId: gtm, analyticsMode: mode } = value;
    if ((ga || mode === "ga4" || mode === "both") && !siteGa4Id.safeParse(ga).success)
      return "general.invalidId";
    if ((gtm || mode === "gtm" || mode === "both") && !siteGtmId.safeParse(gtm).success)
      return "general.invalidId";
  }
}

export function requiresConfirmation(next: EditorRecord, base: EditorRecord) {
  if (next.kind === "branding" && next.value.useLocalizedDescriptions) return true;
  if (next.kind === "branding" || base.kind === "branding") return false;
  if (next.kind === "site")
    return (
      next.value.maintenanceMode !== base.value.maintenanceMode ||
      next.value.landingPageId !== base.value.landingPageId ||
      next.value.defaultLanguage !== base.value.defaultLanguage ||
      next.value.siteUrl !== base.value.siteUrl ||
      next.value.adminUrl !== base.value.adminUrl ||
      next.value.apiUrl !== base.value.apiUrl
    );
  if (next.kind === "sitemap") return !next.value.sitemapEnabled;
  return next.kind === "robots" && readRobotsPaths(next.value.robotsTxt)?.includes("/");
}

// Never store environment defaults as permanent overrides when another setting changes.
function changedAddresses(value: SiteSettings, previous: SiteSettings) {
  const changes: Partial<Record<"siteUrl" | "adminUrl" | "apiUrl", string | null>> = {};
  for (const field of ["siteUrl", "adminUrl", "apiUrl"] as const) {
    if (value[field] !== previous[field]) changes[field] = value[field]?.trim() || null;
  }
  if (
    changes.siteUrl !== undefined &&
    changes.apiUrl === undefined &&
    previous.siteUrl &&
    previous.apiUrl === previous.siteUrl + "/api/v1"
  ) {
    changes.apiUrl = null;
  }
  return changes;
}

export function generalPatch(draft: EditorRecord, baseline: EditorRecord) {
  if (draft.kind === "branding") {
    if (baseline.kind !== "branding") throw new Error("Unexpected settings group");
    const { headerConfig: ignored, ...fields } = serializeBrandingUpdate(draft.value);
    void ignored;
    const changes = Object.fromEntries(
      Object.entries(fields).filter(
        ([key, value]) => key === "expectedUpdatedAt" || value !== Reflect.get(baseline.value, key)
      )
    );
    if (!sameEditorBaseline(draft.value.themeConfig, baseline.value.themeConfig))
      changes.themeConfig = draft.value.themeConfig;
    return changes;
  }
  const row = draft.value;
  const version = { expectedUpdatedAt: row.updatedAt };
  switch (draft.kind) {
    case "site":
      return {
        ...version,
        defaultLanguage: row.defaultLanguage.toLowerCase(),
        ...(baseline.kind === "site" &&
          (baseline.value.landingPageId ?? null) !== (row.landingPageId ?? null) && {
            landingPageId: row.landingPageId ?? null
          }),
        ...(baseline.kind === "site" && changedAddresses(row, baseline.value)),
        maintenanceMode: row.maintenanceMode,
        ...(baseline.kind === "site" &&
          row.maintenanceBlock &&
          !sameEditorBaseline(row.maintenanceBlock, baseline.value.maintenanceBlock) && {
            maintenanceBlock: maintenanceBlockSchema.parse(row.maintenanceBlock)
          }),
        publicPageLoaderEnabled: row.publicPageLoaderEnabled ?? true
      };
    case "seo":
      return { ...version, seo: resolveSiteSeo(row.seo) };
    case "sitemap":
      return { ...version, sitemapEnabled: row.sitemapEnabled ?? true };
    case "robots":
      return { ...version, robotsTxt: siteRobotsText(row.robotsTxt) };
    case "analytics":
      return {
        ...version,
        analyticsMode: row.analyticsMode ?? "auto",
        ...(row.analyticsEvents && { analyticsEvents: row.analyticsEvents }),
        ga4MeasurementId: row.ga4MeasurementId?.trim() || null,
        gtmContainerId: row.gtmContainerId?.trim() || null
      };
  }
}
