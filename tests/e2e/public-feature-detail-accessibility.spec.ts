import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

import { publicBlockingAxeViolations } from "../../apps/public-website/src/testing/public-accessibility-policy";

import {
  expectNoHorizontalOverflow,
  expectPublicFeatureDetailCounts,
  expectPublicFeatureDetailSectionOrder,
  featureExamples,
  openPublicFeatureDetail,
  publicFeatureDetailLanguages
} from "./helpers/public-feature-detail";

for (const language of publicFeatureDetailLanguages) {
  for (const slug of featureExamples) {
    for (const width of [390, 1440] as const) {
      test(`${language}/${slug} at ${width}px is axe-clean and semantically ordered`, async ({
        baseURL,
        context,
        page
      }) => {
        await context.addCookies([
          {
            name: "taskedin.public.color-scheme.v1",
            value: "light",
            url: baseURL ?? "http://127.0.0.1:3100"
          }
        ]);
        const guide = await openPublicFeatureDetail(page, language, slug, width);
        await expect(page.getByRole("banner")).toHaveCount(1);
        await expect(page.getByRole("main")).toHaveCount(1);
        await expect(page.getByRole("contentinfo")).toHaveCount(1);
        await expectPublicFeatureDetailSectionOrder(page, guide);
        const heroImages = await expectPublicFeatureDetailCounts(page, guide);
        await expect(page.locator(".feature-detail-related-grid [role='listitem']")).toHaveCount(4);
        if (guide) {
          const toc = page.locator(".feature-guide nav.article-toc");
          await expect(toc).toHaveAccessibleName(/\S/);
          await expect(toc.locator("a[aria-current='location']")).toHaveCount(1);
          await expect(page.locator(".feature-guide article")).toHaveCount(1);
        } else {
          await expect(page.locator("main h2")).toHaveCount(6);
          await expect(page.locator(".feature-detail-process-list")).toHaveCount(1);
          await expect(page.locator(".feature-detail-problem-grid [role='listitem']")).toHaveCount(
            5
          );
          await expect(page.locator(".feature-detail-benefits-grid [role='listitem']")).toHaveCount(
            6
          );
          await expect(page.locator(".feature-detail-media-grid [role='listitem']")).toHaveCount(3);
        }
        const meaningfulImages = page.locator("main img[alt]:not([alt=''])");
        expect(await meaningfulImages.count()).toBeGreaterThanOrEqual((guide ? 1 : 3) + heroImages);
        const focusTarget = page
          .locator(guide ? ".feature-guide .article-toc a" : ".feature-detail-related-card a")
          .first();
        await focusTarget.focus();
        await expect(focusTarget).toBeFocused();
        expect(
          await focusTarget.evaluate((element) => getComputedStyle(element).outlineStyle)
        ).not.toBe("none");
        await expectNoHorizontalOverflow(page);

        const result = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
          .analyze();
        expect(publicBlockingAxeViolations(result.violations)).toEqual([]);
      });
    }
  }
}
