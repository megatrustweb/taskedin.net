import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

import { publicBlockingAxeViolations } from "../../apps/public-website/src/testing/public-accessibility-policy";

import {
  blogsPath,
  expectNoHorizontalOverflow,
  expectPublicBlogsSectionOrder,
  openPublicBlogs,
  publicBlogsLanguages
} from "./helpers/public-blogs";

for (const language of publicBlogsLanguages) {
  test(`${language} article guide passes accessibility checks`, async ({ page }) => {
    await page.goto(`${blogsPath(language)}/local-validation-readiness`, {
      waitUntil: "domcontentloaded"
    });
    await expect(page.locator("main .article-hero h1")).toBeVisible();
    await expect(page.getByRole("article")).toBeVisible();
    await expect(page.getByRole("contentinfo")).toHaveCount(1);
    const result = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(publicBlockingAxeViolations(result.violations)).toEqual([]);
  });
  for (const width of [390, 1440] as const) {
    test(`${language} Blogs at ${width}px is axe-clean and semantically ordered`, async ({
      page
    }) => {
      await openPublicBlogs(page, language, width);
      await expect(page.getByRole("banner")).toHaveCount(1);
      await expect(page.getByRole("main")).toHaveCount(1);
      await expect(page.getByRole("contentinfo")).toHaveCount(1);
      await expect(page.locator("main h1")).toHaveCount(1);
      await expectPublicBlogsSectionOrder(page);
      await expectNoHorizontalOverflow(page);
      const result = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      expect(publicBlockingAxeViolations(result.violations)).toEqual([]);
    });
  }
}
