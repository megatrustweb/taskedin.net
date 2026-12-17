import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { PublicColorSchemeProvider } from "./public-color-scheme-provider.client";
import {
  AR_PUBLIC_COLOR_SCHEME_MESSAGES,
  EN_PUBLIC_COLOR_SCHEME_MESSAGES,
  PublicColorSchemeMenu,
  nextPublicColorSchemeIndex
} from "./public-color-scheme-menu.client";

describe("PublicColorSchemeMenu", () => {
  it("renders an English three-option radio menu with System selected", () => {
    const markup = renderToStaticMarkup(
      <PublicColorSchemeProvider initialPreference="system">
        <PublicColorSchemeMenu language="en" />
      </PublicColorSchemeProvider>
    );

    expect(EN_PUBLIC_COLOR_SCHEME_MESSAGES.optionLabels).toEqual({
      light: "Light",
      dark: "Dark",
      system: "System"
    });
    expect(markup).toContain('data-public-color-scheme-trigger=""');
    expect(markup).toContain('aria-haspopup="menu"');
    expect(markup).toContain("Current appearance: System. Choose display mode");
    expect(markup).toContain('role="menu"');
    expect(markup.match(/role="menuitemradio"/g)).toHaveLength(3);
    expect(markup).toContain('data-public-color-scheme-option="light"');
    expect(markup).toContain('data-public-color-scheme-option="dark"');
    expect(markup).toContain('data-public-color-scheme-option="system"');
    expect(markup.match(/aria-checked="true"/g)).toHaveLength(1);
    expect(markup).toContain('data-public-color-scheme-option="system" aria-checked="true"');
    expect(markup).toContain("lucide-sun");
    expect(markup).toContain("lucide-moon");
    expect(markup).toContain("lucide-monitor");
  });

  it("renders approved Arabic labels without mirroring appearance icons", () => {
    const markup = renderToStaticMarkup(
      <PublicColorSchemeProvider initialPreference="dark">
        <PublicColorSchemeMenu language="ar" />
      </PublicColorSchemeProvider>
    );

    expect(AR_PUBLIC_COLOR_SCHEME_MESSAGES.optionLabels).toEqual({
      light: "فاتح",
      dark: "داكن",
      system: "النظام"
    });
    expect(markup).toContain("المظهر الحالي: داكن. اختر وضع العرض");
    expect(markup).toContain("فاتح");
    expect(markup).toContain("داكن");
    expect(markup).toContain("النظام");
    expect(markup).not.toContain("scaleX(-1)");
    expect(markup).not.toContain('transform="');
  });

  it("wraps arrow navigation and honors Home and End", () => {
    expect(nextPublicColorSchemeIndex(0, "ArrowDown", 3)).toBe(1);
    expect(nextPublicColorSchemeIndex(2, "ArrowDown", 3)).toBe(0);
    expect(nextPublicColorSchemeIndex(0, "ArrowUp", 3)).toBe(2);
    expect(nextPublicColorSchemeIndex(2, "ArrowUp", 3)).toBe(1);
    expect(nextPublicColorSchemeIndex(1, "Home", 3)).toBe(0);
    expect(nextPublicColorSchemeIndex(1, "End", 3)).toBe(2);
    expect(nextPublicColorSchemeIndex(1, "Tab", 3)).toBe(1);
  });
});
