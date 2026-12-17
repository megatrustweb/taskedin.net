import type { PrismaService } from "../database/prisma.service.js";
import type { CaptchaVerifier } from "./captcha/captcha-verifier.js";
import {
  resolvePublicTheme,
  resolvePublicHeaderConfig,
  type DefaultLanguage
} from "@taskedin/shared-types-validation";
import {
  buildPublicNavigation,
  navigationItemSelect,
  pageRouteSelect
} from "./public-navigation.js";
import {
  addValidationIssue,
  brandingMediaFields,
  brandingSelect,
  externalLinkSelect,
  footerSectionSelect,
  projectPublicBranding,
  projectPublicExternalLink,
  projectPublicFooterSection,
  projectPublicSiteSettings,
  siteSettingsSelect,
  type PublicValidationIssue
} from "./public-site-projection.js";
import { collectPublicMediaIds } from "./public-media.js";
import { isRouteReachablePage } from "./public-route-reachability.js";

// Cache only site-wide values and media IDs. Each request loads its own public media.
export async function loadPublicBootstrap(prisma: PrismaService, captchaVerifier: CaptchaVerifier) {
  const [
    captcha,
    siteSettings,
    persistedBranding,
    externalLinks,
    navigationRows,
    footer,
    routePages
  ] = await Promise.all([
    captchaVerifier.resolve?.() ?? captchaVerifier,
    prisma.siteSettings.findUnique({
      where: { singletonKey: "site" },
      select: siteSettingsSelect()
    }),
    prisma.brandingSettings.findUnique({
      where: { singletonKey: "brand" },
      select: brandingSelect()
    }),
    prisma.externalLink.findMany({
      where: { status: "ACTIVE" },
      select: externalLinkSelect(),
      orderBy: { ordering: "asc" }
    }),
    prisma.navigationItem.findMany({
      select: navigationItemSelect,
      orderBy: [{ ordering: "asc" }, { id: "asc" }]
    }),
    prisma.footerSection.findMany({
      select: footerSectionSelect(),
      orderBy: { ordering: "asc" }
    }),
    prisma.page.findMany({
      where: { purpose: { not: "NOT_FOUND" }, status: "PUBLISHED" },
      select: pageRouteSelect(),
      orderBy: [{ parentId: "asc" }, { ordering: "asc" }]
    })
  ]);

  // Invalid presentation data falls back to the validated theme and header defaults.
  const validationIssues: PublicValidationIssue[] = [];
  const themeResolution = resolvePublicTheme(persistedBranding?.themeConfig);
  const headerResolution = resolvePublicHeaderConfig(persistedBranding?.headerConfig);
  if (
    persistedBranding?.themeConfig !== null &&
    persistedBranding?.themeConfig !== undefined &&
    themeResolution.issues.length > 0
  ) {
    addValidationIssue(validationIssues, "theme");
  }
  if (
    persistedBranding?.headerConfig !== null &&
    persistedBranding?.headerConfig !== undefined &&
    headerResolution.issues.length > 0
  ) {
    addValidationIssue(validationIssues, "header");
  }
  const defaultLanguage: DefaultLanguage =
    !siteSettings || siteSettings.defaultLanguage === "AR" ? "ar" : "en";
  const navigation = buildPublicNavigation(
    navigationRows,
    routePages,
    defaultLanguage,
    validationIssues
  );
  const publicSiteSettings = projectPublicSiteSettings(siteSettings);
  const branding = projectPublicBranding(persistedBranding);
  const publicExternalLinks = externalLinks.map(projectPublicExternalLink);
  const publicFooter = footer.map(projectPublicFooterSection);
  const routePagesById = new Map(routePages.map((page) => [page.id, page]));
  const reachablePages = routePages
    .filter((page) => page.purpose !== "NOT_FOUND")
    .filter((page) => isRouteReachablePage(page, routePagesById));
  const routeCatalogue = reachablePages.map(({ id, parentId, slugAr, slugEn }) => ({
    id,
    parentId,
    slugAr,
    slugEn
  }));
  const brandingIds = brandingMediaFields.map((field) => persistedBranding?.[field]);
  const mediaIds = collectPublicMediaIds(
    {
      header: headerResolution.data,
      navigation,
      footer: publicFooter
    },
    brandingIds
  );

  return {
    mediaIds,
    response: {
      ...(captcha.publicConfig ? { captcha: captcha.publicConfig } : {}),
      siteSettings: publicSiteSettings,
      defaultLanguage,
      branding,
      theme: themeResolution.data,
      header: headerResolution.data,
      routeCatalogue,
      contactPageId: reachablePages.find((page) => page.purpose === "CONTACT")?.id ?? null,
      navigation,
      footer: publicFooter,
      externalLinks: publicExternalLinks,
      validationIssues
    }
  };
}
