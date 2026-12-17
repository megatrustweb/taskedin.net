import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AdminI18nTestProvider } from "../../i18n/test-utils";
import { AdminLanguageSwitch } from "./admin-language-switch";

describe("AdminLanguageSwitch", () => {
  it("offers Arabic from the English interface without relying on the icon", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <AdminLanguageSwitch />
      </AdminI18nTestProvider>
    );

    expect(markup).toContain('aria-label="Switch Admin language to Arabic"');
    expect(markup).toContain('class="admin-language-switch"');
    expect(markup).toContain("admin-global-tooltip-trigger");
    expect(markup).toContain(">AR<");
  });

  it("offers English with a professional Arabic accessible name", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <AdminLanguageSwitch />
      </AdminI18nTestProvider>
    );

    expect(markup).toContain('aria-label="تغيير لغة لوحة التحكم إلى الإنجليزية"');
    expect(markup).toContain(">EN<");
  });
});
