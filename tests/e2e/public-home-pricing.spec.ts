import { expect, test, type Locator } from "@playwright/test";

import { expectUnframedCardIcon } from "./helpers/card-icon";
import { openPublicHome, publicHomeLanguages } from "./helpers/public-home";
import { expectPlanGrid, openPublicPricing, settlePricingControl } from "./helpers/public-pricing";

async function positionCard(card: Locator, top: number) {
  await card.evaluate((node, y) => {
    window.scrollBy({ top: node.getBoundingClientRect().top - y, behavior: "instant" });
  }, top);
}

// The deferred Home grid replaces its server markup on hydration. Wait for
// the live cards before changing the fixture's size in the browser.
async function waitForHomeGrid(cards: Locator) {
  await cards.first().scrollIntoViewIfNeeded();
  await expect(cards.first()).toHaveAttribute("data-pricing-reveal", "visible");
}

for (const language of publicHomeLanguages) {
  for (const [surface, open, selector] of [
    ["Home", openPublicHome, ".home-pricing__card"],
    ["Pricing", openPublicPricing, ".pricing-plan-card"]
  ] as const) {
    test(`${language} ${surface} keeps short plan lists centered and bounded`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await open(page, language, 1728);
      const cards = page.locator(selector);
      if (surface === "Home") await waitForHomeGrid(cards);
      // The renderer tests verify CMS selection. Exercise the real layout overrides without a CMS write.
      for (const count of [2, 1]) {
        await cards.evaluateAll(
          (nodes, keep) => nodes.slice(keep).forEach((node) => node.remove()),
          count
        );
        const sizes = await cards.evaluateAll((nodes) => {
          const grid = nodes[0]!.parentElement!.getBoundingClientRect();
          const boxes = nodes.map((node) => node.getBoundingClientRect());
          return {
            widths: boxes.map((box) => box.width),
            left: Math.min(...boxes.map((box) => box.left)) - grid.left,
            right: grid.right - Math.max(...boxes.map((box) => box.right))
          };
        });
        expect(sizes.widths).toHaveLength(count);
        expect(Math.abs(sizes.left - sizes.right)).toBeLessThan(1);
        for (const width of sizes.widths) {
          expect(width).toBeGreaterThan(0);
          expect(width).toBeLessThanOrEqual(464);
        }
      }
    });

    test(`${language} ${surface} fits five pricing cards in one row at the large breakpoint`, async ({
      page
    }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await open(page, language, 1199);
      const cards = page.locator(selector);
      if (surface === "Home") await waitForHomeGrid(cards);
      // Exercise five tracks even with the smaller seed catalogue, without changing CMS data.
      await cards.evaluateAll((items) => {
        for (let i = items.length; i < 5; i++) {
          items[0]!.parentElement!.append(items[0]!.cloneNode(true));
        }
      });
      await expect(cards).toHaveCount(5);
      for (const width of [1199, 1200, 1600]) {
        await page.setViewportSize({ width, height: 1000 });
        // Wait for layout and staggered entrance transforms to settle after each resize.
        await expect(async () => {
          await expect(cards).toHaveCount(5);
          await expectPlanGrid(cards, width);
        }).toPass({ timeout: 5000 });
      }
    });

    test(`${language} ${surface} plan glow follows the nearest edge and fades on exit`, async ({
      page
    }) => {
      await open(page, language, 1440, 1000);
      const cards = page.locator(selector);
      await settlePricingControl(cards.first().locator("h3"));
      await positionCard(cards.first(), 120);
      await expect(cards.first()).toHaveCSS("opacity", "1");
      for (const card of await cards.all()) {
        const rim = () =>
          card.evaluate((node) => {
            const style = getComputedStyle(node, "::after");
            return {
              opacity: Number(style.opacity),
              x: parseFloat(style.getPropertyValue("--plan-point"))
            };
          });
        if (
          !(await card.evaluate(
            (node) => node.getBoundingClientRect().top + 220 < window.innerHeight
          ))
        ) {
          await positionCard(card, 120);
          await expect(card).toHaveCSS("opacity", "1");
        }
        const bounds = await card.boundingBox();
        const { width, x, y } = bounds!;
        await page.mouse.move(x + 6, y + 220);
        await expect.poll(async () => (await rim()).opacity).toBeGreaterThan(0.9);
        expect((await rim()).x).toBeLessThan(8);
        // The Explore Features effect reaches half strength at 78px.
        await page.mouse.move(x + 78, y + 220);
        await expect.poll(async () => (await rim()).opacity).toBeCloseTo(0.5, 1);
        await page.mouse.move(x + width / 2, y + 220);
        // On narrow cards the centre can still fall within 156px of both edges.
        const centreOpacity = Math.max(0, 1 - width / 2 / 156);
        await expect.poll(async () => (await rim()).opacity).toBeCloseTo(centreOpacity, 2);
        await page.mouse.move(x + width - 6, y + 220);
        await expect.poll(async () => (await rim()).opacity).toBeGreaterThan(0.9);
        expect((await rim()).x).toBeGreaterThan(width - 8);
        await page.mouse.move(1, y + 220);
        await expect.poll(async () => (await rim()).opacity).toBe(0);
        expect(await card.boundingBox()).toEqual(bounds);
      }
      await page.emulateMedia({ reducedMotion: "reduce" });
      await cards.first().hover({ position: { x: 6, y: 220 } });
      await expect
        .poll(() => cards.first().evaluate((node) => getComputedStyle(node, "::after").content))
        .toBe("none");
    });
  }

  test(`${language} Home pricing moves the illustration without moving the card`, async ({
    page
  }) => {
    await openPublicHome(page, language, 1440, 900);
    const card = page.locator(".home-pricing__card").first();
    const art = card.locator(".home-pricing__layers");
    await positionCard(card, 120);
    await expect(card).toHaveCSS("opacity", "1");
    await card.hover({ position: { x: 45, y: 100 } });
    const horizontal = () =>
      art.evaluate((node) => Number.parseFloat(getComputedStyle(node).translate));
    await expect.poll(horizontal).toBeLessThan(0);
    const before = await card.boundingBox();
    await card.hover({ position: { x: before!.width - 45, y: 100 } });
    await expect.poll(horizontal).toBeGreaterThan(0);
    expect(await card.boundingBox()).toEqual(before);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(art).toHaveCSS("translate", "none");
    await expect
      .poll(() => art.evaluate((node) => getComputedStyle(node, "::before").animationName))
      .toBe("none");
  });

  test(`${language} Home pricing shows module names on hover and keyboard focus without motion`, async ({
    page
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openPublicHome(page, language, 390);
    const groups = page.locator(".home-pricing__modules");
    test.skip((await groups.count()) === 0, "No modules in this composition");
    const name = language === "ar" ? "الوحدات المشمولة" : "Included modules";
    await expect(groups.first()).toHaveAccessibleName(name);
    await expect(groups.first().getByRole("heading", { name, level: 4 })).toBeVisible();
    const item = groups.first().locator(".home-pricing__module").first();
    const trigger = item.locator(":is(button, a)");
    const hint = item.locator('[role="tooltip"]');
    await expectUnframedCardIcon(trigger);
    await expect(trigger).toHaveText("");
    await expect(hint).toBeHidden();
    await trigger.hover();
    await expect(hint).toBeVisible();
    await expect(hint.locator("span").first()).toHaveText(
      (await trigger.getAttribute("aria-label"))!
    );
    // The shell applies a 1ms transition globally in reduced-motion mode.
    await expect(hint).toHaveCSS("transition-duration", "0.001s");
    await expect(hint).toHaveCSS("translate", "none");
    await expect(trigger).toHaveCSS("transform", "none");
    await hint.hover();
    await expect(hint).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(hint).toBeHidden();
    await page.mouse.move(1, 1);
    await page.keyboard.press("Tab");
    await trigger.focus();
    await expect(hint).toBeVisible();
    await expect(trigger).toHaveAttribute("aria-describedby", (await hint.getAttribute("id"))!);
    await page.keyboard.press("Escape");
    await expect(hint).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test(`${language} Home reveals stacked pricing cards on entry and keeps them visible on reversal`, async ({
    page
  }) => {
    await openPublicHome(page, language, 390, 740);
    const grid = page.locator(".home-pricing__grid");
    const cards = grid.locator(".home-pricing__card");
    const first = cards.first();
    const second = cards.nth(1);
    // Let skipped sections above the grid resolve their intrinsic sizes before
    // the measured entry. The first card must still be below the viewport.
    await expect(async () => {
      await positionCard(first, 940);
      const top = await first.evaluate(async (node) => {
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
        );
        return node.getBoundingClientRect().top;
      });
      expect(Math.abs(top - 940)).toBeLessThanOrEqual(1);
    }).toPass({ timeout: 10000 });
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
    await expect(first).toBeInViewport();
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
    await expect(page.locator(".shell-scroll-top")).toHaveAttribute("data-visible", "true");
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
    // A priced plan can have an unconfigured primary destination in one locale.
    const focusTarget = cards.last().locator("a[href]:visible, button:enabled:visible").last();
    await focusTarget.focus();
    await expect(focusTarget).toBeFocused();
    await expect(cards.last()).toHaveCSS("opacity", "1");
  });

  for (const width of [390, 1440]) {
    test(`${language} Home pricing quote keeps the page still and the close control reachable at ${width}px`, async ({
      page
    }) => {
      await openPublicHome(page, language, width, 610);
      const quotes = page.locator('.home-pricing__card[data-pricing-type="REQUEST_QUOTE"]');
      test.skip((await quotes.count()) === 0, "No quote plan in this composition");
      const popular = page.locator(
        '.home-pricing__card[data-highlighted="true"][data-pricing-type="REQUEST_QUOTE"]'
      );
      const card = (await popular.count()) ? popular : quotes.first();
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
