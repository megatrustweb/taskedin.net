import { expect } from "@playwright/test";
import { adminBaseUrl, loginAsSeededAdmin } from "./helpers/admin-auth";
import { test } from "./helpers/admin-test";

test("Offer media can switch between shared and localized artwork before saving", async ({
  page
}) => {
  test.setTimeout(90000);
  await loginAsSeededAdmin(page);
  await page.goto(adminBaseUrl() + "/popups/new");
  await expect(page.locator("#popup-tab-media")).toHaveCount(0);
  await page.locator("#popup-tab-content").click();
  const shared = page.locator("#popup-shared-media");
  const ar = page.locator("#popup-media-ar");
  const en = page.locator("#popup-media-en");
  const field = page.locator(".media-picker-field").filter({ has: shared });
  await expect(shared).toHaveAttribute("aria-pressed", "true");
  await ar.click();
  await expect(ar).toHaveAttribute("aria-pressed", "true");
  await field.locator(":scope > button").click();
  const dialog = page.locator(".media-dialog-backdrop");
  await dialog.locator("[data-media-id]").first().click();
  await dialog.locator(".media-chooser-confirm .button").click();
  await expect(field.locator(".media-picker-selection")).toHaveCount(1);
  await en.click();
  await expect(en).toHaveAttribute("aria-pressed", "true");
  await expect(field.locator(".media-picker-selection")).toHaveCount(0);
  await ar.click();
  await shared.click();
  await expect(shared).toHaveAttribute("aria-pressed", "true");
  await expect(field.locator(".media-picker-selection")).toHaveCount(1);
});
