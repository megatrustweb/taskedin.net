import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

import { publicBlockingAxeViolations } from "../../apps/public-website/src/testing/public-accessibility-policy";

import {
  expectNoHorizontalOverflow,
  expectPublicContactSectionOrder,
  openPublicContact,
  publicContactLanguages
} from "./helpers/public-contact";

for (const language of publicContactLanguages) {
  for (const width of [390, 1440] as const) {
    test(`${language} Contact at ${width}px is axe-clean and semantically ordered`, async ({
      page
    }) => {
      await openPublicContact(page, language, width);
      await expect(page.getByRole("banner")).toHaveCount(1);
      await expect(page.getByRole("main")).toHaveCount(1);
      await expect(page.getByRole("contentinfo")).toHaveCount(1);
      await expect(page.locator("main h1")).toHaveCount(1);
      await expect(page.locator('.contact-form input[name="fullName"]')).toHaveAttribute(
        "required",
        ""
      );
      await expect(page.locator('.contact-form select[name="country"]')).toHaveAttribute(
        "required",
        ""
      );
      await expectPublicContactSectionOrder(page);
      await expectNoHorizontalOverflow(page);

      const result = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      expect(publicBlockingAxeViolations(result.violations)).toEqual([]);
    });
  }
}
