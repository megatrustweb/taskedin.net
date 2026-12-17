import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

import { publicBlockingAxeViolations } from "../../apps/public-website/src/testing/public-accessibility-policy";

import {
  expectNoHorizontalOverflow,
  expectPublicFeaturesSectionOrder,
  openPublicFeatures,
  publicFeaturesLanguages
} from "./helpers/public-features";

for (const language of publicFeaturesLanguages) {
  for (const width of [390, 1440] as const) {
    test(`${language} Features at ${width}px is axe-clean and semantically ordered`, async ({
      page
    }) => {
      await openPublicFeatures(page, language, width);
      await expect(page.getByRole("banner")).toHaveCount(1);
      await expect(page.getByRole("main")).toHaveCount(1);
      await expect(page.getByRole("contentinfo")).toHaveCount(1);
      await expectPublicFeaturesSectionOrder(page);
      await expect(page.locator("main h1")).toHaveCount(1);
      await expect(page.locator(".features-card__title")).toHaveCount(12);
      await expect(page.locator(".features-filter__chips")).toHaveAttribute("role", "group");
      await expectNoHorizontalOverflow(page);

      const result = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      expect(publicBlockingAxeViolations(result.violations)).toEqual([]);
    });
  }
}
