import { describe, expect, it } from "vitest";

import {
  PUBLIC_COLOR_SCHEME_COOKIE_KEY,
  PUBLIC_COLOR_SCHEME_OPTIONS,
  cancelPublicThemeTransition,
  clearPublicThemeReveal,
  getPublicThemeRevealOrigin,
  getPublicThemeRevealRadius,
  parsePublicColorScheme,
  preparePublicThemeReveal,
  resolvePublicEffectiveColorScheme,
  serializePublicColorSchemeCookie,
  shouldAnimatePublicColorScheme
} from "./public-color-scheme";

describe("public color-scheme preference", () => {
  it("accepts only the supported options and defaults malformed values to system", () => {
    expect(PUBLIC_COLOR_SCHEME_OPTIONS).toEqual(["light", "dark", "system"]);
    expect(parsePublicColorScheme("light")).toBe("light");
    expect(parsePublicColorScheme("dark")).toBe("dark");
    expect(parsePublicColorScheme("system")).toBe("system");
    expect(parsePublicColorScheme(undefined)).toBe("system");
    expect(parsePublicColorScheme(null)).toBe("system");
    expect(parsePublicColorScheme("sepia")).toBe("system");
    expect(parsePublicColorScheme("DARK")).toBe("system");
  });

  it("serializes the independent one-year cookie and secures HTTPS writes", () => {
    expect(PUBLIC_COLOR_SCHEME_COOKIE_KEY).toBe("taskedin.public.color-scheme.v1");
    expect(serializePublicColorSchemeCookie("dark", { secure: false })).toBe(
      "taskedin.public.color-scheme.v1=dark; Path=/; Max-Age=31536000; SameSite=Lax"
    );
    expect(serializePublicColorSchemeCookie("system", { secure: true })).toBe(
      "taskedin.public.color-scheme.v1=system; Path=/; Max-Age=31536000; SameSite=Lax; Secure"
    );
  });

  it("resolves every stored preference without replacing system", () => {
    expect(resolvePublicEffectiveColorScheme("system", false)).toBe("light");
    expect(resolvePublicEffectiveColorScheme("system", true)).toBe("dark");
    expect(resolvePublicEffectiveColorScheme("light", false)).toBe("light");
    expect(resolvePublicEffectiveColorScheme("light", true)).toBe("light");
    expect(resolvePublicEffectiveColorScheme("dark", false)).toBe("dark");
    expect(resolvePublicEffectiveColorScheme("dark", true)).toBe("dark");
  });

  it("uses the selected option center for non-pointer reveal origins", () => {
    expect(getPublicThemeRevealOrigin({ height: 40, left: 10, top: 20, width: 44 })).toEqual({
      x: 32,
      y: 40
    });
  });

  it("covers the farthest viewport corner", () => {
    expect(
      getPublicThemeRevealRadius({ x: 100, y: 50 }, { height: 800, width: 1_000 })
    ).toBeCloseTo(1_171.53745, 5);
  });

  it("animates only visible, origin-backed changes with native support and full motion", () => {
    const base = {
      currentPreference: "light" as const,
      nextPreference: "dark" as const,
      origin: { x: 24, y: 30 },
      reducedMotion: false,
      supportsViewTransitions: true,
      systemPrefersDark: false
    };

    expect(shouldAnimatePublicColorScheme(base)).toBe(true);
    expect(shouldAnimatePublicColorScheme({ ...base, origin: null })).toBe(false);
    expect(shouldAnimatePublicColorScheme({ ...base, reducedMotion: true })).toBe(false);
    expect(shouldAnimatePublicColorScheme({ ...base, supportsViewTransitions: false })).toBe(false);
    expect(
      shouldAnimatePublicColorScheme({
        ...base,
        nextPreference: "system",
        systemPrefersDark: false
      })
    ).toBe(false);
  });

  it("prepares reveal properties and protects a newer transition from stale cleanup", () => {
    const values = new Map<string, string>();
    const root = {
      dataset: {} as { publicThemeTransition?: string },
      style: {
        removeProperty: (property: string) => values.delete(property),
        setProperty: (property: string, value: string) => values.set(property, value)
      }
    };

    preparePublicThemeReveal(root, {
      id: "transition-2",
      origin: { x: 100, y: 50 },
      viewport: { height: 800, width: 1_000 }
    });

    expect(root.dataset.publicThemeTransition).toBe("transition-2");
    expect(values.get("--public-theme-reveal-x")).toBe("100px");
    expect(values.get("--public-theme-reveal-y")).toBe("50px");
    expect(Number.parseFloat(values.get("--public-theme-reveal-radius") ?? "0")).toBeCloseTo(
      1_171.53745,
      5
    );

    clearPublicThemeReveal(root, "transition-1");
    expect(root.dataset.publicThemeTransition).toBe("transition-2");
    expect(values.size).toBe(3);

    clearPublicThemeReveal(root, "transition-2");
    expect(root.dataset.publicThemeTransition).toBeUndefined();
    expect(values.size).toBe(0);
  });

  it("cleans an active reveal even when native transition cancellation throws", () => {
    const cleared: string[] = [];

    expect(() =>
      cancelPublicThemeTransition(
        {
          id: "transition-3",
          skipTransition() {
            throw new Error("synthetic cancellation failure");
          }
        },
        (id) => cleared.push(id)
      )
    ).not.toThrow();
    expect(cleared).toEqual(["transition-3"]);
  });
});
