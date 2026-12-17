export const ADMIN_COLOR_SCHEME_COOKIE_KEY = "taskedin.admin.color-scheme.v1";
export const ADMIN_COLOR_SCHEME_OPTIONS = ["light", "dark", "system"] as const;
export const ADMIN_COLOR_SCHEME_COOKIE_MAX_AGE = 31_536_000;

export type AdminColorSchemePreference = (typeof ADMIN_COLOR_SCHEME_OPTIONS)[number];
export type AdminEffectiveColorScheme = Exclude<AdminColorSchemePreference, "system">;
export type AdminThemeRevealOrigin = Readonly<{ x: number; y: number }>;

export function resolveAdminEffectiveColorScheme(
  preference: AdminColorSchemePreference,
  systemPrefersDark: boolean
): AdminEffectiveColorScheme {
  return preference === "system" ? (systemPrefersDark ? "dark" : "light") : preference;
}

export function getAdminThemeRevealOrigin(
  rect: Readonly<{ height: number; left: number; top: number; width: number }>
): AdminThemeRevealOrigin {
  return {
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2
  };
}

export function getAdminThemeRevealRadius(
  origin: AdminThemeRevealOrigin,
  viewport: Readonly<{ height: number; width: number }>
) {
  const horizontalDistance = Math.max(origin.x, viewport.width - origin.x);
  const verticalDistance = Math.max(origin.y, viewport.height - origin.y);
  return Math.hypot(horizontalDistance, verticalDistance);
}

type AdminThemeRevealRoot = {
  dataset: { adminThemeTransition?: string };
  style: {
    removeProperty(property: string): unknown;
    setProperty(property: string, value: string): unknown;
  };
};

const adminThemeRevealProperties = [
  "--admin-theme-reveal-x",
  "--admin-theme-reveal-y",
  "--admin-theme-reveal-radius"
] as const;

export function prepareAdminThemeReveal(
  root: AdminThemeRevealRoot,
  {
    id,
    origin,
    viewport
  }: Readonly<{
    id: string;
    origin: AdminThemeRevealOrigin;
    viewport: Readonly<{ height: number; width: number }>;
  }>
) {
  root.dataset.adminThemeTransition = id;
  root.style.setProperty("--admin-theme-reveal-x", `${origin.x}px`);
  root.style.setProperty("--admin-theme-reveal-y", `${origin.y}px`);
  root.style.setProperty(
    "--admin-theme-reveal-radius",
    `${getAdminThemeRevealRadius(origin, viewport)}px`
  );
}

export function clearAdminThemeReveal(root: AdminThemeRevealRoot, id: string) {
  if (root.dataset.adminThemeTransition !== id) return;
  delete root.dataset.adminThemeTransition;
  for (const property of adminThemeRevealProperties) {
    root.style.removeProperty(property);
  }
}

export function shouldAnimateAdminColorScheme({
  currentPreference,
  nextPreference,
  reducedMotion,
  supportsViewTransitions,
  systemPrefersDark
}: Readonly<{
  currentPreference: AdminColorSchemePreference;
  nextPreference: AdminColorSchemePreference;
  reducedMotion: boolean;
  supportsViewTransitions: boolean;
  systemPrefersDark: boolean;
}>) {
  return (
    !reducedMotion &&
    supportsViewTransitions &&
    resolveAdminEffectiveColorScheme(currentPreference, systemPrefersDark) !==
      resolveAdminEffectiveColorScheme(nextPreference, systemPrefersDark)
  );
}

export function parseAdminColorScheme(
  value: string | null | undefined
): AdminColorSchemePreference {
  return ADMIN_COLOR_SCHEME_OPTIONS.includes(value as AdminColorSchemePreference)
    ? (value as AdminColorSchemePreference)
    : "system";
}

export function serializeAdminColorSchemeCookie(
  preference: AdminColorSchemePreference,
  options: Readonly<{ secure: boolean }>
) {
  const secureAttribute = options.secure ? "; Secure" : "";
  return `${ADMIN_COLOR_SCHEME_COOKIE_KEY}=${preference}; Path=/; Max-Age=${ADMIN_COLOR_SCHEME_COOKIE_MAX_AGE}; SameSite=Lax${secureAttribute}`;
}

export function transitionAdminColorScheme(
  preference: AdminColorSchemePreference,
  dependencies: Readonly<{
    documentElement: { dataset: { adminColorScheme?: string } };
    secure: boolean;
    setCurrentPreference: (preference: AdminColorSchemePreference) => void;
    writeCookie: (value: string) => void;
  }>
) {
  dependencies.setCurrentPreference(preference);
  dependencies.documentElement.dataset.adminColorScheme = preference;
  dependencies.writeCookie(
    serializeAdminColorSchemeCookie(preference, { secure: dependencies.secure })
  );
}
