import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";
import { test } from "./helpers/admin-test";
import { adminBaseUrl } from "./helpers/admin-auth";
import {
  adminLabel,
  adminLocales,
  adminStructuralWidths,
  expectAdminDocument,
  expectNoDocumentOverflow,
  setAdminLocale
} from "./helpers/admin-localization";

const base = adminBaseUrl();
const permissions = ["forms.read", "forms.export", "odoo.read", "odoo.configure", "odoo.retry"];

async function fakeApi(page: Page, live = false, grants = permissions) {
  const actions = { retries: 0, writes: 0, exports: 0, simulations: 0, verified: false };
  let settings = {
    version: 1,
    enabled: !live,
    mode: live ? "LIVE" : "SIMULATION",
    liveActive: live,
    routes: ["sales_inquiry"],
    mapping: { phoneField: "phone", includeCompany: false, includeCity: true, includeCountry: true }
  };
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.slice("/api/v1".length);
    if (path === "/auth/session")
      return route.fulfill({
        json: {
          sessionExpiresAt: new Date(Date.now() + 3_600_000).toISOString(),
          staff: {
            id: "fixture",
            displayName: "QA",
            email: "test@example.invalid",
            permissions: grants
          }
        }
      });
    if (path === "/auth/mfa") return route.fulfill({ json: { enabled: false } });
    if (path === "/forms/submissions") return route.fulfill({ json: [] });
    if (path === "/forms/submissions/export.csv") {
      actions.exports++;
      return route.fulfill({ contentType: "text/csv", body: "id,type\n1,demo_request" });
    }
    if (path === "/odoo/connection")
      return route.fulfill({
        json: {
          active: live,
          configured: live,
          liveAllowed: live,
          keyReady: true,
          origins: [],
          fields: [],
          version: 1
        }
      });
    if (path === "/odoo/settings") {
      if (request.method() === "PATCH") {
        const { proof, ...body } = request.postDataJSON();
        if (body.version !== settings.version) return route.fulfill({ status: 409, json: {} });
        if (live && !proof?.password) return route.fulfill({ status: 403, json: {} });
        actions.verified = Boolean(proof?.password);
        actions.writes++;
        settings = { ...settings, ...body, version: settings.version + 1 };
      }
      return route.fulfill({ json: settings });
    }
    if (path === "/odoo/simulate") {
      actions.simulations++;
      return route.fulfill({ json: { queued: true, logId: "fixture-simulation" } });
    }
    if (path === "/odoo/sync-logs/log-1/retry" && request.postDataJSON().version === 7) {
      actions.retries++;
      return route.fulfill({ json: { queued: true } });
    }
    if (path === "/odoo/sync-logs") {
      const failed = !actions.retries;
      const items = [
        {
          id: "log-1",
          status: failed ? "FAILED" : "RETRYING",
          simulation: !live,
          live,
          attemptCount: 2,
          version: 7,
          canRetry: failed,
          targetObject: "CRM_LEAD",
          updatedAt: "2026-01-12T09:00:00Z",
          lastError: "ODOO_RATE_LIMITED"
        },
        {
          id: "log-2",
          status: "SUCCESS",
          simulation: true,
          version: 1,
          attemptCount: 1,
          targetObject: "CRM_LEAD",
          externalRecordId: "SIM-42",
          updatedAt: "2026-01-10T09:00:00Z"
        }
      ].filter(
        (row) => !url.searchParams.has("status") || row.status === url.searchParams.get("status")
      );
      return route.fulfill({
        json: {
          items,
          total: items.length,
          totalPages: 1,
          page: 1,
          pageSize: 20,
          counts: { SUCCESS: 1, FAILED: Number(failed), RETRYING: Number(!failed), PENDING: 0 }
        }
      });
    }
    return route.fulfill({ status: 404, json: {} });
  });
  return actions;
}

