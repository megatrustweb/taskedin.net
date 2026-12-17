import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AdminColorSchemeProvider } from "./admin-color-scheme-provider";
import {
  AdminColorSchemeMenu,
  EN_ADMIN_COLOR_SCHEME_MESSAGES,
  nextAdminColorSchemeIndex,
  type AdminColorSchemeMenuMessages
} from "./admin-color-scheme-menu";

const arMessages: AdminColorSchemeMenuMessages = {
  menuLabel: "المظهر",
  optionLabels: {
    light: "فاتح",
    dark: "داكن",
    system: "إعداد النظام"
  },
  triggerLabel: (modeLabel) => `المظهر الحالي: ${modeLabel}. اختر وضع العرض`
};

describe("AdminColorSchemeMenu", () => {
  it("renders an accessible three-option radio menu with the current preference selected", () => {
    const markup = renderToStaticMarkup(
      <AdminColorSchemeProvider initialPreference="system">
        <AdminColorSchemeMenu messages={EN_ADMIN_COLOR_SCHEME_MESSAGES} />
      </AdminColorSchemeProvider>
    );

    expect(markup).toContain('data-admin-color-scheme-trigger=""');
    expect(markup).toContain('aria-haspopup="menu"');
    expect(markup).toContain("Current appearance: System. Choose display mode");
    expect(markup).toContain('role="menu"');
    expect(markup.match(/role="menuitemradio"/g)).toHaveLength(3);
    expect(markup).toContain('data-admin-color-scheme-option="light"');
    expect(markup).toContain('data-admin-color-scheme-option="dark"');
    expect(markup).toContain('data-admin-color-scheme-option="system"');
    expect(markup.match(/aria-checked="true"/g)).toHaveLength(1);
    expect(markup).toContain('data-admin-color-scheme-option="system" aria-checked="true"');
  });

  it("renders professional Arabic labels without directional icon transforms", () => {
    const markup = renderToStaticMarkup(
      <AdminColorSchemeProvider initialPreference="dark">
        <AdminColorSchemeMenu messages={arMessages} />
      </AdminColorSchemeProvider>
    );

    expect(markup).toContain("المظهر الحالي: داكن. اختر وضع العرض");
    expect(markup).toContain("فاتح");
    expect(markup).toContain("داكن");
    expect(markup).toContain("إعداد النظام");
    expect(markup).not.toContain("scaleX(-1)");
    expect(markup).not.toContain('transform="');
  });

  it("moves through options with wrapping arrow and boundary keys", () => {
    expect(nextAdminColorSchemeIndex(0, "ArrowDown", 3)).toBe(1);
    expect(nextAdminColorSchemeIndex(2, "ArrowDown", 3)).toBe(0);
    expect(nextAdminColorSchemeIndex(0, "ArrowUp", 3)).toBe(2);
    expect(nextAdminColorSchemeIndex(2, "ArrowUp", 3)).toBe(1);
    expect(nextAdminColorSchemeIndex(1, "Home", 3)).toBe(0);
    expect(nextAdminColorSchemeIndex(1, "End", 3)).toBe(2);
    expect(nextAdminColorSchemeIndex(1, "Tab", 3)).toBe(1);
  });
});
