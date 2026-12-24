import {
  defaultPublicTheme,
  publicLightEffects,
  publicTypeScale,
  resolvePublicTheme,
  type PublicThemeConfig
} from "@taskedin/shared-types-validation";
import { derivePublicDarkPalette } from "./public-dark-palette";
import type { SupportedLanguage } from "./types";

function pixels(value: number) {
  return `${value}px`;
}

function milliseconds(value: number) {
  return `${value}ms`;
}

function gradient(value: PublicThemeConfig["gradients"]["brand"]) {
  return `linear-gradient(${value.angleDegrees}deg, ${value.from} 0%, ${value.to} 100%)`;
}

function shadow(value: PublicThemeConfig["shadows"]["card"]) {
  const red = Number.parseInt(value.color.slice(1, 3), 16);
  const green = Number.parseInt(value.color.slice(3, 5), 16);
  const blue = Number.parseInt(value.color.slice(5, 7), 16);

  return `${pixels(value.x)} ${pixels(value.y)} ${pixels(value.blur)} ${pixels(value.spread)} rgb(${red} ${green} ${blue} / ${value.opacity})`;
}

function fontVariable(
  role: PublicThemeConfig["fontRoles"][SupportedLanguage]["body"],
  language: SupportedLanguage
) {
  if (language === "ar")
    return role === "deviceArabic" ? "Tahoma, system-ui, Arial, sans-serif" : "var(--font-arabic)";
  return role === "inter" ? "var(--font-inter)" : "var(--font-display)";
}

// Opt in per changed property. Existing responsive sizes stay untouched at defaults.
export function brandTypeOverrides(theme: PublicThemeConfig, language: SupportedLanguage = "en") {
  const safe = resolvePublicTheme(theme).data;
  const typeScale = publicTypeScale(safe, language);
  const overrides: string[] = [];
  if (
    language === "ar" &&
    (safe.fontRoles.ar.body === "deviceArabic" || safe.fontRoles.ar.display === "deviceArabic")
  )
    overrides.push("arabic-fonts");
  for (const role of ["display", "headline", "title", "body", "label"] as const) {
    const reference = defaultPublicTheme.typeScale[role];
    if (typeScale[role].fontSize !== reference.fontSize) overrides.push(`${role}-size`);
    if (typeScale[role].fontWeight !== reference.fontWeight) overrides.push(`${role}-weight`);
  }
  return overrides.join(" ") || undefined;
}

// File-local art includes intentional tints. Leave their authored fallback in
// control until the corresponding role has actually been customized.
function customPaint(theme: PublicThemeConfig) {
  const { semanticColors: light, darkColors: dark, lightEffects: effects } = theme;
  const defaults = defaultPublicTheme.semanticColors;
  const paint: Record<string, string> = {};
  const set = (key: string, value?: string) => {
    if (value) paint[key] = value;
  };
  if (light.surface !== defaults.surface) set("--brand-light-card", light.surface);
  if (light.surfaceSoft !== defaults.surfaceSoft) set("--brand-light-tint", light.surfaceSoft);
  if (light.surfaceDefault !== defaults.surfaceDefault)
    set("--brand-light-background", light.surfaceDefault);
  if (light.textPrimary !== defaults.textPrimary) set("--brand-light-text", light.textPrimary);
  if (light.textMuted !== defaults.textMuted) set("--brand-light-muted", light.textMuted);
  if (light.primary !== defaults.primary) set("--brand-light-primary", light.primary);
  if (light.secondary !== defaults.secondary) set("--brand-light-secondary", light.secondary);
  set("--brand-light-contrast", effects?.onBrand);
  set("--brand-light-art-primary", effects?.decorationPrimary ?? paint["--brand-light-primary"]);
  set(
    "--brand-light-art-secondary",
    effects?.decorationSecondary ?? paint["--brand-light-secondary"]
  );
  if (dark?.decorationPrimary || dark?.primary || paint["--brand-light-primary"])
    set("--brand-dark-art-primary", "var(--public-theme-dark-decoration-primary)");
  if (dark?.decorationSecondary || dark?.secondary || paint["--brand-light-secondary"])
    set("--brand-dark-art-secondary", "var(--public-theme-dark-decoration-secondary)");
  return paint;
}

