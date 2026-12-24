import { test, expect } from "@playwright/test";

for (const language of ["ar", "en"] as const) {
  test(
    "store chooser uses one language and centers both badges in " + language,
    async ({ page }, testInfo) => {
      test.setTimeout(100000);
      await page.goto("/app-download?lang=" + language);
      await expect(page.locator("[data-public-page-loader]:visible")).toHaveCount(0, {
        timeout: 15000
      });
      const shell = page.locator('main[lang="' + language + '"]');
      await expect(shell.getByRole("heading", { level: 1 })).toHaveText(
        language === "ar" ? "اختر متجر التطبيقات" : "Choose your store"
      );
      await expect(shell.locator("header img:visible")).toHaveCount(1);
      await expect(shell.locator("header img:visible")).not.toHaveAttribute("src", /favicon/);
      const badges = shell.locator("nav a");
      await expect(badges).toHaveCount(2);
      for (const width of [360, 720, 1024, 1440, 1728]) {
        await page.setViewportSize({ width, height: 850 });
        await page.emulateMedia({
          colorScheme: width === 360 ? "dark" : "light",
          reducedMotion: "no-preference"
        });
        const boxes = await badges.evaluateAll((items) =>
          items.map((item) => {
            const { x, width, height } = item.getBoundingClientRect();
            const image = item.querySelector("img")!.getBoundingClientRect();
            return { x, width, height, imageWidth: image.width, imageHeight: image.height };
          })
        );
        const [ios, android] = boxes;
        expect(ios.width).toBe(android.width);
        expect(ios.height).toBe(android.height);
        expect(ios.imageWidth).toBe(android.imageWidth);
        expect(ios.imageHeight).toBe(android.imageHeight);
        expect(ios.imageWidth).toBe(ios.width);
        expect(ios.imageHeight).toBeCloseTo(ios.height, 0);
        expect(Math.abs(ios.x + android.x + ios.width - width)).toBeLessThan(2);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)
        ).toBe(true);
        if (width === 360 || width === 1440)
          await shell.screenshot({ path: testInfo.outputPath("app-download-" + width + ".png") });
      }
      await page.emulateMedia({ reducedMotion: "reduce" });
      await expect
        .poll(() =>
          shell.evaluate(
            (el) =>
              el
                .getAnimations({ subtree: true })
                .filter((animation) => animation.effect?.getTiming().iterations === Infinity).length
          )
        )
        .toBe(0);
      await badges.first().focus();
      await expect(badges.first()).toBeFocused();
    }
  );
}

test("download preference follows a site visit over device defaults", async ({ page, context }) => {
  test.setTimeout(80000);
  await page.setExtraHTTPHeaders({ "Accept-Language": "en-GB" });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.goto("/app-download/");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("main")).toHaveCSS("color-scheme", "dark");
  const origin = new URL(page.url()).origin;
  await page.goto("/ar");
  await expect(page.locator(".site-shell[lang=ar]")).toBeVisible({ timeout: 20000 });
  await expect
    .poll(
      async () =>
        (await context.cookies(origin + "/app-download")).find(
          (c) => c.name === "taskedin.public.download-language.v1"
        )?.value
    )
    .toBe("ar");
  await context.addCookies([
    { name: "taskedin.public.color-scheme.v1", value: "light", url: origin }
  ]);
  await page.goto("/app-download/");
  await expect(page.locator("html")).toHaveAttribute("lang", "ar");
  await expect(page.locator("main")).toHaveCSS("color-scheme", "light");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("اختر متجر التطبيقات");
  await page.goto("/app-download?lang=en");
  await expect(page.locator("main")).toHaveAttribute("lang", "en");
});
