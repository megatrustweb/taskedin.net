import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { normalizeDigits, VerificationCode } from "./verification-code";
import { PasswordInput } from "./password-input";
import { AdminI18nTestProvider } from "../../i18n/test-utils";

describe("credential controls", () => {
  it("accepts Arabic, Persian and Western code digits", () => {
    expect(normalizeDigits("٣٤۵ 12-0")).toBe("345120");
  });
  it.each(["ar", "en"] as const)(
    "has six slots, one autofill input and a password toggle in %s",
    (locale) => {
      const html = renderToStaticMarkup(
        <AdminI18nTestProvider locale={locale}>
          <VerificationCode recovery />
          <PasswordInput name="password" />
        </AdminI18nTestProvider>
      );
      expect(html.match(/data-current/g)).toHaveLength(6);
      expect(html.match(/one-time-code/g)).toHaveLength(1);
      expect(html).toContain('name="code"');
      expect(html).toContain('type="password"');
      expect(html).toContain('aria-pressed="false"');
    }
  );
});