/**
 * Converts a validated CMS theme into the public site's fixed CSS-variable
 * contract. Every output property is declared here so persisted object keys can
 * never become style property names.
 */
export function publicThemeStyle(theme: PublicThemeConfig, language: SupportedLanguage) {
  const safeTheme = resolvePublicTheme(theme).data;
  const typeScale = publicTypeScale(safeTheme, language);
  const darkPalette = derivePublicDarkPalette(safeTheme);
  const effects = publicLightEffects(safeTheme);
  const { breakpoints } = safeTheme.responsiveProfile;

  return {
    ...customPaint(safeTheme),
    "--background-page-preset": safeTheme.backgroundPresets.page,
    "--public-theme-light-decoration-primary": effects.decorationPrimary,
    "--public-theme-light-rating-star": effects.ratingStar,
    "--public-theme-light-trustpilot": effects.trustpilot,
    "--public-theme-dark-rating-star": safeTheme.darkColors?.ratingStar ?? effects.ratingStar,
    "--public-theme-dark-trustpilot": safeTheme.darkColors?.trustpilot ?? effects.trustpilot,
    "--public-theme-light-decoration-secondary": effects.decorationSecondary,
    "--public-theme-light-on-brand": effects.onBrand,
    "--public-theme-light-text-subtle": effects.textSubtle,
    "--public-theme-light-surface-inset": effects.surfaceInset,
    "--public-theme-light-footer-surface": effects.footerSurface,
    "--public-theme-dark-decoration-primary":
      safeTheme.darkColors?.decorationPrimary ?? darkPalette.primary,
    "--public-theme-dark-decoration-secondary":
      safeTheme.darkColors?.decorationSecondary ?? darkPalette.secondary,
    "--public-theme-dark-footer-surface":
      safeTheme.darkColors?.footerSurface ?? darkPalette.surfaceInset,
    "--background-section-preset": safeTheme.backgroundPresets.section,
    "--breakpoint-expanded": pixels(breakpoints.expanded),
    "--breakpoint-extra-large": pixels(breakpoints.extraLarge),
    "--breakpoint-large": pixels(breakpoints.large),
    "--breakpoint-medium": pixels(breakpoints.medium),
    "--content-max-width": pixels(safeTheme.containers.contentMaxWidth),
    "--font-body": fontVariable(safeTheme.fontRoles[language].body, language),
    "--font-heading": fontVariable(safeTheme.fontRoles[language].display, language),
    "--gutter-compact": pixels(safeTheme.containers.gutters.compact),
    "--gutter-expanded": pixels(safeTheme.containers.gutters.expanded),
    "--gutter-extra-large": pixels(safeTheme.containers.gutters.extraLarge),
    "--gutter-large": pixels(safeTheme.containers.gutters.large),
    "--gutter-medium": pixels(safeTheme.containers.gutters.medium),
    "--motion-amplitude": pixels(safeTheme.motion.amplitude),
    "--motion-duration": milliseconds(safeTheme.motion.durationMs),
    "--motion-opacity": String(safeTheme.motion.opacity),
    "--motion-profile": safeTheme.motion.profile,
    "--public-theme-dark-canvas": darkPalette.canvas,
    "--public-theme-dark-danger": darkPalette.danger,
    "--public-theme-dark-danger-border": darkPalette.dangerBorder,
    "--public-theme-dark-danger-surface": darkPalette.dangerSurface,
    "--public-theme-dark-gradient-brand": darkPalette.gradientBrand,
    "--public-theme-dark-gradient-surface": darkPalette.gradientSurface,
    "--public-theme-dark-info": darkPalette.info,
    "--public-theme-dark-info-border": darkPalette.infoBorder,
    "--public-theme-dark-info-surface": darkPalette.infoSurface,
    "--public-theme-dark-line": darkPalette.line,
    "--public-theme-dark-line-strong": darkPalette.lineStrong,
    "--public-theme-dark-on-brand": darkPalette.onBrand,
    "--public-theme-dark-overlay": darkPalette.overlay,
    "--public-theme-dark-primary": darkPalette.primary,
    "--public-theme-dark-primary-strong": darkPalette.primaryStrong,
    "--public-theme-dark-scrim": darkPalette.scrim,
    "--public-theme-dark-secondary": darkPalette.secondary,
    "--public-theme-dark-section": darkPalette.section,
    "--public-theme-dark-shadow-card": darkPalette.shadowCard,
    "--public-theme-dark-shadow-floating": darkPalette.shadowFloating,
    "--public-theme-dark-success": darkPalette.success,
    "--public-theme-dark-success-border": darkPalette.successBorder,
    "--public-theme-dark-success-surface": darkPalette.successSurface,
    "--public-theme-dark-surface": darkPalette.surface,
    "--public-theme-dark-surface-elevated": darkPalette.surfaceElevated,
    "--public-theme-dark-surface-inset": darkPalette.surfaceInset,
    "--public-theme-dark-surface-soft": darkPalette.surfaceSoft,
    "--public-theme-dark-text-disabled": darkPalette.textDisabled,
    "--public-theme-dark-text-muted": darkPalette.textMuted,
    "--public-theme-dark-text-primary": darkPalette.textPrimary,
    "--public-theme-dark-text-subtle": darkPalette.textSubtle,
    "--public-theme-dark-warning": darkPalette.warning,
    "--public-theme-dark-warning-border": darkPalette.warningBorder,
    "--public-theme-dark-warning-surface": darkPalette.warningSurface,
    "--public-theme-light-gradient-brand": gradient(safeTheme.gradients.brand),
    "--public-theme-light-gradient-surface": gradient(safeTheme.gradients.surface),
    "--public-theme-light-primary": safeTheme.semanticColors.primary,
    "--public-theme-light-secondary": safeTheme.semanticColors.secondary,
    "--public-theme-light-shadow-card": shadow(safeTheme.shadows.card),
    "--public-theme-light-shadow-floating": shadow(safeTheme.shadows.floating),
    "--public-theme-light-surface": safeTheme.semanticColors.surface,
    "--public-theme-light-surface-default": safeTheme.semanticColors.surfaceDefault,
    "--public-theme-light-surface-soft": safeTheme.semanticColors.surfaceSoft,
    "--public-theme-light-text-muted": safeTheme.semanticColors.textMuted,
    "--public-theme-light-text-primary": safeTheme.semanticColors.textPrimary,
    "--radius-card": pixels(safeTheme.radii.card),
    "--radius-control": pixels(safeTheme.radii.control),
    "--radius-pill": pixels(safeTheme.radii.pill),
    "--radius-small": pixels(safeTheme.radii.small),
    "--section-padding-compact": pixels(safeTheme.sectionPadding.compact),
    "--section-padding-expanded": pixels(safeTheme.sectionPadding.expanded),
    "--section-padding-extra-large": pixels(safeTheme.sectionPadding.extraLarge),
    "--section-padding-large": pixels(safeTheme.sectionPadding.large),
    "--section-padding-medium": pixels(safeTheme.sectionPadding.medium),
    "--space-lg": pixels(safeTheme.spacing.lg),
    "--space-md": pixels(safeTheme.spacing.md),
    "--space-section": pixels(safeTheme.spacing.section),
    "--space-sm": pixels(safeTheme.spacing.sm),
    "--space-xl": pixels(safeTheme.spacing.xl),
    "--space-xs": pixels(safeTheme.spacing.xs),
    "--type-body-line-height": pixels(typeScale.body.lineHeight),
    "--type-body-size": pixels(typeScale.body.fontSize),
    "--type-body-weight": String(typeScale.body.fontWeight),
    "--type-display-line-height": pixels(typeScale.display.lineHeight),
    "--type-display-size": pixels(typeScale.display.fontSize),
    "--type-display-weight": String(typeScale.display.fontWeight),
    "--type-headline-line-height": pixels(typeScale.headline.lineHeight),
    "--type-headline-size": pixels(typeScale.headline.fontSize),
    "--type-headline-weight": String(typeScale.headline.fontWeight),
    "--type-label-line-height": pixels(typeScale.label.lineHeight),
    "--type-label-size": pixels(typeScale.label.fontSize),
    "--type-label-weight": String(typeScale.label.fontWeight),
    "--type-title-line-height": pixels(typeScale.title.lineHeight),
    "--type-title-size": pixels(typeScale.title.fontSize),
    "--type-title-weight": String(typeScale.title.fontWeight)
  } as const;
}

export type PublicThemeStyle = ReturnType<typeof publicThemeStyle>;
