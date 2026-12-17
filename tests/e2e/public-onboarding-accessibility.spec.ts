import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

import { publicBlockingAxeViolations } from "../../apps/public-website/src/testing/public-accessibility-policy";

import {
  expectNoHorizontalOverflow,
  expectPublicOnboardingSectionOrder,
  openPublicOnboarding,
  publicOnboardingLanguages
} from "./helpers/public-onboarding";

for (const language of publicOnboardingLanguages) {
  for (const width of [390, 1440] as const) {
    test(`${language} Onboarding at ${width}px is axe-clean and semantically ordered`, async ({
      page
    }) => {
      await openPublicOnboarding(page, language, width);
      await expect(page.getByRole("banner")).toHaveCount(1);
      await expect(page.getByRole("main")).toHaveCount(1);
      await expect(page.getByRole("contentinfo")).toHaveCount(1);
      await expect(page.locator("main h1")).toHaveCount(1);
      await expect(page.locator(".onboarding-learning-path__steps")).toHaveCount(1);
      await expect(page.locator(".onboarding-library__categories")).toHaveAttribute(
        "role",
        "group"
      );
      await expect(page.locator(".onboarding-tutorial-card h3")).toHaveCount(8);
      await expectPublicOnboardingSectionOrder(page);
      await expectNoHorizontalOverflow(page);

      const result = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      expect(publicBlockingAxeViolations(result.violations)).toEqual([]);
    });
  }
}
