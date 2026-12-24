import { expect } from "@playwright/test";
import { adminBaseUrl, loginAsSeededAdmin } from "./helpers/admin-auth";
import { adminLabel, setAdminLocale } from "./helpers/admin-localization";
import { test } from "./helpers/admin-test";

// Library selections are intercepted. These checks never upload or save test content.
const items = Array.from({ length: 5 }, (_, index) => {
  const video = index === 1;
  const fileName = "guide-sample-" + index + (video ? ".webm" : ".png");
  return {
    id: "df672586-3d74-4c64-bddc-098bc95a5fb" + index,
    fileName,
    publicUrl: "/uploads/" + fileName,
    category: video ? "VIDEO" : "IMAGE",
    fileType: video ? "VIDEO" : "IMAGE",
    mimeType: video ? "video/webm" : "image/png",
    fileSize: 1024,
    createdAt: "2026-01-01T00:00:00.000Z"
  };
});

for (const locale of ["ar", "en"] as const) {
  test(
    locale + " guide inserts a mixed selection across rows and preserves following text",
    async ({ page }) => {
      test.setTimeout(120000);
      page.setDefaultTimeout(20000);
      await loginAsSeededAdmin(page);
      await setAdminLocale(page, locale);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(adminBaseUrl() + "/pages/blocks");
      await page
        .getByPlaceholder(adminLabel("pageBuilder.blocks.filters.search", locale))
        .fill("Feature Guide");
      await page
        .getByRole("link", {
          name: locale === "ar" ? "تعديل دليل الميزة" : "Edit Feature Guide",
          exact: true
        })
        .click();
      await page
        .getByRole("button", { name: adminLabel("widgets.article.expand", locale) })
        .first()
        .click();
      const dialog = page.getByRole("dialog", {
        name: adminLabel("widgets.config.feature_guide", locale),
        exact: true
      });
      const text = dialog.locator("#widget-html-" + locale);
      const sample = locale === "ar" ? "تخطيط الفرق" : "Team planning";
      await text.fill(sample);
      await text.press("Control+Home");
      await page.route(
        (url) => url.pathname === "/api/v1/media",
        (route) =>
          route.fulfill({
            json: {
              items,
              pagination: { page: 1, pageSize: 24, totalItems: items.length, totalPages: 1 }
            }
          })
      );
      await page.route("**/uploads/guide-sample-*", (route) => route.fulfill({ status: 204 }));
      await dialog
        .getByRole("button", { name: adminLabel("widgets.article.insert", locale) })
        .click();
      const picker = page.locator(".media-dialog-backdrop");
      for (const item of items)
        await picker
          .locator('[data-media-id="' + item.id + '"]')
          .first()
          .click();
      await picker.locator(".media-chooser-confirm .button").click();
      const first = dialog.locator("[data-history-item]").first();
      const continuation = dialog.locator("#widget-figure-html-2-" + locale);
      await expect(continuation).toContainText(sample);
      await expect(first.locator("video[controls]")).toHaveCount(1);
      await expect(first.locator('img[src*="guide-sample"]')).toHaveCount(3);
      await expect(
        first.getByRole("button", {
          name: adminLabel("widgets.article.addColumn", locale),
          exact: true
        })
      ).toHaveCount(0);
      await dialog.locator("[data-history-action=undo]").click();
      await expect(text).toContainText(sample);
      await dialog.locator("[data-history-action=redo]").click();
      await expect(continuation).toContainText(sample);
      for (const width of [360, 700, 940, 1280, 1600]) {
        await page.setViewportSize({ width, height: 900 });
        await expect
          .poll(() => first.evaluate((item) => item.scrollWidth - item.clientWidth))
          .toBeLessThanOrEqual(1);
      }
      await dialog
        .getByRole("button", { name: adminLabel("widgets.article.collapse", locale) })
        .click();
      const row = page
        .frameLocator("iframe.visual-preview-frame")
        .locator(".feature-guide .article-media-row")
        .first();
      await expect(row.locator("figure")).toHaveCount(4, { timeout: 30000 });
      await expect(row.locator('video[controls][preload="none"]')).toHaveCount(1);
    }
  );
}
