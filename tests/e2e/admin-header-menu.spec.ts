import { expect } from "@playwright/test";
import { adminBaseUrl, loginAsSeededAdmin } from "./helpers/admin-auth";
import { setAdminLocale, expectNoDocumentOverflow } from "./helpers/admin-localization";
import { test } from "./helpers/admin-test";

for (const language of ["en", "ar"] as const) {
  test(
    language + " main header adds and removes a menu item and previews announcement colors",
    async ({ page }, testInfo) => {
      test.setTimeout(140000);
      page.setDefaultTimeout(20000);
      await loginAsSeededAdmin(page);
      await setAdminLocale(page, language);
      await page.emulateMedia({ reducedMotion: "reduce" });
      const writes: string[] = [];
      const itemId = "f860706d-23b6-4e59-8e64-d85121e83c30";
      const labels = { ar: "عنصر تجريبي", en: "Temporary item" };
      const colors = { bannerTextColor: "#f4f2fc", bannerBackgroundColor: "#312455" };
      await page.route("**/api/v1/**", async (route) => {
        const request = route.request();
        if (["GET", "HEAD", "OPTIONS"].includes(request.method())) return route.continue();
        const url = new URL(request.url());
        const name = request.method() + " " + url.pathname + url.search;
        writes.push(name);
        if (name === "POST /api/v1/navigation/items") {
          const payload = request.postDataJSON();
          expect(payload).toMatchObject({
            labelAr: labels.ar,
            labelEn: labels.en,
            url: "/pricing"
          });
          expect(payload.id).toBeUndefined();
          return route.fulfill({ json: { ...payload, id: itemId, ordering: 999999, version: 1 } });
        }
        if (name === "PATCH /api/v1/settings/branding") {
          expect(request.postDataJSON().headerConfig).toMatchObject(colors);
          return route.fulfill({ json: { updatedAt: new Date().toISOString() } });
        }
        if (name === `DELETE /api/v1/navigation/items/${itemId}?expectedVersion=1`)
          return route.fulfill({ json: { id: itemId, retainedForFooter: false } });
        return route.abort();
      });
      await page.setViewportSize({ width: 1440, height: 950 });
      await page.goto(adminBaseUrl() + "/site/header/main?language=" + language);
      const sidebar = page
        .locator("aside")
        .filter({ has: page.getByRole("button", { name: /^(Buttons|الأزرار)$/ }) });
      const save = sidebar.getByRole("button", { name: /^(Save changes|حفظ التغييرات)$/ });
      const add = sidebar.getByRole("button", { name: /Add navigation item|إضافة عنصر تنقل/ });
      await expect(add).toBeVisible({ timeout: 40000 });
      await add.click();
      await expect(save).toBeEnabled();
      for (const locale of [language, language === "en" ? ("ar" as const) : ("en" as const)]) {
        const field = sidebar.locator('input[id^="header-new-"][id$="-label-' + locale + '"]');
        if (locale !== language)
          await sidebar.locator("button.localized-language-select").first().click();
        await field.fill(labels[locale]);
      }
      await sidebar.locator('label:has(input[value="path"])').click();
      await sidebar.locator('input[id$="-path"]').fill("/pricing");
      await sidebar.getByRole("button", { name: /Header settings|إعدادات الرأس/ }).click();
      await sidebar.locator('textarea[id^="header-bannerText-"]').fill("Taskedin");
      const pickers = sidebar.locator("button[data-color-picker]");
      for (const [index, color] of Object.values(colors).entries()) {
        await pickers.nth(index).click();
        const dialog = page.getByRole("dialog");
        await dialog.locator('input[dir="ltr"]').fill(color);
        await page.keyboard.press("Escape");
        await expect(pickers.nth(index)).toContainText(color.toUpperCase());
      }
      const frame = page.frameLocator(".visual-preview-stage iframe");
      const banner = frame.locator(".shell-marketing-banner");
      const retry = page.getByRole("button", { name: /Retry preview|إعادة تحميل المعاينة/ });
      let retried = false;
      await expect
        .poll(
          async () => {
            if (!retried && (await retry.isVisible())) {
              retried = true;
              await retry.click();
            }
            return banner.count();
          },
          { timeout: 40000 }
        )
        .toBe(1);
      await expect(banner).toHaveCSS("background-color", "rgb(49, 36, 85)");
      await expect(banner).toHaveCSS("color", "rgb(244, 242, 252)");
      await expect(
        frame
          .locator(".shell-header a")
          .filter({ hasText: labels[language === "ar" ? "en" : "ar"] })
          .first()
      ).toBeAttached();
      for (const width of [390, 720, 1024, 1440, 1728]) {
        await page.setViewportSize({ width, height: 950 });
        await expectNoDocumentOverflow(page);
        await expect
          .poll(() => sidebar.evaluate((el) => el.scrollWidth - el.clientWidth))
          .toBeLessThanOrEqual(1);
        if (width === 390 || width === 1440)
          await sidebar.screenshot({ path: testInfo.outputPath("banner-" + width + ".png") });
      }
      expect(writes).toHaveLength(0);
      await save.click();
      await expect(save).toBeDisabled();
      expect(writes).toEqual(["POST /api/v1/navigation/items", "PATCH /api/v1/settings/branding"]);
      await sidebar.getByRole("button", { name: /^(Menu items|عناصر القائمة)$/ }).click();
      const remove = /^(Remove from menu|إزالة من القائمة)$/;
      await sidebar.getByRole("button", { name: remove }).click();
      const dialog = page.getByRole("dialog");
      await dialog.getByRole("button", { name: remove }).click();
      await expect(sidebar.getByRole("searchbox")).toBeVisible();
      await expect(
        frame.locator(".shell-header a").filter({ hasText: /Temporary item|عنصر تجريبي/ })
      ).toHaveCount(0);
      await expect(save).toBeEnabled();
      expect(writes).toHaveLength(2);
      await page.locator('[data-history-action="undo"]').click();
      await expect(sidebar.getByRole("button", { name: remove })).toBeVisible();
      await expect(save).toBeDisabled();
      await page.locator('[data-history-action="redo"]').click();
      await expect(save).toBeEnabled();
      await expect(sidebar.getByRole("searchbox")).toBeVisible();
      await save.click();
      await expect
        .poll(() => writes.at(-1))
        .toBe(`DELETE /api/v1/navigation/items/${itemId}?expectedVersion=1`);
      await expect(save).toBeDisabled();
    }
  );
}
