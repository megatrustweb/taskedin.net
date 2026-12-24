import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AdminI18nContext } from "../../../i18n/admin-i18n-provider";
import { createAdminTranslator } from "../../../i18n/translator";
import { ServerProtection, type ProtectionStatus } from "./server-protection";

vi.mock("../../../lib/auth-context", () => ({ useAuth: () => ({}) }));

const status: ProtectionStatus = {
  policy: { accountAttempts: 4, sourceAttempts: null },
  accountAttempts: 5,
  sourceAttempts: 18,
  accountWindow: 900,
  sourceWindow: 35,
  captcha: false,
  captchaMandated: false,
  captchaConfigured: true,
  secureCookies: true,
  protectedStaff: 2,
  staff: 3
};

describe.each(["en", "ar"] as const)("Server protection in %s", (locale) => {
  const i18n = createAdminTranslator(locale);
  const render = (values: Partial<ProtectionStatus> = {}) =>
    renderToStaticMarkup(
      <AdminI18nContext.Provider value={{ ...i18n, setLocale: vi.fn() }}>
        <ServerProtection status={{ ...status, ...values }} />
      </AdminI18nContext.Provider>
    );

  it("labels effective account and source limits, windows and active staff counts separately", () => {
    const markup = render();
    const { t, number } = i18n;
    expect(markup).toContain(
      t("system.access.roleCount", { enrolled: number(2), total: number(3) })
    );
    expect(markup).toContain(t("system.access.accountAttempts") + "</dt><dd>" + number(4));
    expect(markup).toContain(t("system.access.sourceAttempts") + "</dt><dd>" + number(18));
    expect(markup).toContain(
      t("system.access.accountReset", {
        duration: number(15, { style: "unit", unit: "minute", unitDisplay: "long" })
      })
    );
    expect(markup).toContain(
      t("system.access.sourceWindow", {
        duration: number(35, { style: "unit", unit: "second", unitDisplay: "long" })
      })
    );
    expect(markup).toContain(t("system.access.cookieHint"));
  });
  it("distinguishes disabled, absent, required and unavailable CAPTCHA", () => {
    const { t } = i18n;
    expect(render()).toContain(t("system.access.no"));
    expect(render({ captchaConfigured: false })).toContain(t("system.access.disabled"));
    expect(render({ captchaMandated: true })).toContain(t("system.access.captchaMandated"));
    expect(render({ captcha: true })).toContain(t("system.access.captchaActive"));
    const lost = render({ captcha: true, captchaConfigured: false });
    expect(lost).toContain(t("system.access.captchaLost"));
    expect(lost).toContain(t("system.access.captchaUnavailable"));
    expect(lost).not.toContain(t("system.access.captchaActive"));
  });
});
