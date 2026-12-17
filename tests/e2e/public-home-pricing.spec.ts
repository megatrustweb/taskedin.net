import { expect, test, type Locator } from "@playwright/test";

import { openPublicHome, publicHomeLanguages } from "./helpers/public-home";

async function positionCard(card: Locator, top: number) {
  await card.evaluate((node, y) => {
    window.scrollBy({ top: node.getBoundingClientRect().top - y, behavior: "instant" });
  }, top);
}

for (const language of publicHomeLanguages) {
  test(`${language} Home reveals stacked pricing cards on entry and keeps them visible on reversal`, async ({
    page
  }) => {
    await openPublicHome(page, language, 390, 740);
    const grid = page.locator(".home-pricing__grid");
    const cards = grid.locator(".home-pricing__card");
    const first = cards.first();
    const second = cards.nth(1);
    await expect(first).toHaveAttribute("data-pricing-reveal", "waiting");
    await grid.evaluate((node) => {
      node.addEventListener("animationstart", (event) => {
        if (!(event instanceof AnimationEvent)) return;
        if (event.animationName !== "home-section-content-reveal") return;
        if (event.target instanceof HTMLElement && event.target.matches(".home-pricing__card")) {
          const card = event.target;
          card.dataset.entries = String(Number(card.dataset.entries ?? 0) + 1);
        }
      });
    });
    await positionCard(first, 570);
    await expect(first).toHaveAttribute("data-entries", "1");
    await expect(first).toHaveCSS("opacity", "1");
    await expect(second).toHaveCSS("opacity", "0");
    await expect(page.locator(".home-pricing__experience")).toHaveCSS("animation-name", "none");
    await positionCard(second, 520);
    await expect(second).toHaveAttribute("data-entries", "1");
    await expect(second).toHaveCSS("opacity", "1");
    await expect(cards.last()).toHaveCSS("opacity", "0");
    await positionCard(second, 630);
    await expect(second).toHaveCSS("opacity", "1");
    await positionCard(second, 890);
    await expect(second).toHaveCSS("opacity", "0");
    await positionCard(second, 510);
    await expect(second).toHaveAttribute("data-entries", "2");
    await expect(second).toHaveCSS("opacity", "1");
    await positionCard(second, 170);
    await expect(page.locator(".shell-scroll-top")).toHaveAttribute("data-visible", "false");
    const badge = grid.locator(".home-pricing__popular");
    if (await badge.count()) {
      const gap = await badge.evaluate((node) => {
        const previous = node.closest("article")?.previousElementSibling;
        return previous
          ? node.getBoundingClientRect().top - previous.getBoundingClientRect().bottom
          : null;
      });
      if (gap !== null) expect(gap).toBeGreaterThanOrEqual(14);
    }
    await cards.last().locator(":scope > .cms-link").focus();
    await expect(cards.last()).toHaveCSS("opacity", "1");
  });

  for (const width of [390, 1440]) {
    test(`${language} Home pricing quote keeps the page still and the close control reachable at ${width}px`, async ({
      page
    }) => {
      await openPublicHome(page, language, width, 610);
      const card = page.locator(
        '.home-pricing__card[data-highlighted="true"][data-pricing-type="REQUEST_QUOTE"]'
      );
      test.skip((await card.count()) === 0, "No highlighted quote plan in this composition");
      const trigger = card.locator('button[aria-haspopup="dialog"]');
      // A jump past lazy sections can move the button out from under the pointer.
      await expect(async () => {
        await trigger.scrollIntoViewIfNeeded();
        await trigger.hover();
        await expect(trigger.locator(".cms-link__letter-face--back")).toHaveCSS("opacity", "1", {
          timeout: 1500
        });
        expect(await trigger.evaluate((node) => node.matches(":hover"))).toBe(true);
      }).toPass({ timeout: 10000 });
      const layoutWidth = await page.evaluate(() => document.body.offsetWidth);
      await trigger.click();
      const dialog = card.getByRole("dialog");
      const country = dialog.getByRole("combobox");
      await expect(country).toBeVisible();
      expect(await page.evaluate(() => document.body.offsetWidth)).toBe(layoutWidth);
      const y = await page.evaluate(() => window.scrollY);
      await country.click();
      const option = dialog.getByRole("option").first();
      await expect(option).toBeVisible();
      await expect(option).toHaveCSS(
        "color",
        await dialog.evaluate((el) => getComputedStyle(el).color)
      );
      await page.keyboard.press("Escape");
      await expect(dialog).toBeVisible();
      await dialog.evaluate((el) => el.scrollTo({ top: el.scrollHeight, behavior: "instant" }));
      const close = dialog.locator("[data-quote-heading] button");
      await expect(close).toBeInViewport({ ratio: 1 });
      await page.mouse.move(3, 300);
      await page.mouse.wheel(0, 450);
      await close.click();
      await expect(dialog).toBeHidden();
      await expect(trigger).toBeFocused();
      expect(await page.evaluate(() => document.body.offsetWidth)).toBe(layoutWidth);
      expect(await page.evaluate(() => window.scrollY)).toBe(y);
    });
  }
}
