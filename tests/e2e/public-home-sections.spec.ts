import { expect, test } from "@playwright/test";
import { openPublicHome, publicHomeLanguages } from "./helpers/public-home";

for (const language of publicHomeLanguages) {
  test(`${language} Quote Carousel pauses, drags and aligns in reading order`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await openPublicHome(page, language, 1440, 960);
    const root = page.locator(".home-testimonials .home-carousel");
    const rail = root.locator(".home-card-rail");
    const pause = root.locator(".home-carousel__autoplay");
    const selected = root.locator('.home-carousel__page[aria-current="true"]');
    await rail.evaluate((element) =>
      element.scrollIntoView({ block: "center", behavior: "instant" })
    );
    await expect(root).toHaveAttribute("data-autoplay-state", "playing", { timeout: 15_000 });
    await expect(pause).toHaveCount(0);
    await rail.hover();
    await expect(root).toHaveAttribute("data-autoplay-state", "playing");
    const initial = await selected.getAttribute("data-carousel-page");
    const box = await rail.boundingBox();
    if (!box) throw new Error("Missing quote rail");
    const rtl = language === "ar";
    const start = box.x + box.width * (rtl ? 0.3 : 0.7);
    const y = box.y + box.height / 2;
    await page.mouse.move(start, y);
    await page.mouse.down();
    await expect(root).toHaveAttribute("data-autoplay-state", "paused");
    await page.mouse.move(start + ((rtl ? 1 : -1) * box.width) / 3, y, { steps: 12 });
    await page.mouse.up();
    await expect(selected).not.toHaveAttribute("data-carousel-page", initial!);
    await expect
      .poll(() =>
        rail.evaluate((element) => {
          const style = getComputedStyle(element);
          const end = style.direction === "rtl";
          const rect = element.getBoundingClientRect();
          const inset = Number.parseFloat(style.paddingInlineStart);
          return Math.min(
            ...Array.from(element.children, (child) => {
              const slide = child.getBoundingClientRect();
              return Math.abs((end ? rect.right - slide.right : slide.left - rect.left) - inset);
            })
          );
        })
      )
      .toBeLessThan(2);
    await page.mouse.move(0, 0);
    await expect(root).toHaveAttribute("data-autoplay-state", "playing");
    await page.keyboard.press("Tab");
    await expect(root).toHaveAttribute("data-autoplay-state", "paused");
  });

  test(`${language} compact download, accordion and wide device actions stay within their section`, async ({
    page
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "dark" });
    await openPublicHome(page, language, 390, 844);
    const file = page.locator(".home-company-profile");
    await expect(file.locator("h2")).toHaveCSS("text-align", "center");
    await expect(file.locator(".cms-section-heading__description")).toHaveCSS(
      "text-align",
      "center"
    );
    const question = page.locator(".home-faq__question").first();
    await question.scrollIntoViewIfNeeded();
    await expect(page.locator(".home-faq__list")).toHaveAttribute("data-faq-enhanced", "true");
    const expanded = await question.getAttribute("aria-expanded");
    await question.press("Enter");
    await expect(question).toHaveAttribute("aria-expanded", expanded === "true" ? "false" : "true");
    const actions = page.locator(".home-store-download__intro .home-widget__actions a");
    await expect(actions).toHaveCount(2);
    for (const link of await actions.all()) {
      await expect(link).toHaveAttribute("href", /^https:\/\//);
      const box = await link.boundingBox();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(390);
    }
    await expect(page.locator(".home-testimonials .home-carousel")).toHaveAttribute(
      "data-autoplay-state",
      "disabled"
    );
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  });
}
