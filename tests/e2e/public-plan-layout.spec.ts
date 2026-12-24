import { expect, test } from "@playwright/test";

import { openPublicHome, publicHomeLanguages } from "./helpers/public-home";
import { openPublicPricing } from "./helpers/public-pricing";

for (const language of publicHomeLanguages) {
  test(`${language} Plan Offers remembers the first tap while the grid script is in flight`, async ({
    page
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openPublicHome(page, language, 390, 840);
    const billing = page.locator(".home-pricing__billing");
    const current = await billing.getAttribute("data-period");
    const target = current === "yearly" ? "monthly" : "yearly";
    const grid = page.locator(".home-pricing__grid");
    let resume!: () => void;
    const pending = new Promise<void>((resolve) => {
      resume = resolve;
    });
    // Hold the lazy chunks after the shell is interactive, then jump straight
    // to the block, as on a slow connection or with a restored scroll position.
    await page.route(/\/_next\/static\/chunks\/.*\.js(?:\?.*)?$/, async (route) => {
      await pending;
      await route.continue();
    });
    try {
      await billing.evaluate((el) => el.scrollIntoView({ behavior: "instant", block: "center" }));
      await billing.locator('button[aria-pressed="false"]').click();
      await expect(billing).toHaveAttribute("data-period", target);
      await expect(grid.locator("article").first()).toBeVisible();
    } finally {
      resume();
    }
    await expect(grid).toHaveAttribute("data-billing-period", target);
    await expect(billing).toHaveAttribute("data-period", target);
  });

  test(`${language} compact Plan Offers pins its title and live billing switch only within the block`, async ({
    page
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openPublicHome(page, language, 390, 840);
    const section = page.locator(".home-pricing");
    const title = section.locator(".cms-section-heading h2");
    const billing = section.locator(".home-pricing__billing");
    const card = section.locator(".home-pricing__card").first();
    await card.scrollIntoViewIfNeeded();
    await expect(title).toHaveCSS("position", "sticky");
    await expect(billing).toHaveCSS("position", "sticky");
    const halo = () => title.evaluate((node) => Number(getComputedStyle(node, "::before").opacity));
    await section.evaluate((node) => node.scrollIntoView({ block: "center", behavior: "instant" }));
    await title.evaluate((node) =>
      node.closest(".home-pricing")!.scrollIntoView({ block: "start", behavior: "instant" })
    );
    await page.evaluate(() => window.scrollBy({ top: -160, behavior: "instant" }));
    await expect.poll(halo).toBe(0);
    await expect(title).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    for (const offset of [280, 130]) {
      await card.evaluate((node, y) => {
        window.scrollBy({ top: node.getBoundingClientRect().top + y, behavior: "instant" });
      }, offset);
      await expect.poll(halo).toBe(1);
      await expect(async () => {
        const nav = await page.locator(".shell-header").boundingBox();
        const heading = await title.boundingBox();
        const toggle = await billing.boundingBox();
        const navBottom = Math.max(0, nav!.y + nav!.height);
        expect(heading!.y).toBeGreaterThanOrEqual(navBottom - 1);
        expect(heading!.y).toBeLessThan(navBottom + 18);
        expect(toggle!.y).toBeGreaterThanOrEqual(heading!.y + heading!.height);
        expect(toggle!.y).toBeLessThan(heading!.y + heading!.height + 20);
      }).toPass({ timeout: 5000 });
      const next = billing.locator('button[aria-pressed="false"]');
      const label = await next.textContent();
      await next.click();
      await expect(billing.locator('button[aria-pressed="true"]')).toHaveText(label!);
    }
    await section.evaluate((node) =>
      window.scrollBy({ top: node.getBoundingClientRect().bottom + 64, behavior: "instant" })
    );
    await expect(title).not.toBeInViewport();
    await expect(billing).not.toBeInViewport();
    await page.setViewportSize({ width: 720, height: 840 });
    await expect(title).not.toHaveCSS("position", "sticky");
    await expect(billing).not.toHaveCSS("position", "sticky");
  });

  for (const [surface, open, selector] of [
    ["Home", openPublicHome, ".home-pricing__card"],
    ["Pricing", openPublicPricing, ".pricing-plan-card"]
  ] as const) {
    test(`${language} ${surface} keeps different module rows aligned above the plan action`, async ({
      page
    }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await open(page, language, 1440);
      const cards = page.locator(selector);
      await cards.first().scrollIntoViewIfNeeded();
      await expect(cards.first()).toHaveCSS("opacity", "1");
      const metrics = await cards.evaluateAll((items) => {
        // Vary the local DOM only. The catalogue in the shared database stays unchanged.
        const first = items.find((item) =>
          item.querySelector("[data-plan-modules] .home-pricing__module")
        );
        if (!first) throw new Error("Expected a plan with a module");
        const grid = first.parentElement!;
        grid.replaceChildren(...Array.from({ length: 4 }, () => first.cloneNode(true)));
        const rows = [...grid.querySelectorAll("[data-plan-modules] > div")];
        const icon = rows[0]!.children[0]!;
        rows[0]!.replaceChildren(icon);
        rows[1]!.replaceChildren(...Array.from({ length: 12 }, () => icon.cloneNode(true)));
        const slots = [
          ...grid.querySelectorAll(
            '.home-pricing__price[data-active="true"],.home-pricing__quote-slot > [data-quote-summary]'
          )
        ];
        if (slots.length) {
          const extra = document.createElement("span");
          extra.style.blockSize = "80px";
          extra.style.flexBasis = "100%";
          slots[1]!.append(extra);
        }
        return {
          bottoms: rows.slice(0, 2).map((row) => row.getBoundingClientRect().bottom),
          heights: rows.slice(0, 2).map((row) => row.getBoundingClientRect().height),
          prices: slots.slice(0, 2).map((slot) => slot.getBoundingClientRect().height)
        };
      });
      expect(metrics.heights[1]!).toBeGreaterThan(metrics.heights[0]!);
      expect(Math.abs(metrics.bottoms[1]! - metrics.bottoms[0]!)).toBeLessThan(1);
      if (metrics.prices.length) expect(metrics.prices[1]!).toBeGreaterThan(metrics.prices[0]!);
    });
  }
}
