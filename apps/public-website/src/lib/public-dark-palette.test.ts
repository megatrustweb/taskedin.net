import { defaultPublicTheme, type PublicThemeConfig } from "@taskedin/shared-types-validation";
import { describe, expect, it } from "vitest";

import {
  contrastRatio,
  derivePublicDarkAccent,
  derivePublicDarkPalette,
  normalizePublicHexColor
} from "./public-dark-palette";

const requiredDarkBackgrounds = ["#0e0c12", "#2a2432", "#17121c"] as const;
const sampleColors = ["#000000", "#ffffff", "#71509c", "#6ebbb9", "#ff0000"];

describe("public dark palette", () => {
  it("uses the approved fixed neutral and status roles", () => {
    expect(derivePublicDarkPalette(defaultPublicTheme)).toMatchObject({
      canvas: "#121017",
      danger: "#ff8d9b",
      info: "#8ebbf5",
      line: "rgb(255 255 255 / 14%)",
      lineStrong: "rgb(255 255 255 / 24%)",
      onBrand: "#17121c",
      overlay: "rgb(6 4 9 / 72%)",
      section: "#16131b",
      success: "#79d49b",
      surface: "#1b1721",
      surfaceElevated: "#2a2432",
      surfaceInset: "#0e0c12",
      surfaceSoft: "#211c28",
      textMuted: "#c6bdcc",
      textPrimary: "#f7f3fa",
      textSubtle: "#958b9e",
      warning: "#f3c56b"
    });
  });

  it("derives stable default-brand accents from the approved starting mixes", () => {
    const first = derivePublicDarkPalette(defaultPublicTheme);
    const second = derivePublicDarkPalette(defaultPublicTheme);

    expect(first).toEqual(second);
    expect(first.primary).toBe("#9c85ba");
    expect(first.secondary).toBe("#82c5c3");
    expect(first.gradientBrand).toBe("linear-gradient(135deg, #9c85ba 0%, #82c5c3 100%)");
  });

  it("normalizes valid lower- and upper-case six-digit colors", () => {
    expect(normalizePublicHexColor("#A1B2C3")).toBe("#a1b2c3");
    expect(normalizePublicHexColor("#a1b2c3")).toBe("#a1b2c3");
    expect(() => normalizePublicHexColor("#abc")).toThrow(/six-digit/i);
  });

  it.each(sampleColors)("keeps derived accents from %s at WCAG AA contrast", (color) => {
    for (const initialWhiteMix of [14, 28]) {
      const accent = derivePublicDarkAccent(color, initialWhiteMix);
      expect(accent).toMatch(/^#[0-9a-f]{6}$/);
      for (const background of requiredDarkBackgrounds) {
        expect(contrastRatio(accent, background)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("returns only the fixed palette keys for hostile persisted objects", () => {
    const hostileTheme = {
      ...defaultPublicTheme,
      "--attacker-property": "url(https://attacker.invalid/pixel)",
      backgroundImage: "url(https://attacker.invalid/pixel)"
    } as PublicThemeConfig;

    const palette = derivePublicDarkPalette(hostileTheme) as Record<string, string>;
    expect(palette["--attacker-property"]).toBeUndefined();
    expect(palette.backgroundImage).toBeUndefined();
  });
});
