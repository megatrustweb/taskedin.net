import { resolvePublicTheme, type PublicThemeConfig } from "@taskedin/shared-types-validation";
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
  if (language === "ar") return "var(--font-arabic)";
  return role === "inter" ? "var(--font-inter)" : "var(--font-display)";
}

/**
 * Converts a validated CMS theme into the public site's fixed CSS-variable
 * contract. Every output property is declared here so persisted object keys can
 * never become style property names.
 */
export function publicThemeStyle(theme: PublicThemeConfig, language: SupportedLanguage) {
  const safeTheme = resolvePublicTheme(theme).data;
  const darkPalette = derivePublicDarkPalette(safeTheme);
  const { breakpoints } = safeTheme.responsiveProfile;

  return {
    "--background-page-preset": safeTheme.backgroundPresets.page,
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
    "--type-body-line-height": pixels(safeTheme.typeScale.body.lineHeight),
    "--type-body-size": pixels(safeTheme.typeScale.body.fontSize),
    "--type-body-weight": String(safeTheme.typeScale.body.fontWeight),
    "--type-display-line-height": pixels(safeTheme.typeScale.display.lineHeight),
    "--type-display-size": pixels(safeTheme.typeScale.display.fontSize),
    "--type-display-weight": String(safeTheme.typeScale.display.fontWeight),
    "--type-headline-line-height": pixels(safeTheme.typeScale.headline.lineHeight),
    "--type-headline-size": pixels(safeTheme.typeScale.headline.fontSize),
    "--type-headline-weight": String(safeTheme.typeScale.headline.fontWeight),
    "--type-label-line-height": pixels(safeTheme.typeScale.label.lineHeight),
    "--type-label-size": pixels(safeTheme.typeScale.label.fontSize),
    "--type-label-weight": String(safeTheme.typeScale.label.fontWeight),
    "--type-title-line-height": pixels(safeTheme.typeScale.title.lineHeight),
    "--type-title-size": pixels(safeTheme.typeScale.title.fontSize),
    "--type-title-weight": String(safeTheme.typeScale.title.fontWeight)
  } as const;
}

export type PublicThemeStyle = ReturnType<typeof publicThemeStyle>;
