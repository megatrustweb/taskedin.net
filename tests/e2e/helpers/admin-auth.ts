import { expect, type Page } from "@playwright/test";

export function adminBaseUrl(): string {
  const port = Number(process.env.PLAYWRIGHT_ADMIN_PORT ?? 3101);
  return `http://localhost:${port}`;
}

export async function loginAsSeededAdmin(page: Page): Promise<void> {
  await usePlaywrightPublicSite(page);
  const sessionCheck = page.waitForResponse((response) => {
    return (
      response.request().method() === "GET" &&
      new URL(response.url()).pathname === "/api/v1/auth/session"
    );
  });
  await page.goto(`${adminBaseUrl()}/login`);
  await sessionCheck;
  await submitSeededAdminLogin(page);
  await page.waitForURL(/\/dashboard(?:\?.*)?$/);
}

export async function usePlaywrightPublicSite(page: Page): Promise<void> {
  const publicPort = Number(process.env.PLAYWRIGHT_PUBLIC_PORT ?? 3100);
  await page.route("**/api/v1/settings/site", async (route) => {
    if (route.request().method() !== "GET") {
      await route.continue();
      return;
    }
    const response = await route.fetch({ maxRetries: 2 });
    if (!response.ok()) {
      await route.fulfill({ response });
      return;
    }
    const settings = (await response.json()) as Record<string, unknown>;
    await route.fulfill({
      response,
      json: { ...settings, siteUrl: `http://localhost:${publicPort}` }
    });
  });
}

export async function submitSeededAdminLogin(page: Page): Promise<void> {
  const pauseMs = Number(process.env.PLAYWRIGHT_ADMIN_LOGIN_PAUSE_MS ?? 0);
  if (!Number.isInteger(pauseMs) || pauseMs < 0 || pauseMs > 10000)
    throw new Error("Invalid Admin workflow login pause");
  const email = process.env.SEED_SUPER_ADMIN_EMAIL;
  const password = process.env.SEED_SUPER_ADMIN_PASSWORD;
  if (!email || !password) {
    throw new Error(
      "Admin E2E requires SEED_SUPER_ADMIN_EMAIL and SEED_SUPER_ADMIN_PASSWORD for the local seeded Super Admin."
    );
  }

  const emailInput = page.locator("#login-email");
  const passwordInput = page.locator("#login-password");
  await expect(async () => {
    await emailInput.fill(email);
    await passwordInput.fill(password);
    await expect(emailInput).toHaveValue(email, { timeout: 500 });
    await expect(passwordInput).toHaveValue(password, { timeout: 500 });
  }).toPass({ intervals: [100, 250, 500], timeout: 10_000 });
  if (pauseMs > 0) await page.waitForTimeout(pauseMs);
  await page.getByRole("button", { name: "Sign in" }).click();
}
