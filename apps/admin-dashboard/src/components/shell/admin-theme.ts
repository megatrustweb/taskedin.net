import { currentUploadUrl, sanitizePublicInternalUrl } from "@taskedin/shared-types-validation";
import type { BrandingSettings, MediaFile, SiteSettings } from "../../lib/types";
import type { AdminLocale } from "../../i18n/admin-locale";

const hexColorPattern = /^#[0-9a-f]{6}$/i;
const radiusPattern = /^(?:[0-9]|1[0-6])px$/;
const fontStacks: Record<string, string> = {
  inter: "Inter, ui-sans-serif, system-ui, sans-serif",
  montserrat: "Montserrat, Inter, ui-sans-serif, system-ui, sans-serif",
  "montserrat alternates":
    "Montserrat Alternates, Montserrat, Inter, ui-sans-serif, system-ui, sans-serif"
};

export interface ResolvedAdminTheme {
  brandName: string;
  primaryColor: string;
  secondaryColor: string;
  backgroundColor: string;
  textColor: string;
  fontStack: string;
  buttonRadius: string;
  logoUrl: string | null;
  siteUrl: string | null;
}

export const ADMIN_THEME_DEFAULTS: ResolvedAdminTheme = Object.freeze({
  brandName: "Taskedin",
  primaryColor: "#71509c",
  secondaryColor: "#6ebbb9",
  backgroundColor: "#ffffff",
  textColor: "#25212a",
  fontStack: fontStacks.inter,
  buttonRadius: "6px",
  logoUrl: null,
  siteUrl: null
});

function resolveColor(value: string | null | undefined, fallback: string) {
  const normalized = value?.trim();
  return normalized && hexColorPattern.test(normalized) ? normalized.toLowerCase() : fallback;
}

function resolveSafeUrl(value: string | null | undefined) {
  if (!value) return null;

  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function resolveBrandName(value: string | null | undefined) {
  const normalized = value?.trim();
  return normalized && normalized.length <= 80 ? normalized : ADMIN_THEME_DEFAULTS.brandName;
}

function resolveFontStack(value: string | null | undefined) {
  const normalized = value?.trim().toLowerCase();
  return normalized
    ? (fontStacks[normalized] ?? ADMIN_THEME_DEFAULTS.fontStack)
    : ADMIN_THEME_DEFAULTS.fontStack;
}

export function resolveAdminTheme(
  branding?: BrandingSettings | null,
  siteSettings?: SiteSettings | null,
  media: readonly MediaFile[] = [],
  locale: AdminLocale = "en"
): ResolvedAdminTheme {
  const configuredLogoId = branding?.lightLogoMediaId ?? branding?.primaryLogoMediaId;
  const configuredLogo = configuredLogoId
    ? media.find((file) => file.id === configuredLogoId)
    : undefined;

  return {
    brandName: resolveBrandName(
      locale === "ar"
        ? (branding?.brandNameAr ?? branding?.brandNameEn)
        : (branding?.brandNameEn ?? branding?.brandNameAr)
    ),
    primaryColor: resolveColor(branding?.primaryColor, ADMIN_THEME_DEFAULTS.primaryColor),
    secondaryColor: resolveColor(branding?.secondaryColor, ADMIN_THEME_DEFAULTS.secondaryColor),
    backgroundColor: resolveColor(branding?.backgroundColor, ADMIN_THEME_DEFAULTS.backgroundColor),
    textColor: resolveColor(branding?.textColor, ADMIN_THEME_DEFAULTS.textColor),
    fontStack: resolveFontStack(branding?.fontFamily),
    buttonRadius:
      branding?.buttonRadius && radiusPattern.test(branding.buttonRadius.trim())
        ? branding.buttonRadius.trim()
        : ADMIN_THEME_DEFAULTS.buttonRadius,
    logoUrl:
      sanitizePublicInternalUrl(currentUploadUrl(configuredLogo?.publicUrl ?? "")) ??
      resolveSafeUrl(configuredLogo?.publicUrl),
    siteUrl: resolveSafeUrl(siteSettings?.siteUrl)
  };
}

export function buildAdminThemeStyle(theme: ResolvedAdminTheme): Record<string, string> {
  return {
    "--admin-brand-primary": theme.primaryColor,
    "--admin-secondary": theme.secondaryColor,
    "--admin-brand-background-light": theme.backgroundColor,
    "--admin-brand-text-light": theme.textColor,
    "--admin-font-family": theme.fontStack,
    "--admin-button-radius": theme.buttonRadius
  };
}
