import { expect } from "@playwright/test";
import { adminBaseUrl, loginAsSeededAdmin } from "./helpers/admin-auth";
import { expectNoDocumentOverflow, setAdminLocale } from "./helpers/admin-localization";
import { test } from "./helpers/admin-test";

for (const locale of ["ar", "en"] as const) {
  test(
    locale + " maintenance content and estimate are editable without activating the site notice",
    async ({ page }, testInfo) => {
      test.setTimeout(90000);
      await loginAsSeededAdmin(page);
      await setAdminLocale(page, locale);
      const base = {
        id: "site",
        maintenanceMode: false,
        updatedAt: "2026-10-01T00:00:00.000Z",
        defaultLanguage: "AR"
      };
      const patches: unknown[] = [];
      await page.route("**/api/v1/settings/site", async (route) => {
        if (route.request().method() === "GET") return route.fulfill({ json: base });
        const patch = route.request().postDataJSON();
        patches.push(patch);
        return route.fulfill({ json: { ...base, ...patch } });
      });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(adminBaseUrl() + "/general/site");
      const block = page.locator("#maintenance-block");
      await expect(block).toBeVisible({ timeout: 30000 });
      const preview = block.frameLocator("iframe").locator("[data-maintenance-block]");
      await expect(preview).toBeVisible({ timeout: 40000 });
      const form = page.locator("form").filter({ has: block });
      const save = form.locator('button[type="submit"]');
      await expect(save).toBeDisabled();
      const retry = block.getByRole("checkbox", {
        name: locale === "ar" ? "عرض زر لإعادة المحاولة" : "Show a button to check again"
      });
      const clock = block.getByRole("checkbox", {
        name: locale === "ar" ? "عرض عدّ تنازلي" : "Show a countdown"
      });
      await retry.uncheck();
      await expect(block.locator("#maintenance-retryLabel-" + locale)).toHaveCount(0);
      await retry.check();
      await clock.focus();
      await page.keyboard.press("Space");
      await expect(clock).toBeChecked();
      await block.locator("#maintenance-return").fill("2031-05-16T08:30");
      await expect(preview.getByRole("timer")).toBeVisible();
      const labels = { en: "Service update\nIn progress", ar: "جار التحديث\nنعود قريبًا" };
      const next = locale === "ar" ? "en" : "ar";
      await block.locator("#maintenance-title-" + locale).fill(labels[locale]);
      await block
        .locator('[data-history-language="' + locale + '"]')
        .first()
        .click();
      await block.locator("#maintenance-title-" + next).fill(labels[next]);
      await expect(preview.locator("h1")).toHaveText(labels[next]);
      await preview.locator("button").click();
      await expect(preview.locator("h1")).toHaveText(labels[next]);
      await block
        .locator('[data-history-language="' + next + '"]')
        .first()
        .click();
      await expect(block.locator("#maintenance-title-" + locale)).toHaveValue(labels[locale]);
      await expect(preview.locator("h1")).toHaveText(labels[locale]);
      for (const width of [390, 720, 1024, 1440, 1728]) {
        await page.setViewportSize({ width, height: 960 });
        await expectNoDocumentOverflow(page);
        if (width === 390 || width === 1440)
          await block.screenshot({ path: testInfo.outputPath("maintenance-" + width + ".png") });
      }
      await page.evaluate(() => {
        document.body.style.zoom = "2";
      });
      await expectNoDocumentOverflow(page);
      await page.evaluate(() => {
        document.body.style.zoom = "";
      });
      const returnAt = await page.evaluate(() => new Date("2031-05-16T08:30").toISOString());
      await save.click();
      await expect.poll(() => patches.length).toBe(1);
      expect(patches[0]).toMatchObject({
        expectedUpdatedAt: base.updatedAt,
        maintenanceMode: false,
        maintenanceBlock: {
          titleAr: labels.ar,
          titleEn: labels.en,
          returnAt,
          showCountdown: true,
          showRetry: true
        }
      });
      await expect(save).toBeDisabled();
    }
  );
}
