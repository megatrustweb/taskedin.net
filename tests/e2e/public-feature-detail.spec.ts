import { expect, test } from "@playwright/test";

import {
  expectBreakpointNavigation,
  expectNoHorizontalOverflow,
  expectPublicFeatureDetailActionsSafe,
  expectPublicFeatureDetailCounts,
  expectPublicFeatureDetailHeroLayout,
  expectPublicFeatureDetailSectionOrder,
  featureExamples,
  openPublicFeatureDetail,
  publicFeatureDetailLanguages,
  publicFeatureDetailSlugs,
  publicFeatureDetailWidths
} from "./helpers/public-feature-detail";

test.describe("published bilingual Feature Detail catalogue", () => {
  for (const language of publicFeatureDetailLanguages) {
    for (const slug of publicFeatureDetailSlugs) {
      test(`${language}/${slug} keeps its blocks and actions on mobile and desktop`, async ({
        page
      }) => {
        const guide = await openPublicFeatureDetail(page, language, slug, 390);
        await expect(page.locator("header.shell-header")).toBeVisible();
        await expect(page.locator("main.site-main")).toBeVisible();
        await expect(page.locator("footer.shell-footer")).toBeVisible();
        await expectPublicFeatureDetailSectionOrder(page, guide);
        const heroImages = await expectPublicFeatureDetailCounts(page, guide);
        const widths = featureExamples.some((example) => slug === example)
          ? publicFeatureDetailWidths
          : [390, 1440];
        for (const width of widths) {
          await test.step(`${width}px`, async () => {
            await page.setViewportSize({ width, height: width < 600 ? 844 : 1_000 });
            await expectBreakpointNavigation(page, width);
            await expectPublicFeatureDetailHeroLayout(page, width, heroImages);
            await expectPublicFeatureDetailActionsSafe(page, language);
            await expectNoHorizontalOverflow(page);
            if (guide) {
              await expect(page.locator(".feature-guide .article-reading__rail")).toHaveCSS(
                "position",
                width >= 840 ? "sticky" : "static"
              );
            }
          });
        }
      });
    }
  }
});

for (const language of publicFeatureDetailLanguages) {
  for (const slug of featureExamples) {
    test(`${language}/${slug} has readable sections and keyboard access with reduced motion`, async ({
      page
    }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      const guide = await openPublicFeatureDetail(page, language, slug, 1440);
      await expectPublicFeatureDetailSectionOrder(page, guide);
      for (const section of await page.locator("main section.section-shell").all()) {
        await expect(section).toBeVisible();
      }
      if (guide) {
        const target = page.locator(".feature-guide .article-toc a").nth(1);
        const href = await target.getAttribute("href");
        await target.focus();
        await expect(target).toBeFocused();
        await page.keyboard.press("Enter");
        await expect.poll(() => new URL(page.url()).hash).toBe(href);
        await expect(target).toHaveAttribute("aria-current", "location");
        await expect(page.locator(".feature-guide :target")).toBeInViewport();
      } else {
        const first = page.locator(".feature-detail-related-card a").first();
        await first.focus();
        await page.keyboard.press("Tab");
        await expect(page.locator(".feature-detail-related-card a").nth(1)).toBeFocused();
      }
      await expectNoHorizontalOverflow(page);
    });

    test(`${language}/${slug} remains complete without JavaScript`, async ({
      baseURL,
      browser
    }) => {
      const context = await browser.newContext({
        baseURL,
        javaScriptEnabled: false
      });
      try {
        const page = await context.newPage();
        const guide = await openPublicFeatureDetail(page, language, slug, 390, 844);
        await expectPublicFeatureDetailSectionOrder(page, guide);
        await expectPublicFeatureDetailCounts(page, guide);
        for (const section of await page.locator("main section.section-shell").all()) {
          await expect(section).toBeVisible();
        }
        await expectNoHorizontalOverflow(page);
      } finally {
        await context.close();
      }
    });
  }
}

for (const slug of featureExamples) {
  test(`${slug} keeps the full page within the inline viewport at 200% zoom`, async ({ page }) => {
    const guide = await openPublicFeatureDetail(page, "en", slug, 780, 1_400);
    await page.locator("html").evaluate((element) => {
      element.style.setProperty("zoom", "2", "important");
    });
    await expect(page.locator("html")).toHaveCSS("zoom", "2");
    await expectPublicFeatureDetailSectionOrder(page, guide);
    await expectPublicFeatureDetailCounts(page, guide);
    await expectNoHorizontalOverflow(page);
  });
}