async function checkLayout(page: Page, area: "logs" | "settings") {
  for (const width of [360, ...adminStructuralWidths]) {
    await page.setViewportSize({ width, height: 900 });
    await expectNoDocumentOverflow(page);
    if (area === "logs") {
      const frame = page.locator("main .admin-data-table-wrap");
      await expect
        .poll(() => frame.evaluate((node) => node.scrollWidth - node.clientWidth))
        .toBeLessThanOrEqual(1);
    }
    if (width === 390 || width === 1440) {
      await page.screenshot({
        path: test.info().outputPath(`${area}-${width}.png`),
        fullPage: true
      });
    }
  }
  const result = await new AxeBuilder({ page })
    .include("main")
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  const violations = result.violations
    .filter(({ impact }) => impact === "critical" || impact === "serious")
    .map(({ id, nodes }) => ({ id, targets: nodes.map((node) => node.target) }));
  expect(violations).toEqual([]);
  await page.setViewportSize({ width: 768, height: 900 });
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "200%";
  });
  await expectNoDocumentOverflow(page);
  await page.evaluate(() => {
    document.documentElement.style.removeProperty("font-size");
  });
}

for (const locale of adminLocales) {
  test(`unified request and Odoo workflow in ${locale}`, async ({ page }) => {
    test.setTimeout(90_000);
    const actions = await fakeApi(page);
    await setAdminLocale(page, locale);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${base}/odoo/failed-queue`);
    await expectAdminDocument(page, locale);
    await expect(page).toHaveURL(`${base}/forms/odoo?status=FAILED`);
    const main = page.getByRole("main");
    const sidebar = page.locator("aside");
    await expect(
      sidebar.getByRole("button", { name: adminLabel("shell.navigation.formsRequests", locale) })
    ).toBeVisible();
    await expect(sidebar.locator('a[href^="/forms/"]')).toHaveCount(4);
    await expect(
      main.getByRole("heading", { name: adminLabel("odoo.logs.failedTitle", locale) })
    ).toBeVisible();
    await expect(main.getByText("log-1", { exact: true })).toBeVisible();
    await expect(main.getByText("SIM-42", { exact: false })).toHaveCount(0);
    await main.getByRole("button", { name: adminLabel("odoo.logs.all", locale) }).click();
    await expect(page).toHaveURL(`${base}/forms/odoo`);
    await expect(main.getByText("SIM-42")).toBeVisible();
    await checkLayout(page, "logs");
    const retry = main.getByRole("button", {
      name: `${adminLabel("odoo.logs.actions.retry", locale)} log-1`
    });
    await retry.click();
    await expect(
      page.getByRole("button", { name: adminLabel("common.actions.cancel", locale) })
    ).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(retry).toBeFocused();
    expect(actions.retries).toBe(0);
    await retry.click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: adminLabel("odoo.logs.actions.retry", locale) })
      .click();
    await expect(main.getByText(adminLabel("odoo.logs.feedback.queued", locale))).toBeVisible();
    expect(actions.retries).toBe(1);
    await main.getByRole("link", { name: adminLabel("odoo.settings.title", locale) }).click();
    const phone = main.getByLabel(adminLabel("odoo.mapping.phoneField", locale), { exact: true });
    await expect(phone).toHaveValue("phone");
    await checkLayout(page, "settings");
    await phone.selectOption("mobile");
    const run = main.getByRole("button", { name: adminLabel("odoo.settings.test", locale) });
    await expect(run).toBeDisabled();
    const tabs = main.getByRole("tab");
    await expect(tabs).toHaveCount(3);
    await tabs.first().focus();
    const forward = locale === "ar" ? "ArrowLeft" : "ArrowRight";
    // Move from the connection to policy, then delivery. Home must preserve the draft.
    for (const next of [tabs.nth(1), tabs.last()]) {
      await page.keyboard.press(forward);
      await expect(next).toHaveAttribute("aria-selected", "true");
      await expect(next).toBeFocused();
      await expect(phone).toBeHidden();
    }
    await page.keyboard.press("Home");
    await expect(phone).toHaveValue("mobile");
    await main
      .getByRole("button", { name: adminLabel("common.actions.save", locale), exact: true })
      .click();
    await expect(main.getByText(adminLabel("odoo.settings.saved", locale))).toBeVisible();
    expect(actions.writes).toBe(1);
    expect(actions.verified).toBe(false);
    await run.click();
    await expect(main.getByText("fixture-simulation")).toBeVisible();
    expect(actions.simulations).toBe(1);
  });
}

test("CSV confirmation is inside the inbox and never downloads on navigation", async ({ page }) => {
  const actions = await fakeApi(page, false, ["forms.read", "forms.export"]);
  await page.goto(`${base}/forms/export`);
  await expect(page).toHaveURL(`${base}/forms/requests?export=csv`);
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText(adminLabel("forms.export.privacy", "en"))).toBeVisible();
  await expect(dialog.getByText(adminLabel("forms.export.requestsOnly", "en"))).toBeVisible();
  expect(actions.exports).toBe(0);
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(`${base}/forms/requests`);
  await expect(page.locator('aside a[href^="/forms/odoo"]')).toHaveCount(0);
  await page.getByRole("button", { name: adminLabel("forms.inbox.export", "en") }).click();
  const download = page.waitForEvent("download");
  await dialog.getByRole("button", { name: adminLabel("forms.export.generate", "en") }).click();
  expect((await download).suggestedFilename()).toMatch(/\.csv$/);
  expect(actions.exports).toBe(1);
});

test("forms read access alone cannot export or open the protected Odoo workflow", async ({
  page
}) => {
  const actions = await fakeApi(page, false, ["forms.read"]);
  await page.goto(`${base}/forms/export`);
  await expect(
    page.getByRole("heading", { name: adminLabel("forms.requests.title", "en") })
  ).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: adminLabel("forms.inbox.export", "en") })
  ).toHaveCount(0);
  expect(actions.exports).toBe(0);
  await page.goto(`${base}/forms/odoo`);
  await expect(page.getByText(adminLabel("administration.denied.title", "en"))).toBeVisible();
});

test("live routing requires a fresh confirmation and does not allow simulation", async ({
  page
}) => {
  const actions = await fakeApi(page, true, ["odoo.read", "odoo.configure"]);
  await page.goto(`${base}/odoo/field-mapping`);
  await expect(page).toHaveURL(`${base}/forms/odoo/settings`);
  const main = page.getByRole("main");
  await expect(main.getByText(adminLabel("odoo.settings.liveOn", "en"))).toBeVisible();
  await expect(
    main.getByRole("button", { name: adminLabel("odoo.settings.test", "en") })
  ).toHaveCount(0);
  const route = main.getByLabel(adminLabel("odoo.settings.route.sales_inquiry", "en"));
  await route.uncheck();
  await expect(main.getByText(adminLabel("odoo.settings.liveValidation", "en"))).toBeVisible();
  await expect(main.getByRole("button", { name: "Save", exact: true })).toBeDisabled();
  await route.check();
  await main
    .getByLabel(adminLabel("odoo.mapping.phoneField", "en"), { exact: true })
    .selectOption("mobile");
  await main
    .getByRole("button", { name: adminLabel("common.actions.save", "en"), exact: true })
    .click();
  const dialog = page.getByRole("dialog");
  await dialog.locator('input[name="password"]').fill("verification-fixture-only");
  expect(actions.writes).toBe(0);
  await dialog
    .getByRole("button", { name: adminLabel("system.access.confirm", "en"), exact: true })
    .click();
  await expect(main.getByText(adminLabel("odoo.settings.saved", "en"))).toBeVisible();
  expect(actions).toMatchObject({ writes: 1, verified: true, simulations: 0 });
  await page.goto(`${base}/forms/odoo/settings?section=connection`);
  await expect(
    main.getByRole("tab", { name: adminLabel("odoo.settings.connection", "en") })
  ).toHaveAttribute("aria-selected", "true");
});
