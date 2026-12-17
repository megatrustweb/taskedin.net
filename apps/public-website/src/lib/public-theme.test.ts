import { defaultPublicTheme, type PublicThemeConfig } from "@taskedin/shared-types-validation";
import { describe, expect, it } from "vitest";
import { publicThemeStyle } from "./public-theme";

describe("publicThemeStyle", () => {
  it("maps the complete validated theme to a fixed semantic CSS variable contract", () => {
    expect(publicThemeStyle(defaultPublicTheme, "en")).toEqual({
      "--background-page-preset": "none",
      "--background-section-preset": "soft",
      "--breakpoint-expanded": "840px",
      "--breakpoint-extra-large": "1600px",
      "--breakpoint-large": "1200px",
      "--breakpoint-medium": "600px",
      "--content-max-width": "1440px",
      "--font-body": "var(--font-inter)",
      "--font-heading": "var(--font-display)",
      "--gutter-compact": "16px",
      "--gutter-expanded": "32px",
      "--gutter-extra-large": "48px",
      "--gutter-large": "40px",
      "--gutter-medium": "24px",
      "--motion-amplitude": "12px",
      "--motion-duration": "400ms",
      "--motion-opacity": "1",
      "--motion-profile": "standard",
      "--public-theme-dark-canvas": "#121017",
      "--public-theme-dark-danger": "#ff8d9b",
      "--public-theme-dark-danger-border": "rgb(255 141 155 / 38%)",
      "--public-theme-dark-danger-surface": "rgb(255 141 155 / 14%)",
      "--public-theme-dark-gradient-brand": "linear-gradient(135deg, #9c85ba 0%, #82c5c3 100%)",
      "--public-theme-dark-gradient-surface": "linear-gradient(180deg, #1b1721 0%, #211c28 100%)",
      "--public-theme-dark-info": "#8ebbf5",
      "--public-theme-dark-info-border": "rgb(142 187 245 / 38%)",
      "--public-theme-dark-info-surface": "rgb(142 187 245 / 14%)",
      "--public-theme-dark-line": "rgb(255 255 255 / 14%)",
      "--public-theme-dark-line-strong": "rgb(255 255 255 / 24%)",
      "--public-theme-dark-on-brand": "#17121c",
      "--public-theme-dark-overlay": "rgb(6 4 9 / 72%)",
      "--public-theme-dark-primary": "#9c85ba",
      "--public-theme-dark-primary-strong": "#9c85ba",
      "--public-theme-dark-scrim": "rgb(6 4 9 / 58%)",
      "--public-theme-dark-secondary": "#82c5c3",
      "--public-theme-dark-section": "#16131b",
      "--public-theme-dark-shadow-card": "0px 8px 32px 0px rgb(0 0 0 / 0.38)",
      "--public-theme-dark-shadow-floating": "0px 16px 48px 0px rgb(0 0 0 / 0.52)",
      "--public-theme-dark-success": "#79d49b",
      "--public-theme-dark-success-border": "rgb(121 212 155 / 38%)",
      "--public-theme-dark-success-surface": "rgb(121 212 155 / 14%)",
      "--public-theme-dark-surface": "#1b1721",
      "--public-theme-dark-surface-elevated": "#2a2432",
      "--public-theme-dark-surface-inset": "#0e0c12",
      "--public-theme-dark-surface-soft": "#211c28",
      "--public-theme-dark-text-disabled": "#958b9e",
      "--public-theme-dark-text-muted": "#c6bdcc",
      "--public-theme-dark-text-primary": "#f7f3fa",
      "--public-theme-dark-text-subtle": "#958b9e",
      "--public-theme-dark-warning": "#f3c56b",
      "--public-theme-dark-warning-border": "rgb(243 197 107 / 38%)",
      "--public-theme-dark-warning-surface": "rgb(243 197 107 / 14%)",
      "--public-theme-light-gradient-brand": "linear-gradient(135deg, #71509c 0%, #6ebbb9 100%)",
      "--public-theme-light-gradient-surface": "linear-gradient(180deg, #ffffff 0%, #f7f5fa 100%)",
      "--public-theme-light-primary": "#71509c",
      "--public-theme-light-secondary": "#6ebbb9",
      "--public-theme-light-shadow-card": "0px 8px 32px 0px rgb(37 33 42 / 0.1)",
      "--public-theme-light-shadow-floating": "0px 16px 48px 0px rgb(37 33 42 / 0.16)",
      "--public-theme-light-surface": "#ffffff",
      "--public-theme-light-surface-default": "#f8fafc",
      "--public-theme-light-surface-soft": "#f7f5fa",
      "--public-theme-light-text-muted": "#6f6878",
      "--public-theme-light-text-primary": "#25212a",
      "--radius-card": "24px",
      "--radius-control": "12px",
      "--radius-pill": "32px",
      "--radius-small": "8px",
      "--section-padding-compact": "48px",
      "--section-padding-expanded": "80px",
      "--section-padding-extra-large": "112px",
      "--section-padding-large": "96px",
      "--section-padding-medium": "64px",
      "--space-lg": "24px",
      "--space-md": "16px",
      "--space-section": "80px",
      "--space-sm": "8px",
      "--space-xl": "40px",
      "--space-xs": "4px",
      "--type-body-line-height": "26px",
      "--type-body-size": "16px",
      "--type-body-weight": "400",
      "--type-display-line-height": "72px",
      "--type-display-size": "64px",
      "--type-display-weight": "700",
      "--type-headline-line-height": "48px",
      "--type-headline-size": "40px",
      "--type-headline-weight": "700",
      "--type-label-line-height": "20px",
      "--type-label-size": "14px",
      "--type-label-weight": "500",
      "--type-title-line-height": "32px",
      "--type-title-size": "24px",
      "--type-title-weight": "600"
    });
  });

  it("selects the approved English and Arabic font roles without changing the property map", () => {
    const english = publicThemeStyle(defaultPublicTheme, "en");
    const arabic = publicThemeStyle(defaultPublicTheme, "ar");

    expect(english["--font-body"]).toBe("var(--font-inter)");
    expect(english["--font-heading"]).toBe("var(--font-display)");
    expect(arabic["--font-body"]).toBe("var(--font-arabic)");
    expect(arabic["--font-heading"]).toBe("var(--font-arabic)");
    expect(Object.keys(arabic)).toEqual(Object.keys(english));
  });

  it("emits custom validated numeric values with their fixed units", () => {
    const theme: PublicThemeConfig = {
      ...defaultPublicTheme,
      gradients: {
        ...defaultPublicTheme.gradients,
        brand: { angleDegrees: 42, from: "#112233", to: "#445566" }
      },
      motion: {
        ...defaultPublicTheme.motion,
        amplitude: 7.5,
        durationMs: 825,
        opacity: 0.75
      },
      shadows: {
        ...defaultPublicTheme.shadows,
        card: {
          blur: 12,
          color: "#010203",
          opacity: 0.25,
          spread: -2,
          x: -1,
          y: 4
        }
      }
    };

    expect(publicThemeStyle(theme, "en")).toMatchObject({
      "--motion-amplitude": "7.5px",
      "--motion-duration": "825ms",
      "--motion-opacity": "0.75",
      "--public-theme-light-gradient-brand": "linear-gradient(42deg, #112233 0%, #445566 100%)",
      "--public-theme-light-shadow-card": "-1px 4px 12px -2px rgb(1 2 3 / 0.25)"
    });
  });

  it("falls back from an out-of-range persisted numeric value", () => {
    const invalidTheme = {
      ...defaultPublicTheme,
      motion: { ...defaultPublicTheme.motion, durationMs: 100_000 }
    } as PublicThemeConfig;

    expect(publicThemeStyle(invalidTheme, "en")["--motion-duration"]).toBe("400ms");
  });

  it("never turns caller-supplied object keys into CSS properties", () => {
    const hostileTheme = {
      ...defaultPublicTheme,
      "--attacker-property": "url(https://attacker.invalid/pixel)",
      backgroundImage: "url(https://attacker.invalid/pixel)"
    } as PublicThemeConfig;

    const style = publicThemeStyle(hostileTheme, "en") as Record<string, string>;

    expect(style["--attacker-property"]).toBeUndefined();
    expect(style.backgroundImage).toBeUndefined();
  });
});
