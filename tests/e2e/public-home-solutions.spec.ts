import { expect, test, type Locator } from "@playwright/test";

import { openPublicHome, publicHomeLanguages } from "./helpers/public-home";

async function position(element: Locator, top: number) {
  await element.evaluate((node, y) => {
    window.scrollBy({ top: node.getBoundingClientRect().top - y, behavior: "instant" });
  }, top);
}

async function expectSelection(root: Locator, selected: Locator) {
  await expect(selected).toBeFocused();
  await expect(selected).toHaveAttribute("aria-selected", "true");
  await expect(root).toHaveAttribute("data-tab-transition", "idle");
  await expect(root.getByRole("tabpanel")).toHaveCount(1);
  await expect(root.getByRole("tabpanel")).toHaveAttribute(
    "id",
    (await selected.getAttribute("aria-controls"))!
  );
  await expect
    .poll(() =>
      root.evaluate((node) => {
        const bounds = (selector: string) => node.querySelector(selector)!.getBoundingClientRect();
        const tab = bounds('[aria-selected="true"]');
        const rail = bounds(".home-tabs__list");
        const line = bounds(".home-tabs__indicator");
        return Math.max(
          rail.left - tab.left,
          tab.right - rail.right,
          Math.abs(tab.left - line.left),
          Math.abs(tab.right - line.right)
        );
      })
    )
    .toBeLessThanOrEqual(1);
}

for (const language of publicHomeLanguages) {
  for (const width of [390, 840, 1440]) {
    test(`${language} solution tabs keep the selection and media stable at ${width}px`, async ({
      page
    }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await openPublicHome(page, language, width, 844);
      const root = page.locator(".home-tabs");
      const tabs = root.getByRole("tab");
      const stage = root.locator('[data-tab-panel-state="active"] .home-solution-slider');
      await position(root, 120);
      await expect(root).toHaveAttribute("data-tabs-enhanced", "true");
      await expect(root).toHaveAttribute("data-autoplay-state", "disabled");
      await expect(root.locator(".home-tabs__indicator")).toHaveAttribute("data-ready", "true");
      await tabs.first().focus();
      const offset = () => stage.evaluate((el) => Math.round(el.getBoundingClientRect().top));
      const initial = await offset();
      const count = await tabs.count();
      expect(count).toBeGreaterThan(1);
      for (let index = 1; index <= count; index++) {
        await page.keyboard.press(language === "ar" ? "ArrowLeft" : "ArrowRight");
        await expectSelection(root, tabs.nth(index % count));
        expect(Math.abs((await offset()) - initial)).toBeLessThanOrEqual(1);
        const gap = await stage.evaluate((el) => {
          const controls = el.querySelector(".home-solution-slider__controls");
          const image = el.querySelector('[data-slide-state="active"] img');
          return controls && image
            ? controls.getBoundingClientRect().top - image.getBoundingClientRect().bottom
            : null;
        });
        if (gap !== null) expect(gap).toBeGreaterThanOrEqual(8);
      }
      await page.keyboard.press("End");
      await expectSelection(root, tabs.last());
      await page.keyboard.press("Home");
      await expectSelection(root, tabs.first());
    });
  }

  test(`${language} solution carousel follows media visibility and handles touch and reversal`, async ({
    page
  }) => {
    await openPublicHome(page, language, 390, 740);
    const root = page.locator(".home-tabs");
    const stage = root.locator('[data-tab-panel-state="active"] .home-solution-slider');
    const viewport = stage.locator(".home-solution-slider__viewport");
    const dots = stage.locator(".home-solution-slider__dot");
    await page.mouse.move(1, 100);
    // The first jump lays out the tall pricing grid above Solutions. Recheck only
    // the geometry so retries cannot hide an incorrect autoplay state.
    const tabs = root.locator(".home-tabs__list");
    await tabs.scrollIntoViewIfNeeded();
    await expect(root).toHaveAttribute("data-tabs-enhanced", "true");
    await expect(async () => {
      await position(root, 580);
      await expect(tabs).toBeInViewport({ timeout: 1000 });
      await expect(stage).not.toBeInViewport({ timeout: 1000 });
    }).toPass({ timeout: 7500 });
    await expect(root).toHaveAttribute("data-autoplay-state", "paused");
    await position(stage, 180);
    await expect(stage).toBeInViewport({ ratio: 0.2 });
    await expect(root).toHaveAttribute("data-autoplay-state", "playing");
    await stage.hover();
    await expect(root).toHaveAttribute("data-autoplay-state", "paused");
    await expect(viewport).toHaveCSS("touch-action", "pan-y pinch-zoom");
    const touch = {
      pointerType: "touch",
      pointerId: 7,
      isPrimary: true,
      clientX: 190,
      clientY: 320
    };
    await viewport.dispatchEvent("pointerdown", touch);
    await viewport.dispatchEvent("pointercancel", touch);
    await viewport.dispatchEvent("pointerup", { ...touch, clientX: 90 });
    await expect(dots.first()).toHaveAttribute("aria-current", "true");
    await viewport.dispatchEvent("pointerdown", touch);
    await viewport.dispatchEvent("pointerup", { ...touch, clientX: language === "ar" ? 290 : 90 });
    await expect(dots.nth(1)).toHaveAttribute("aria-current", "true");
    await dots.last().click();
    await stage.locator(".home-solution-slider__arrow").last().click();
    await expect(dots.first()).toHaveAttribute("aria-current", "true");
    await page.mouse.move(1, 100);
    await page.evaluate(() => (document.activeElement as HTMLElement)?.blur());
    await expect(root).toHaveAttribute("data-autoplay-state", "playing");
    await position(stage, -500);
    await expect(stage).not.toBeInViewport();
    await expect(root).toHaveAttribute("data-autoplay-state", "paused");
    await position(stage, 180);
    await expect(stage).toBeInViewport({ ratio: 0.2 });
    await expect(root).toHaveAttribute("data-autoplay-state", "playing");
  });
}
