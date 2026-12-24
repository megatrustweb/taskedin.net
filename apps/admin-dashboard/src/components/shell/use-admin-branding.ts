import { useLayoutEffect } from "react";
import {
  defaultPublicTheme,
  derivePublicDarkPalette,
  publicThemeConfigSchema
} from "@taskedin/shared-types-validation";
import type { BrandingSettings } from "../../lib/types";
import { buildAdminThemeStyle, resolveAdminTheme } from "./admin-theme";

/** Use the dashboard's original neutral palette until a corresponding public role is edited. */
export function adminDocumentColors(branding: BrandingSettings) {
  const colors = buildAdminThemeStyle(resolveAdminTheme(branding));
  const parsed = publicThemeConfigSchema.safeParse(branding.themeConfig);
  if (!parsed.success) return colors;
  const theme = parsed.data;
  const light = theme.semanticColors;
  const defaults = defaultPublicTheme.semanticColors;
  const dark = derivePublicDarkPalette(theme);
  const overrides = theme.darkColors;
  const set = (role: string, color?: string) => {
    if (color) colors[role] = color;
  };

  if (light.primary !== defaults.primary) {
    set(
      "--admin-light-primary-strong",
      "color-mix(in srgb, var(--admin-brand-primary) 82%, var(--admin-brand-text-light))"
    );
    set("--admin-light-chart-series-1", light.primary);
    set("--admin-dark-primary-strong", dark.primary);
    set("--admin-dark-chart-series-1", dark.primary);
  }
  if (light.secondary !== defaults.secondary) {
    set("--admin-light-chart-series-2", light.secondary);
    set("--admin-dark-chart-series-2", dark.secondary);
  }
  if (light.surfaceDefault !== defaults.surfaceDefault)
    set("--admin-light-canvas", light.surfaceDefault);
  set("--admin-light-surface", light.surface);
  set("--admin-light-raised", light.surface);
  set("--admin-light-soft", light.surfaceSoft);
  set("--admin-light-muted", light.textMuted);
  set("--admin-light-subtle", theme.lightEffects?.textSubtle);
  set("--admin-light-on-primary", theme.lightEffects?.onBrand);
  set("--admin-dark-primary-strong", overrides?.primary);
  set("--admin-dark-chart-series-1", overrides?.primary);
  set("--admin-dark-chart-series-2", overrides?.secondary);
  set("--admin-brand-secondary-dark", overrides?.secondary);
  set("--admin-brand-fill-dark", overrides?.primary);
  set("--admin-dark-text", overrides?.textPrimary);
  set("--admin-dark-muted", overrides?.textMuted);
  set("--admin-dark-subtle", overrides?.textSubtle);
  set(
    "--admin-dark-on-primary",
    overrides?.onBrand ?? (overrides?.primary ? dark.onBrand : undefined)
  );
  set("--admin-dark-surface", overrides?.surface);
  set("--admin-dark-raised", overrides?.surfaceElevated);
  set("--admin-dark-canvas", overrides?.canvas);
  set("--admin-dark-soft", overrides?.surfaceSoft);
  return colors;
}

// Publish at the same scope where the semantic aliases are defined. This also
// covers selects, dialogs and tooltips rendered through a portal outside the shell.
export function useAdminBranding(branding: BrandingSettings | null) {
  useLayoutEffect(() => {
    if (!branding) return;
    const root = document.documentElement.style;
    const previous = Object.entries(adminDocumentColors(branding)).map(([name, value]) => {
      const original = root.getPropertyValue(name);
      root.setProperty(name, value);
      return { name, original, value };
    });
    return () => {
      for (const { name, original, value } of previous) {
        if (root.getPropertyValue(name) === value) root.setProperty(name, original);
      }
    };
  }, [branding]);
}
