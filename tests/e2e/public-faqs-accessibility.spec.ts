import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

import { publicBlockingAxeViolations } from "../../apps/public-website/src/testing/public-accessibility-policy";

import {
  expectNoHorizontalOverflow,
  expectPublicFaqsSectionOrder,
  expectPublishedFaqs,
  openPublicFaqs,
  publicFaqsLanguages
} from "./helpers/public-faqs";

for (const language of publicFaqsLanguages) {
  for (const width of [390, 1440] as const) {
    test(`${language} FAQs at ${width}px are axe-clean and semantically ordered`, async ({
      page
    }) => {
      await openPublicFaqs(page, language, width);
      await expect(page.getByRole("banner")).toHaveCount(1);
      await expect(page.getByRole("main")).toHaveCount(1);
      await expect(page.getByRole("contentinfo")).toHaveCount(1);
      await expect(page.locator("main h1")).toHaveCount(1);
      await expect(page.locator(".faqs-directory__categories")).toHaveAttribute("role", "group");
      await expectPublishedFaqs(page, language);
      const pairs = await page.locator(".faqs-directory-item").evaluateAll((items) =>
        items.map((item) => {
          const button = item.querySelector("h3 button");
          const answer = item.querySelector('[role="region"]');
          return Boolean(
            button?.id &&
            answer?.id &&
            button.getAttribute("aria-controls") === answer.id &&
            answer.getAttribute("aria-labelledby") === button.id
          );
        })
      );
      expect(pairs.every(Boolean)).toBe(true);
      await expectPublicFaqsSectionOrder(page);
      await expectNoHorizontalOverflow(page);

      const result = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      expect(publicBlockingAxeViolations(result.violations)).toEqual([]);
    });
  }
}
