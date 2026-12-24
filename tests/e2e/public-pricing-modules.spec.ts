import { expect, test } from "@playwright/test";

import { expectUnframedCardIcon } from "./helpers/card-icon";
import {
  expectedPlanRows,
  openPublicPricing,
  publicPricingLanguages,
  publishedPlanCount
} from "./helpers/public-pricing";

for (const language of publicPricingLanguages) {
  test(`${language} keeps plan titles aligned and readable at the first expanded width`, async ({
    page
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openPublicPricing(page, language, 840);
    const titles = await page.locator(".pricing-plan-card").evaluateAll((cards) =>
      cards.map((card) => {
        const title = card.querySelector("h3")!;
        const badge = card.querySelector(".pricing-plan-card__popular")?.getBoundingClientRect();
        const box = title.getBoundingClientRect();
        return {
          row: Math.round(card.getBoundingClientRect().top),
          top: Math.round(box.top - card.getBoundingClientRect().top),
          matchesText: getComputedStyle(title).color === getComputedStyle(card).color,
          overlaps:
            badge &&
            badge.bottom > box.top &&
            badge.top < box.bottom &&
            badge.right > box.left &&
            badge.left < box.right
        };
      })
    );
    const count = await publishedPlanCount(page, "pricing_plans");
    expect(titles).toHaveLength(count);
    const rows = [...new Set(titles.map(({ row }) => row))];
    expect(rows.map((y) => titles.filter(({ row }) => row === y).length)).toEqual(
      expectedPlanRows(count, 840)
    );
    expect(new Set(titles.map(({ top }) => top)).size).toBe(1);
    expect(titles.every(({ matchesText, overlaps }) => matchesText && !overlaps)).toBe(true);
  });

  for (const width of [390, 1440]) {
    test(`${language} aligns plan icons and labels comparison rows at ${width}px`, async ({
      page
    }) => {
      await openPublicPricing(page, language, width);
      const rows = page.locator('.pricing-comparison__table tbody th[scope="row"]');
      expect(await rows.count()).toBeGreaterThan(0);
      await expect(rows.locator(".pricing-comparison__icon :is(svg, img)")).toHaveCount(
        await rows.count()
      );
      const table = page.locator(".pricing-comparison__table");
      const actions = table.locator("tfoot td > .cms-link");
      await expect(actions).toHaveCount((await table.locator("thead th").count()) - 1);
      if ((await actions.count()) === 5) {
        const heights = await actions.evaluateAll((buttons) =>
          buttons.map((button) => Math.round(button.getBoundingClientRect().height))
        );
        expect(new Set(heights).size).toBe(1);
        expect(heights[0]).toBeGreaterThanOrEqual(44);
      }
      for (const label of await actions.locator(".cms-link__letter-swap").all()) {
        await label.scrollIntoViewIfNeeded();
        await expect(label).toBeVisible();
        // The hidden, rotated back face extends the animation's scroll bounds.
        // Measure the text on the visible face against its clipping container.
        const overflow = await label
          .locator(".cms-link__letter-face--front")
          .evaluate((front) => front.scrollWidth - front.parentElement!.clientWidth);
        expect(overflow).toBeLessThan(2);
      }

      const groups = page.locator(".pricing-plan-card [data-plan-modules]");
      for (const group of await groups.all()) {
        const heading = group.getByRole("heading", { level: 4 });
        await expect(heading).toBeVisible();
        await expect(group).toHaveAccessibleName((await heading.innerText()).trim());
        const button = group.locator(".home-pricing__module > :is(button, a)").first();
        await button.scrollIntoViewIfNeeded();
        await expectUnframedCardIcon(button);
        const offset = await group.evaluate((element) => {
          const edge = getComputedStyle(element).direction === "rtl" ? "right" : "left";
          const first = element
            .querySelector(".home-pricing__module > :is(button, a)")!
            .getBoundingClientRect();
          return Math.abs(first[edge] - element.getBoundingClientRect()[edge]);
        });
        expect(offset).toBeLessThan(1);
        await button.hover();
        const tooltip = group.getByRole("tooltip");
        await expect(tooltip).toBeVisible();
        await expect(tooltip.locator("span").first()).toHaveText(
          (await button.getAttribute("aria-label"))!
        );
        await page.keyboard.press("Escape");
        await expect(tooltip).toBeHidden();
      }
    });
  }
}
