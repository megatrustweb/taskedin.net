import { expect, test, type Locator, type Page } from "@playwright/test";

import { openPublicHome, publicHomeLanguages } from "./helpers/public-home";

async function position(target: Locator, top: number) {
  await target.evaluate((node, y) => {
    window.scrollBy({ top: node.getBoundingClientRect().top - y, behavior: "instant" });
  }, top);
}

async function approachShowcase(page: Page) {
  // Pricing and Solutions replace their reserved heights as they approach the viewport.
  // Let that happen before measuring the phone, while the showcase is still below the fold.
  const tabs = page.locator(".home-tabs__list");
  await expect(async () => {
    await tabs.scrollIntoViewIfNeeded();
    await expect(tabs).toBeInViewport({ timeout: 1000 });
  }).toPass({ timeout: 7500 });
  await expect(page.locator(".home-tabs__indicator")).toHaveAttribute("data-ready", "true");
}

for (const language of publicHomeLanguages) {
  test(`${language} mobile showcase reveals the phone and QR independently on scroll`, async ({
    page
  }) => {
    await openPublicHome(page, language, 390, 740);
    const panel = page.locator(".home-mobile-showcase");
    const phone = panel.locator(".home-app-layout__media");
    const qr = panel.locator(".download-qr");
    await approachShowcase(page);
    await expect(phone).not.toBeInViewport();
    await expect(phone).toHaveAttribute("data-showcase-reveal", "waiting");
    await position(phone, 678);
    await expect(phone).toBeInViewport({ ratio: 0.04 });
    await expect(qr).not.toBeInViewport();
    await expect(phone).toHaveCSS("opacity", "1");
    await expect(qr).toHaveCSS("opacity", "0");
    await position(qr, 610);
    await expect(qr).toHaveCSS("opacity", "1");
    await position(qr, 330);
    await position(qr, 660);
    await expect(qr).toHaveAttribute("data-showcase-reveal", "visible");
    await expect(qr).toHaveCSS("opacity", "1");
    await position(phone, 960);
    await expect(qr).toHaveAttribute("data-showcase-reveal", "waiting");
    await panel.locator(".home-store-badges a").first().focus();
    await expect(panel.locator(".home-store-badges")).toHaveCSS("opacity", "1");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await expect(qr).toBeFocused();
    await expect(qr).toHaveCSS("opacity", "1");
    await expect(qr).toHaveAttribute("href", /\/app-download\/[^/]+$/);
    await expect(qr.locator("svg")).toHaveCSS("width", "128px");
  });

  test(`${language} mobile showcase keeps badges aligned and phone motion reversible`, async ({
    page
  }) => {
    await openPublicHome(page, language, 1440, 960);
    const panel = page.locator(".home-mobile-showcase");
    const phone = panel.locator("[data-interaction=magnetic-phone]");
    const links = panel.locator(".home-store-badges a");
    await approachShowcase(page);
    const badges = panel.locator(".home-store-badges");
    await expect(links).toHaveCount(2);
    await expect(async () => {
      await position(panel, 235);
      await expect(badges).toBeInViewport({ ratio: 1, timeout: 1000 });
      await expect(badges).toHaveCSS("opacity", "1", { timeout: 1500 });
      await expect(badges).toBeInViewport({ ratio: 1, timeout: 500 });
    }).toPass({ timeout: 10000 });
    const y = await links.first().evaluate((el) => el.getBoundingClientRect().top);
    await links.first().hover();
    await expect(links.first()).toHaveCSS("transform", "none");
    expect(await links.first().evaluate((el) => el.getBoundingClientRect().top)).toBeCloseTo(y, 0);
    await position(badges, 1040);
    await expect(badges).toHaveAttribute("data-showcase-reveal", "waiting");
    // A few visible pixels must be enough to finish the animation without
    // the transform moving the observed row back out of the viewport.
    await position(badges, 957);
    await expect(badges).toHaveAttribute("data-showcase-reveal", "visible");
    await expect(badges).toHaveCSS("opacity", "1");
    await position(panel, 235);
    const center = await panel.evaluate((node) => {
      const rect = node.closest(".home-section")!.getBoundingClientRect();
      return rect.top + rect.height / 2;
    });
    await page.mouse.move(1330, center - 80);
    await expect(phone).toHaveAttribute("data-magnetic-active", "true");
    await expect
      .poll(() => phone.evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m42))
      .toBeLessThan(-0.2);
    await page.mouse.wheel(0, 172);
    await expect
      .poll(() => phone.evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m42))
      .toBeGreaterThan(0);
    await phone.dispatchEvent("pointercancel", { pointerType: "mouse" });
    await expect(phone).not.toHaveAttribute("data-magnetic-active", "true");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(phone).toHaveCSS("transform", "none");
    for (const width of [360, 600, 840, 1024, 1200, 1728]) {
      await page.setViewportSize({ width, height: 960 });
      await position(panel, 210);
      await badges.scrollIntoViewIfNeeded();
      await expect(badges).toBeInViewport();
      await panel.evaluate(async () => {
        await new Promise(requestAnimationFrame);
        await new Promise(requestAnimationFrame);
      });
      const geometry = await panel.evaluate((node) => {
        const box = (selector: string) => node.querySelector(selector)!.getBoundingClientRect();
        const parent = node.getBoundingClientRect();
        const copy = box(".home-app-layout__copy");
        const heading = box("h2");
        const apple = box(".home-store-badges a:first-child");
        const google = box(".home-store-badges a:last-child");
        const phone = box(".home-app-layout__media img");
        return {
          clearance: Math.min(heading.top - parent.top, parent.bottom - google.bottom),
          overhang: parent.top - phone.top,
          aligned: Math.abs(
            document.dir === "rtl" ? copy.right - google.right : apple.left - copy.left
          ),
          sameRow: Math.abs(apple.top - google.top) < 1,
          overflow: document.documentElement.scrollWidth - innerWidth
        };
      });
      expect(geometry.overflow).toBe(0);
      expect(geometry.sameRow, `badge row at ${width}px`).toBe(true);
      expect(geometry.clearance).toBeGreaterThanOrEqual(20);
      expect(geometry.overhang).toBeGreaterThan(0);
      if (width >= 840) expect(geometry.aligned).toBeLessThanOrEqual(1);
    }
  });
}
