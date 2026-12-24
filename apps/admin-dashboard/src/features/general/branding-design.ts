import {
  defaultPublicTheme,
  derivePublicDarkPalette,
  publicLightEffects,
  type PublicThemeConfig
} from "@taskedin/shared-types-validation";
import type { BrandingSnapshot } from "../../lib/types";

export type Scheme = "light" | "dark";
export const swatches = [
  ["primary", "secondary", "accent", "onBrand"],
  ["textPrimary", "textMuted", "textSubtle"],
  [
    "canvas",
    "section",
    "surface",
    "surfaceElevated",
    "surfaceSoft",
    "surfaceInset",
    "footerSurface"
  ],
  ["decorationPrimary", "decorationSecondary", "ratingStar", "trustpilot"]
] as const;
export type ColorRole = (typeof swatches)[number][number];
const effects = [
  "decorationPrimary",
  "decorationSecondary",
  "textSubtle",
  "surfaceInset",
  "onBrand",
  "footerSurface",
  "ratingStar",
  "trustpilot"
] as const;

export const typography = [
  ["display", 24, 96],
  ["headline", 20, 40],
  ["title", 14, 36],
  ["body", 12, 24],
  ["label", 10, 18]
] as const;

export function brandColors(theme: PublicThemeConfig, scheme: Scheme): Record<ColorRole, string> {
  if (scheme === "dark") {
    const colors = derivePublicDarkPalette(theme);
    return {
      ...colors,
      ratingStar: theme.darkColors?.ratingStar ?? publicLightEffects(theme).ratingStar,
      trustpilot: theme.darkColors?.trustpilot ?? publicLightEffects(theme).trustpilot,
      accent: theme.darkColors?.accent ?? colors.secondary,
      decorationPrimary: theme.darkColors?.decorationPrimary ?? colors.primary,
      decorationSecondary: theme.darkColors?.decorationSecondary ?? colors.secondary,
      footerSurface: theme.darkColors?.footerSurface ?? colors.surfaceInset
    };
  }
  return {
    ...theme.semanticColors,
    ...publicLightEffects(theme),
    canvas: theme.semanticColors.surfaceDefault,
    section: theme.semanticColors.surfaceDefault,
    surfaceElevated: theme.semanticColors.surface,
    accent: theme.gradients.brand.to
  };
}

export function updateBrandColor(
  value: BrandingSnapshot,
  theme: PublicThemeConfig,
  scheme: Scheme,
  role: ColorRole,
  color: string
): BrandingSnapshot {
  if (scheme === "dark") {
    return {
      ...value,
      themeConfig: { ...theme, darkColors: { ...theme.darkColors, [role]: color } }
    };
  }
  if (effects.some((effect) => effect === role)) {
    return {
      ...value,
      themeConfig: { ...theme, lightEffects: { ...theme.lightEffects, [role]: color } }
    };
  }
  const palette = theme.semanticColors;
  const semanticColors = { ...palette };
  const brand = { ...theme.gradients.brand };
  const surface = { ...theme.gradients.surface };
  const next = { ...value };
  switch (role) {
    case "primary":
      if (brand.from === palette.primary) brand.from = color;
      semanticColors.primary = next.primaryColor = color;
      break;
    case "secondary":
      if (brand.to === palette.secondary) brand.to = next.accentColor = color;
      semanticColors.secondary = next.secondaryColor = color;
      break;
    case "accent":
      brand.to = next.accentColor = color;
      break;
    case "surface":
      if (surface.from === palette.surface) surface.from = color;
      semanticColors.surface = next.backgroundColor = color;
      break;
    case "surfaceSoft":
      if (surface.to === palette.surfaceSoft) surface.to = color;
      semanticColors.surfaceSoft = color;
      break;
    case "canvas":
      semanticColors.surfaceDefault = color;
      break;
    case "textPrimary":
      semanticColors.textPrimary = next.textColor = color;
      break;
    case "textMuted":
      semanticColors.textMuted = color;
      break;
  }
  return { ...next, themeConfig: { ...theme, semanticColors, gradients: { brand, surface } } };
}

export function resetBrandDesign(
  value: BrandingSnapshot,
  current: PublicThemeConfig,
  group: Scheme | "type" | "all",
  language?: "en" | "ar"
) {
  const defaults = defaultPublicTheme;
  const theme = { ...current };
  const next = { ...value, themeConfig: theme };
  if (group === "all" || group === "light") {
    theme.semanticColors = defaults.semanticColors;
    theme.gradients = defaults.gradients;
    delete theme.lightEffects;
    next.primaryColor = defaults.semanticColors.primary;
    next.secondaryColor = defaults.semanticColors.secondary;
    next.accentColor = defaults.gradients.brand.to;
    next.textColor = defaults.semanticColors.textPrimary;
    next.backgroundColor = defaults.semanticColors.surface;
  }
  if (group === "all" || group === "dark") delete theme.darkColors;
  if (group === "all" || group === "type") {
    if (group === "type" && language === "ar") {
      theme.fontRoles = { ...theme.fontRoles, ar: defaults.fontRoles.ar };
      theme.typeScaleAr = defaults.typeScale;
    } else {
      const preserveArabic = group === "type" && language === "en";
      theme.fontRoles = preserveArabic
        ? { ...theme.fontRoles, en: defaults.fontRoles.en }
        : defaults.fontRoles;
      if (preserveArabic) theme.typeScaleAr = current.typeScaleAr ?? current.typeScale;
      else delete theme.typeScaleAr;
      theme.typeScale = defaults.typeScale;
      next.fontFamily = "Inter";
    }
  }
  if (group === "all") {
    theme.radii = { ...theme.radii, control: defaults.radii.control };
    next.buttonRadius = defaults.radii.control + "px";
  }
  return next;
}
