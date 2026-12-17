import { describe, expect, it, vi } from "vitest";

import {
  ADMIN_COLOR_SCHEME_COOKIE_KEY,
  ADMIN_COLOR_SCHEME_OPTIONS,
  clearAdminThemeReveal,
  getAdminThemeRevealOrigin,
  getAdminThemeRevealRadius,
  parseAdminColorScheme,
  prepareAdminThemeReveal,
  resolveAdminEffectiveColorScheme,
  serializeAdminColorSchemeCookie,
  shouldAnimateAdminColorScheme,
  transitionAdminColorScheme
} from "./admin-color-scheme";

describe("Admin color-scheme preference", () => {
  it("accepts only the three supported preferences and defaults malformed values to system", () => {
    expect(parseAdminColorScheme("light")).toBe("light");
    expect(parseAdminColorScheme("dark")).toBe("dark");
    expect(parseAdminColorScheme("system")).toBe("system");
    expect(parseAdminColorScheme(undefined)).toBe("system");
    expect(parseAdminColorScheme(null)).toBe("system");
    expect(parseAdminColorScheme("sepia")).toBe("system");
    expect(parseAdminColorScheme("DARK")).toBe("system");
  });

  it("keeps the public option order stable", () => {
    expect(ADMIN_COLOR_SCHEME_OPTIONS).toEqual(["light", "dark", "system"]);
  });

  it("serializes a one-year same-site browser cookie and secures HTTPS writes", () => {
    expect(ADMIN_COLOR_SCHEME_COOKIE_KEY).toBe("taskedin.admin.color-scheme.v1");
    expect(serializeAdminColorSchemeCookie("dark", { secure: false })).toBe(
      "taskedin.admin.color-scheme.v1=dark; Path=/; Max-Age=31536000; SameSite=Lax"
    );
    expect(serializeAdminColorSchemeCookie("system", { secure: true })).toBe(
      "taskedin.admin.color-scheme.v1=system; Path=/; Max-Age=31536000; SameSite=Lax; Secure"
    );
  });

  it("updates state, the HTML preference, and persistence in one transition", () => {
    const dataset: { adminColorScheme?: string } = {};
    const setCurrentPreference = vi.fn();
    const writeCookie = vi.fn();

    transitionAdminColorScheme("dark", {
      documentElement: { dataset },
      secure: false,
      setCurrentPreference,
      writeCookie
    });

    expect(setCurrentPreference).toHaveBeenCalledOnce();
    expect(setCurrentPreference).toHaveBeenCalledWith("dark");
    expect(dataset.adminColorScheme).toBe("dark");
    expect(writeCookie).toHaveBeenCalledOnce();
    expect(writeCookie).toHaveBeenCalledWith(
      "taskedin.admin.color-scheme.v1=dark; Path=/; Max-Age=31536000; SameSite=Lax"
    );
  });

  it("resolves System without replacing the stored preference", () => {
    expect(resolveAdminEffectiveColorScheme("system", false)).toBe("light");
    expect(resolveAdminEffectiveColorScheme("system", true)).toBe("dark");
    expect(resolveAdminEffectiveColorScheme("light", true)).toBe("light");
    expect(resolveAdminEffectiveColorScheme("dark", false)).toBe("dark");
  });

  it("centers keyboard-triggered reveals on the activated option", () => {
    expect(
      getAdminThemeRevealOrigin({
        height: 40,
        left: 10,
        top: 20,
        width: 44
      })
    ).toEqual({ x: 32, y: 40 });
  });

  it("expands the reveal far enough to cover the farthest viewport corner", () => {
    expect(
      getAdminThemeRevealRadius(
        { x: 100, y: 50 },
        {
          height: 800,
          width: 1_000
        }
      )
    ).toBeCloseTo(1_171.53745, 5);
  });

  it("animates only a visible palette change with native support and full motion", () => {
    const base = {
      currentPreference: "light" as const,
      nextPreference: "dark" as const,
      reducedMotion: false,
      supportsViewTransitions: true,
      systemPrefersDark: false
    };

    expect(shouldAnimateAdminColorScheme(base)).toBe(true);
    expect(shouldAnimateAdminColorScheme({ ...base, reducedMotion: true })).toBe(false);
    expect(shouldAnimateAdminColorScheme({ ...base, supportsViewTransitions: false })).toBe(false);
    expect(
      shouldAnimateAdminColorScheme({
        ...base,
        nextPreference: "system",
        systemPrefersDark: false
      })
    ).toBe(false);
  });

  it("prepares viewport-covering reveal properties and ignores stale cleanup", () => {
    const values = new Map<string, string>();
    const root = {
      dataset: {} as { adminThemeTransition?: string },
      style: {
        removeProperty: (property: string) => values.delete(property),
        setProperty: (property: string, value: string) => values.set(property, value)
      }
    };

    prepareAdminThemeReveal(root, {
      id: "transition-2",
      origin: { x: 100, y: 50 },
      viewport: { height: 800, width: 1_000 }
    });

    expect(root.dataset.adminThemeTransition).toBe("transition-2");
    expect(values.get("--admin-theme-reveal-x")).toBe("100px");
    expect(values.get("--admin-theme-reveal-y")).toBe("50px");
    expect(Number.parseFloat(values.get("--admin-theme-reveal-radius") ?? "0")).toBeCloseTo(
      1_171.53745,
      5
    );

    clearAdminThemeReveal(root, "transition-1");
    expect(root.dataset.adminThemeTransition).toBe("transition-2");
    expect(values.size).toBe(3);

    clearAdminThemeReveal(root, "transition-2");
    expect(root.dataset.adminThemeTransition).toBeUndefined();
    expect(values.size).toBe(0);
  });
});
