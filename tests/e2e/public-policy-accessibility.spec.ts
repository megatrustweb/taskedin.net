import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

import { publicBlockingAxeViolations } from "../../apps/public-website/src/testing/public-accessibility-policy";

import {
  expectNoHorizontalOverflow,
  expectPublicPolicySectionOrder,
  openPublicPolicy,
  primaryPolicySlugs,
  publicPolicyLanguages
} from "./helpers/public-policy";

for (const slug of primaryPolicySlugs) {
  for (const language of publicPolicyLanguages) {
    for (const width of [390, 1440] as const) {
      test(`${slug} ${language} at ${width}px has no serious or critical axe violations`, async ({
        page
      }) => {
        await openPublicPolicy(page, language, slug, width);
        await expect(page.getByRole("banner")).toHaveCount(1);
        await expect(page.getByRole("main")).toHaveCount(1);
        await expect(page.getByRole("contentinfo")).toHaveCount(1);
        await expect(page.locator("main h1")).toHaveCount(1);
        await expectPublicPolicySectionOrder(page);
        await expectNoHorizontalOverflow(page);

        const result = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
          .analyze();
        expect(publicBlockingAxeViolations(result.violations)).toEqual([]);
      });
    }
  }
}
