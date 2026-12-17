import { expect } from "@playwright/test";
import { test } from "./helpers/admin-test";

import { createAdminTranslator } from "../../apps/admin-dashboard/src/i18n/translator";
import { adminBaseUrl } from "./helpers/admin-auth";
import { setAdminLocale } from "./helpers/admin-localization";

for (const locale of ["en", "ar"] as const) {
  test(`login feedback reports remaining attempts and recovers after cooldown in ${locale}`, async ({
    page
  }) => {
    const translator = createAdminTranslator(locale);
    let loginRequests = 0;

    await setAdminLocale(page, locale);
    await page.route("**/api/v1/auth/session", async (route) => {
      await route.fulfill({
        body: JSON.stringify({ message: "Authentication required." }),
        contentType: "application/json",
        status: 401
      });
    });
    await page.route("**/api/v1/auth/login", async (route) => {
      loginRequests += 1;
      if (loginRequests === 1) {
        await route.fulfill({
          body: JSON.stringify({
            attemptsRemaining: 3,
            code: "AUTH_INVALID_CREDENTIALS",
            message: "Invalid credentials."
          }),
          contentType: "application/json",
          status: 401
        });
        return;
      }
      await route.fulfill({
        body: JSON.stringify({
          code: "AUTH_LOGIN_RATE_LIMITED",
          message: "Too many sign-in attempts.",
          retryAfterSeconds: 2
        }),
        contentType: "application/json",
        headers: { "Retry-After": "2" },
        status: 429
      });
    });

    await page.goto(`${adminBaseUrl()}/login`);
    const email = page.locator("#login-email");
    const password = page.locator("#login-password");
    const submit = page.getByRole("button", {
      exact: true,
      name: translator.t("auth.login.signIn")
    });

    await email.fill("unknown@example.test");
    await password.fill("wrong-password");
    await submit.click();

    const feedback = page.locator("#login-error");
    await expect(feedback).toHaveText(
      `${translator.t("auth.login.errors.invalidCredentials")} ${translator.plural(
        "auth.login.errors.attemptsRemaining",
        3
      )}`
    );

    await email.fill("another@example.test");
    await expect(feedback).toHaveCount(0);
    await submit.click();

    await expect(page.getByRole("timer")).toHaveText(
      translator.plural("auth.login.errors.retryCountdown", 2)
    );
    await expect(submit).toBeDisabled();
    await expect(
      page.getByRole("link", { exact: true, name: translator.t("auth.login.forgotPassword") })
    ).toBeVisible();
    await expect(submit).toBeEnabled({ timeout: 4_000 });
    await expect(page.getByRole("timer")).toHaveCount(0);
    expect(loginRequests).toBe(2);
  });
}
