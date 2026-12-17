import type { CustomCodeThemeTokens } from "@taskedin/cms-page-builder-engine";
import {
  publicFontRoleFamilies,
  resolvePublicTheme,
  type SupportedLanguage
} from "@taskedin/shared-types-validation";

function pixels(value: number): string {
  return `${value}px`;
}

function fontFamily(role: keyof typeof publicFontRoleFamilies): string {
  const font = publicFontRoleFamilies[role];
  return [font.family, ...font.fallback].join(", ");
}

/**
 * Projects the validated public theme into the custom document's fixed token
 * contract. Persisted keys can never become CSS property names or values.
 */
export function projectCustomCodeTheme(
  theme: unknown,
  language: SupportedLanguage = "en"
): CustomCodeThemeTokens {
  const safeTheme = resolvePublicTheme(theme).data;
  const { semanticColors, spacing } = safeTheme;

  return {
    colorPrimary: semanticColors.primary,
    colorSecondary: semanticColors.secondary,
    colorSurface: semanticColors.surface,
    colorSurfaceDefault: semanticColors.surfaceDefault,
    colorSurfaceSoft: semanticColors.surfaceSoft,
    colorTextPrimary: semanticColors.textPrimary,
    colorTextMuted: semanticColors.textMuted,
    fontBody: fontFamily(safeTheme.fontRoles[language].body),
    fontHeading: fontFamily(safeTheme.fontRoles[language].display),
    spaceXs: pixels(spacing.xs),
    spaceSm: pixels(spacing.sm),
    spaceMd: pixels(spacing.md),
    spaceLg: pixels(spacing.lg),
    spaceXl: pixels(spacing.xl),
    contentMaxWidth: pixels(safeTheme.containers.contentMaxWidth)
  };
}
