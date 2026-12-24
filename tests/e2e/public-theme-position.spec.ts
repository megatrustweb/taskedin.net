import { expect, test, type Locator, type Page } from "@playwright/test";
import { openPublicHome, suppressUnrelatedPublicPopup } from "./helpers/public-home";

// Locator.click may center the translated sticky header. Use the actual
// coordinates so the test measures only movement caused by the page.
async function press(page: Page, target: Locator, touch: boolean) {
  await expect(target).toBeInViewport();
  const box = await target.boundingBox();
  if (!box) throw new Error("Missing appearance control");
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  if (touch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
}

for (const width of [390, 1440]) {
  const touch = width === 390;
  test.describe("stable appearance at " + width, () => {
    test.use({ hasTouch: touch });
    for (const language of ["ar", "en"] as const) {
      test(
        language + " keeps the visible offer in place throughout the reveal",
        async ({ page }) => {
          test.setTimeout(110000);
          await suppressUnrelatedPublicPopup(page);
          await page.emulateMedia({ colorScheme: "light", reducedMotion: "no-preference" });
          await openPublicHome(page, language, width, 880);
          const target = page.locator(".home-pricing").first();
          const trigger = page.locator("[data-public-color-scheme-trigger]");
          await target.scrollIntoViewIfNeeded();
          await page.evaluate(() => document.fonts.ready);
          await expect(async () => {
            await target.evaluate((n) => n.scrollIntoView({ behavior: "instant", block: "start" }));
            await page.evaluate(() => window.scrollBy({ top: -150, behavior: "instant" }));
            await expect(trigger).toBeInViewport({ timeout: 1750 });
            await expect(target.locator("h2")).toBeInViewport({ timeout: 1750 });
          }).toPass({ timeout: 16000 });
          for (const theme of ["dark", "light"]) {
            const top = () => target.evaluate((n) => n.getBoundingClientRect().top);
            const previous = await top();
            await press(page, trigger, touch);
            const option = page.locator('[data-public-color-scheme-option="' + theme + '"]');
            await expect(option).toBeVisible();
            await press(page, option, touch);
            await expect(page.locator("html")).toHaveAttribute("data-public-color-scheme", theme);
            await expect(page.locator("html")).not.toHaveAttribute(
              "data-public-theme-transition",
              /.+/
            );
            expect(Math.abs((await top()) - previous)).toBeLessThanOrEqual(2);
            await expect(trigger).toBeFocused();
          }
        }
      );
    }
  });
}
