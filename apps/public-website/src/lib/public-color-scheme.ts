export const PUBLIC_COLOR_SCHEME_COOKIE_KEY = "taskedin.public.color-scheme.v1";
export const PUBLIC_COLOR_SCHEME_OPTIONS = ["light", "dark", "system"] as const;
export const PUBLIC_COLOR_SCHEME_COOKIE_MAX_AGE = 31_536_000;

export type PublicColorSchemePreference = (typeof PUBLIC_COLOR_SCHEME_OPTIONS)[number];
export type PublicEffectiveColorScheme = Exclude<PublicColorSchemePreference, "system">;
export type PublicThemeRevealOrigin = Readonly<{ x: number; y: number }>;

type PublicThemeRevealRoot = {
  dataset: { publicThemeTransition?: string };
  style: {
    removeProperty(property: string): unknown;
    setProperty(property: string, value: string): unknown;
  };
};

type PublicThemeTransitionTransaction = Readonly<{
  id: string;
  skipTransition(): void;
}>;

const publicThemeRevealProperties = [
  "--public-theme-reveal-x",
  "--public-theme-reveal-y",
  "--public-theme-reveal-radius"
] as const;

export function parsePublicColorScheme(
  value: string | null | undefined
): PublicColorSchemePreference {
  return PUBLIC_COLOR_SCHEME_OPTIONS.includes(value as PublicColorSchemePreference)
    ? (value as PublicColorSchemePreference)
    : "system";
}

export function serializePublicColorSchemeCookie(
  preference: PublicColorSchemePreference,
  options: Readonly<{ secure: boolean }>
) {
  const secureAttribute = options.secure ? "; Secure" : "";
  return `${PUBLIC_COLOR_SCHEME_COOKIE_KEY}=${preference}; Path=/; Max-Age=${PUBLIC_COLOR_SCHEME_COOKIE_MAX_AGE}; SameSite=Lax${secureAttribute}`;
}

export function resolvePublicEffectiveColorScheme(
  preference: PublicColorSchemePreference,
  systemPrefersDark: boolean
): PublicEffectiveColorScheme {
  return preference === "system" ? (systemPrefersDark ? "dark" : "light") : preference;
}

export function getPublicThemeRevealOrigin(
  rect: Readonly<{ height: number; left: number; top: number; width: number }>
): PublicThemeRevealOrigin {
  return {
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2
  };
}

export function getPublicThemeRevealRadius(
  origin: PublicThemeRevealOrigin,
  viewport: Readonly<{ height: number; width: number }>
) {
  const horizontalDistance = Math.max(origin.x, viewport.width - origin.x);
  const verticalDistance = Math.max(origin.y, viewport.height - origin.y);
  return Math.hypot(horizontalDistance, verticalDistance);
}

export function shouldAnimatePublicColorScheme({
  currentPreference,
  nextPreference,
  origin,
  reducedMotion,
  supportsViewTransitions,
  systemPrefersDark
}: Readonly<{
  currentPreference: PublicColorSchemePreference;
  nextPreference: PublicColorSchemePreference;
  origin: PublicThemeRevealOrigin | null | undefined;
  reducedMotion: boolean;
  supportsViewTransitions: boolean;
  systemPrefersDark: boolean;
}>) {
  return (
    origin != null &&
    !reducedMotion &&
    supportsViewTransitions &&
    resolvePublicEffectiveColorScheme(currentPreference, systemPrefersDark) !==
      resolvePublicEffectiveColorScheme(nextPreference, systemPrefersDark)
  );
}

export function preparePublicThemeReveal(
  root: PublicThemeRevealRoot,
  {
    id,
    origin,
    viewport
  }: Readonly<{
    id: string;
    origin: PublicThemeRevealOrigin;
    viewport: Readonly<{ height: number; width: number }>;
  }>
) {
  root.dataset.publicThemeTransition = id;
  root.style.setProperty("--public-theme-reveal-x", `${origin.x}px`);
  root.style.setProperty("--public-theme-reveal-y", `${origin.y}px`);
  root.style.setProperty(
    "--public-theme-reveal-radius",
    `${getPublicThemeRevealRadius(origin, viewport)}px`
  );
}

export function clearPublicThemeReveal(root: PublicThemeRevealRoot, id: string) {
  if (root.dataset.publicThemeTransition !== id) return;
  delete root.dataset.publicThemeTransition;
  for (const property of publicThemeRevealProperties) {
    root.style.removeProperty(property);
  }
}

export function cancelPublicThemeTransition(
  transaction: PublicThemeTransitionTransaction | null,
  clear: (id: string) => void
) {
  if (!transaction) return false;
  try {
    transaction.skipTransition();
  } catch {
    // Native cancellation is best-effort; local reveal state must still be released.
  } finally {
    clear(transaction.id);
  }
  return true;
}
