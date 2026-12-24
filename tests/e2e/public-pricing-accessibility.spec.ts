import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { publicBlockingAxeViolations } from "../../apps/public-website/src/testing/public-accessibility-policy";

import {
  expectNoHorizontalOverflow,
  expectPlanModes,
  expectPublicPricingSectionOrder,
  openPublicPricing,
  publicPricingLanguages
} from "./helpers/public-pricing";

async function expectHeadingHierarchy(page: Page) {
  const levels = await page
    .locator("main h1, main h2, main h3, main h4")
    .evaluateAll((headings) =>
      headings
        .filter((heading) => getComputedStyle(heading).display !== "none")
        .map((heading) => Number(heading.tagName.slice(1)))
    );
  expect(levels[0]).toBe(1);
  expect(levels.filter((level) => level === 1)).toHaveLength(1);
  for (let index = 1; index < levels.length; index += 1) {
    expect(levels[index]!).toBeLessThanOrEqual(levels[index - 1]! + 1);
  }
}

for (const language of publicPricingLanguages) {
  for (const width of [390, 1440] as const) {
    test(`${language} Pricing at ${width}px is axe-clean and semantically ordered`, async ({
      page
    }) => {
      await openPublicPricing(page, language, width);
      await expect(page.getByRole("banner")).toHaveCount(1);
      await expect(page.getByRole("main")).toHaveCount(1);
      await expect(page.getByRole("contentinfo")).toHaveCount(1);
      await expectPublicPricingSectionOrder(page);
      await expectHeadingHierarchy(page);
      const { cards, quotes } = await expectPlanModes(page.locator(".pricing-plans-ui"));
      await expect(page.locator(".pricing-comparison__scroller")).toHaveAttribute("tabindex", "0");
      await expect(page.locator(".pricing-comparison__table thead th[scope='col']")).toHaveCount(
        (await cards.count()) + 1
      );
      await expect(page.locator(".pricing-comparison__group th[scope='colgroup']")).toHaveCount(3);
      await expectNoHorizontalOverflow(page);

      const result = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      expect(publicBlockingAxeViolations(result.violations)).toEqual([]);
      if (await quotes.count()) {
        await quotes.first().locator('button[aria-haspopup="dialog"]').click();
        await expect(page.locator("dialog[open] .contact-form")).toBeVisible();
        await page.getByRole("combobox").fill("EG");
        await expect(page.locator('[role="option"][data-country="EG"]')).toBeVisible();
        const dialogResult = await new AxeBuilder({ page })
          .include("dialog[open]")
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
          .analyze();
        expect(publicBlockingAxeViolations(dialogResult.violations)).toEqual([]);
      }
    });
  }
}
