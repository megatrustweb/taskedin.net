import { expect, test } from "@playwright/test";
import { homePath, suppressUnrelatedPublicPopup } from "./helpers/public-home";

for (const language of ["en", "ar"] as const) {
  test(
    language + " contact menu mirrors the return control and dismisses without navigation",
    async ({ page }) => {
      await suppressUnrelatedPublicPopup(page);
      await page.goto(homePath(language), { waitUntil: "domcontentloaded" });
      const trigger = page.locator("[data-contact-dock] button");
      const menu = page.locator("#site-quick-contact");
      for (const width of [320, 390, 720, 1024, 1440, 1728]) {
        await page.setViewportSize({ width, height: width === 320 ? 490 : 880 });
        await expect(trigger).toBeInViewport();
        await trigger.click();
        await expect(menu).toBeVisible();
        await expect(menu.locator("a").first()).toHaveAttribute("href", /^\//);
        await expect(menu.locator("a [data-social-brand]").first()).toBeVisible();
        const box = await trigger.boundingBox();
        expect(language === "ar" ? box!.x < width / 2 : box!.x > width / 2).toBeTruthy();
        await expect
          .poll(() =>
            menu.locator("a").evaluateAll((links) => {
              const circles = links.map((link) => link.getBoundingClientRect());
              circles.push(
                document.querySelector("[data-contact-dock] button")!.getBoundingClientRect()
              );
              return circles.every(
                (a, i) =>
                  a.width >= 43 &&
                  a.x >= 0 &&
                  a.y >= 0 &&
                  a.right <= innerWidth &&
                  a.bottom <= innerHeight &&
                  circles
                    .slice(i + 1)
                    .every(
                      (b) =>
                        Math.hypot(
                          a.x + a.width / 2 - b.x - b.width / 2,
                          a.y + a.height / 2 - b.y - b.height / 2
                        ) >=
                        (a.width + b.width) / 2
                    )
              );
            })
          )
          .toBe(true);
        const first = menu.locator("a").first();
        await first.hover();
        await expect(first.locator("bdi").locator("..")).toHaveCSS("opacity", "1");
        if (width === 390) await expect(first.locator("bdi")).toBeInViewport();
        await page.keyboard.press("Escape");
        await expect(menu).not.toBeVisible();
      }
      await trigger.focus();
      await page.keyboard.press("Enter");
      await page.keyboard.press("Tab");
      await expect(menu.locator("a").first()).toBeFocused();
      await page.mouse.click(13, 200);
      await expect(menu).not.toBeVisible();
    }
  );
}
