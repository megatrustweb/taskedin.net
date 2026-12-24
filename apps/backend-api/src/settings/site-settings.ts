import { BadRequestException } from "@nestjs/common";
import {
  maintenanceBlockSchema,
  readRobotsPaths,
  analyticsEventsSchema,
  publicCtaPageIdSchema,
  resolveSiteSeo,
  normalizedSiteAddress,
  publicSiteOrigin,
  type SiteAddressField,
  siteAnalyticsMode,
  siteGa4Id,
  siteGtmId,
  siteRobotsText,
  siteSeoSchema
} from "@taskedin/shared-types-validation";
import type { Prisma, SiteSettings } from "@taskedin/database/client";
import type { UpdateSiteSettingsDto } from "./dto/settings.dto.js";

function storedOptions(value: Prisma.JsonValue) {
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}

export function siteOptions(value: Prisma.JsonValue, includeNotice = false) {
  const options = storedOptions(value);
  const maintenanceBlock =
    includeNotice && options.maintenanceBlock
      ? maintenanceBlockSchema.safeParse(options.maintenanceBlock).data
      : undefined;
  const landingPageId = publicCtaPageIdSchema.safeParse(options.landingPageId).data;
  const analyticsEvents = analyticsEventsSchema.safeParse(options.analyticsEvents).data;
  return {
    ...(maintenanceBlock && { maintenanceBlock }),
    ...(landingPageId && { landingPageId }),
    ...(analyticsEvents && { analyticsEvents }),
    seo: resolveSiteSeo(options.seo),
    analyticsMode: siteAnalyticsMode.safeParse(options.analyticsMode).data ?? "auto"
  };
}

export function adminSiteSettings(row: SiteSettings) {
  const {
    id,
    updatedAt,
    defaultLanguage,
    siteUrl,
    adminUrl,
    apiUrl,
    maintenanceMode,
    publicPageLoaderEnabled,
    sitemapEnabled,
    robotsTxt,
    ga4MeasurementId,
    gtmContainerId
  } = row;
  const environment = process.env.APP_ENV;
  const deployed = environment === "staging" || environment === "production";
  const site = publicSiteOrigin(siteUrl, process.env.PUBLIC_SITE_URL, environment);
  return {
    id,
    updatedAt,
    defaultLanguage,
    siteUrl: site,
    adminUrl:
      normalizedSiteAddress(adminUrl, "adminUrl", environment) ??
      normalizedSiteAddress(process.env.ADMIN_SITE_URL, "adminUrl", environment),
    apiUrl:
      normalizedSiteAddress(apiUrl, "apiUrl", environment) ??
      (deployed && site ? site + "/api/v1" : null),
    maintenanceMode,
    publicPageLoaderEnabled,
    sitemapEnabled,
    robotsTxt,
    ga4MeasurementId,
    gtmContainerId,
    ...siteOptions(row.settingsJson, true)
  };
}

function invalid(): never {
  throw new BadRequestException("Invalid site settings.");
}

function checked(
  value: string | null | undefined,
  schema: { safeParse: (input: unknown) => { success: boolean; data?: string } }
) {
  if (value === undefined) return;
  if (value === null || !value.trim()) return null;
  const result = schema.safeParse(value.trim());
  return result.success ? result.data : invalid();
}

function addressPatch(dto: UpdateSiteSettingsDto, field: SiteAddressField) {
  const value = dto[field];
  if (value === undefined) return;
  if (!value?.trim()) return null;
  const result = normalizedSiteAddress(value, field, process.env.APP_ENV);
  if (!result) {
    throw new BadRequestException({
      code: "INVALID_SITE_ADDRESS",
      field,
      message: "Check the site address and deployment protocol."
    });
  }
  return result;
}

export function sitePatch(dto: UpdateSiteSettingsDto, row: SiteSettings | null) {
  const patch: Prisma.SiteSettingsUpdateManyMutationInput = {
    defaultLanguage: dto.defaultLanguage ? (dto.defaultLanguage === "en" ? "EN" : "AR") : undefined,
    siteUrl: addressPatch(dto, "siteUrl"),
    adminUrl: addressPatch(dto, "adminUrl"),
    apiUrl: addressPatch(dto, "apiUrl"),
    maintenanceMode: dto.maintenanceMode,
    publicPageLoaderEnabled: dto.publicPageLoaderEnabled,
    sitemapEnabled: dto.sitemapEnabled
  };
  if (dto.robotsTxt !== undefined) {
    if (!readRobotsPaths(dto.robotsTxt)) invalid();
    const canonical = siteRobotsText(dto.robotsTxt);
    if (canonical.length > 8000) invalid();
    patch.robotsTxt = canonical;
  }
  if (
    dto.maintenanceBlock !== undefined ||
    dto.seo !== undefined ||
    dto.analyticsMode !== undefined ||
    dto.landingPageId !== undefined ||
    dto.analyticsEvents !== undefined
  ) {
    const value = row?.settingsJson;
    if (value != null && (typeof value !== "object" || Array.isArray(value))) invalid();
    const previous = storedOptions(value ?? null);
    const maintenance =
      dto.maintenanceBlock === undefined
        ? undefined
        : maintenanceBlockSchema.safeParse(dto.maintenanceBlock);
    if (maintenance && !maintenance.success) invalid();
    const seo = dto.seo === undefined ? undefined : siteSeoSchema.safeParse(dto.seo);
    if (seo && !seo.success) invalid();
    if (dto.landingPageId != null && !publicCtaPageIdSchema.safeParse(dto.landingPageId).success)
      invalid();
    if (
      dto.analyticsEvents !== undefined &&
      !analyticsEventsSchema.safeParse(dto.analyticsEvents).success
    )
      invalid();
    patch.settingsJson = {
      ...previous,
      ...(dto.landingPageId !== undefined && { landingPageId: dto.landingPageId }),
      ...(dto.analyticsEvents !== undefined && { analyticsEvents: dto.analyticsEvents }),
      ...(maintenance && { maintenanceBlock: maintenance.data }),
      ...(seo && { seo: seo.data }),
      ...(dto.analyticsMode && { analyticsMode: dto.analyticsMode })
    };
  }
  if (
    dto.ga4MeasurementId !== undefined ||
    dto.gtmContainerId !== undefined ||
    dto.analyticsMode !== undefined
  ) {
    const mode = dto.analyticsMode ?? siteOptions(row?.settingsJson ?? null).analyticsMode;
    const ga = checked(dto.ga4MeasurementId, siteGa4Id);
    const gtm = checked(dto.gtmContainerId, siteGtmId);
    if (
      (mode === "ga4" || mode === "both") &&
      !siteGa4Id.safeParse(ga === undefined ? row?.ga4MeasurementId : ga).success
    )
      invalid();
    if (
      (mode === "gtm" || mode === "both") &&
      !siteGtmId.safeParse(gtm === undefined ? row?.gtmContainerId : gtm).success
    )
      invalid();
    patch.ga4MeasurementId = ga;
    patch.gtmContainerId = gtm;
  }
  return patch;
}

export function nextSettingsTimestamp(expected: string) {
  return new Date(Math.max(Date.now(), Date.parse(expected) + 1));
}
