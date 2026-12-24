import { expect } from "@playwright/test";
import { adminBaseUrl, loginAsSeededAdmin } from "./helpers/admin-auth";
import {
  expectNoDocumentOverflow,
  firstRouteHref,
  setAdminLocale
} from "./helpers/admin-localization";
import { test } from "./helpers/admin-test";

for (const language of ["ar", "en"] as const) {
  test(
    language + " search preview stays beside the editor and survives metadata collapse",
    async ({ page }) => {
      test.setTimeout(150000);
      await loginAsSeededAdmin(page);
      await setAdminLocale(page, language);
      await page.emulateMedia({ reducedMotion: "reduce" });
      for (const scope of ["pages", "blogs", "features"]) {
        const edit = await firstRouteHref(
          page,
          "/" + scope,
          new RegExp("^/" + scope + "/[0-9a-f-]{20,}$", "i"),
          30000
        );
        expect(edit).toBeTruthy();
        await page.goto(adminBaseUrl() + edit);
        const data = page.locator("#page-details-disclosure");
        const preview = page.locator("#page-details-disclosure + [data-search-preview]");
        await expect(preview).toBeVisible({ timeout: 30000 });
        for (const width of [390, 720, 1024, 1440, 1728]) {
          await page.setViewportSize({ width, height: 900 });
          await expectNoDocumentOverflow(page);
          const box = (await data.boundingBox())!;
          const next = (await preview.boundingBox())!;
          if (width >= 1440) {
            expect(next.y).toBeCloseTo(box.y, 0);
            expect(next.x > box.x).toBe(language === "en");
          }
          if (width < 830) expect(next.y).toBeGreaterThan(box.y + box.height);
          expect(
            await preview.evaluate((el) => el.scrollWidth - el.clientWidth)
          ).toBeLessThanOrEqual(1);
          if (width === 1440)
            await page.screenshot({
              path: test.info().outputPath(scope + "-" + language + ".png")
            });
        }
        await data.locator(":scope > summary").press("Enter");
        await expect(data).toHaveJSProperty("open", false);
        await expect(preview).toBeVisible();
        await page.evaluate(() => (document.body.style.zoom = "200%"));
        await expectNoDocumentOverflow(page);
        await preview.getByRole("button").click();
        await expect(data).toHaveJSProperty("open", false);
      }
    }
  );
}
