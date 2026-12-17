import type { Prisma } from "@taskedin/database/client";
import { publicSiteOrigin, sanitizePublicHttpUrl } from "@taskedin/shared-types-validation";
import { siteOptions } from "../settings/site-settings.js";

export type PublicValidationIssue = {
  section: "theme" | "header" | "navigation";
  code: "invalid_persisted_config";
};

// A single issue per section lets callers report invalid persisted data without exposing it.
export function addValidationIssue(
  issues: PublicValidationIssue[],
  section: PublicValidationIssue["section"]
) {
  if (!issues.some((issue) => issue.section === section)) {
    issues.push({ section, code: "invalid_persisted_config" });
  }
}

export const brandingMediaFields = [
  "primaryLogoMediaId",
  "secondaryLogoMediaId",
  "lightLogoMediaId",
  "darkLogoMediaId",
  "faviconMediaId",
  "appIconMediaId",
  "defaultOgImageMediaId",
  "companyProfileMediaId"
] as const;

// Keep the database selection and public response separate. Settings JSON can contain private fields.
export function siteSettingsSelect() {
  return {
    settingsJson: true,
    maintenanceMode: true,
    defaultLanguage: true,
    publicPageLoaderEnabled: true,
    siteUrl: true,
    robotsTxt: true,
    sitemapEnabled: true,
    ga4MeasurementId: true,
    gtmContainerId: true
  } satisfies Prisma.SiteSettingsSelect;
}

export function brandingSelect() {
  return {
    brandNameAr: true,
    brandNameEn: true,
    brandShortDescriptionAr: true,
    brandShortDescriptionEn: true,
    primaryLogoMediaId: true,
    secondaryLogoMediaId: true,
    lightLogoMediaId: true,
    darkLogoMediaId: true,
    faviconMediaId: true,
    appIconMediaId: true,
    primaryColor: true,
    secondaryColor: true,
    accentColor: true,
    backgroundColor: true,
    textColor: true,
    fontFamily: true,
    buttonRadius: true,
    uiRadiusToken: true,
    defaultOgImageMediaId: true,
    defaultSeoDescription: true,
    contactDisplayValues: true,
    footerDescriptionAr: true,
    footerDescriptionEn: true,
    companyProfileMediaId: true,
    brandAssetAltTextAr: true,
    brandAssetAltTextEn: true,
    themeConfig: true,
    headerConfig: true
  } satisfies Prisma.BrandingSettingsSelect;
}

export function externalLinkSelect() {
  return {
    id: true,
    key: true,
    labelAr: true,
    labelEn: true,
    url: true,
    openInNewTab: true,
    visibleInAr: true,
    visibleInEn: true,
    ordering: true
  } satisfies Prisma.ExternalLinkSelect;
}

export function footerSectionSelect() {
  return {
    id: true,
    titleAr: true,
    titleEn: true,
    contentAr: true,
    contentEn: true,
    ordering: true,
    visibleInAr: true,
    visibleInEn: true
  } satisfies Prisma.FooterSectionSelect;
}

type SiteSettingsRow = Prisma.SiteSettingsGetPayload<{
  select: ReturnType<typeof siteSettingsSelect>;
}>;
type BrandingRow = Prisma.BrandingSettingsGetPayload<{
  select: ReturnType<typeof brandingSelect>;
}>;
type ExternalLinkRow = Prisma.ExternalLinkGetPayload<{
  select: ReturnType<typeof externalLinkSelect>;
}>;
type FooterSectionRow = Prisma.FooterSectionGetPayload<{
  select: ReturnType<typeof footerSectionSelect>;
}>;

export function projectPublicSiteSettings(row: SiteSettingsRow | null) {
  if (!row) return { publicPageLoaderEnabled: true, siteUrl: undefined };
  return {
    ...siteOptions(row.settingsJson),
    visitorNotice: row.maintenanceMode ? ("maintenance" as const) : null,
    defaultLanguage: row.defaultLanguage,
    publicPageLoaderEnabled: row.publicPageLoaderEnabled ?? true,
    siteUrl:
      row.siteUrl && !sanitizePublicHttpUrl(row.siteUrl)
        ? null
        : publicSiteOrigin(row.siteUrl, process.env.PUBLIC_SITE_URL, process.env.APP_ENV),
    robotsTxt: row.robotsTxt,
    sitemapEnabled: row.sitemapEnabled,
    ga4MeasurementId: row.ga4MeasurementId,
    gtmContainerId: row.gtmContainerId
  };
}

export function projectPublicBranding(row: BrandingRow | null) {
  if (!row) return null;
  return {
    brandNameAr: row.brandNameAr,
    brandNameEn: row.brandNameEn,
    brandShortDescriptionAr: row.brandShortDescriptionAr,
    brandShortDescriptionEn: row.brandShortDescriptionEn,
    primaryLogoMediaId: row.primaryLogoMediaId,
    secondaryLogoMediaId: row.secondaryLogoMediaId,
    lightLogoMediaId: row.lightLogoMediaId,
    darkLogoMediaId: row.darkLogoMediaId,
    faviconMediaId: row.faviconMediaId,
    appIconMediaId: row.appIconMediaId,
    primaryColor: row.primaryColor,
    secondaryColor: row.secondaryColor,
    accentColor: row.accentColor,
    backgroundColor: row.backgroundColor,
    textColor: row.textColor,
    fontFamily: row.fontFamily,
    buttonRadius: row.buttonRadius,
    uiRadiusToken: row.uiRadiusToken,
    defaultOgImageMediaId: row.defaultOgImageMediaId,
    defaultSeoDescription: row.defaultSeoDescription,
    contactDisplayValues: row.contactDisplayValues,
    footerDescriptionAr: row.footerDescriptionAr,
    footerDescriptionEn: row.footerDescriptionEn,
    companyProfileMediaId: row.companyProfileMediaId,
    brandAssetAltTextAr: row.brandAssetAltTextAr,
    brandAssetAltTextEn: row.brandAssetAltTextEn
  };
}

export function projectPublicExternalLink(row: ExternalLinkRow) {
  return {
    id: row.id,
    key: row.key,
    labelAr: row.labelAr,
    labelEn: row.labelEn,
    url: sanitizePublicHttpUrl(row.url),
    openInNewTab: row.openInNewTab,
    visibleInAr: row.visibleInAr,
    visibleInEn: row.visibleInEn,
    ordering: row.ordering
  };
}

export function projectPublicFooterSection(row: FooterSectionRow) {
  return {
    id: row.id,
    titleAr: row.titleAr,
    titleEn: row.titleEn,
    contentAr: row.contentAr,
    contentEn: row.contentEn,
    ordering: row.ordering,
    visibleInAr: row.visibleInAr,
    visibleInEn: row.visibleInEn
  };
}
