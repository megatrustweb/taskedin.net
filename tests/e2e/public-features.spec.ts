import { expect, test } from "@playwright/test";

import {
  expectBreakpointNavigation,
  expectFeatureActionsSafe,
  expectNoHorizontalOverflow,
  expectPublicFeaturesSectionOrder,
  featuresDirection,
  featuresPath,
  openPublicFeatures,
  publicFeaturesLanguages,
  publicFeaturesWidths
} from "./helpers/public-features";

test.describe("responsive bilingual public Features", () => {
  for (const language of publicFeaturesLanguages) {
    for (const width of publicFeaturesWidths) {
      test(`${language} at ${width}px keeps the Features composition usable`, async ({ page }) => {
        await openPublicFeatures(page, language, width);
        await expect(page.locator("header.shell-header")).toBeVisible();
        await expect(page.locator("main.site-main")).toBeVisible();
        await expect(page.locator("footer.shell-footer")).toBeVisible();
        await expect(page.locator("main h1")).toHaveCount(1);
        await expectPublicFeaturesSectionOrder(page);
        await expect(page.locator(".features-card")).toHaveCount(12);
        await expect(page.locator(".features-card:visible")).toHaveCount(12);
        await expect(page.locator(".features-card__category")).toHaveCount(12);
        const columns = width >= 1600 ? 4 : width >= 840 ? 3 : width >= 600 ? 2 : 1;
        expect(
          await page
            .locator(".features-card-grid")
            .evaluate((grid) => getComputedStyle(grid).gridTemplateColumns.split(" ").length)
        ).toBe(columns);
        await expect(page.locator(".features-filter__chip")).toHaveCount(8);
        await expectBreakpointNavigation(page, width);
        await expectFeatureActionsSafe(page, language);
        await expectNoHorizontalOverflow(page);
      });
    }
  }
});

test("category filters update the visible card set and remain keyboard usable", async ({
  page
}) => {
  await openPublicFeatures(page, "en", 1440);
  const taskManagement = page.getByRole("button", { name: "Task Management", exact: true });
  await taskManagement.focus();
  await page.keyboard.press("Enter");
  await expect(taskManagement).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".features-card")).toHaveCount(4);
  await expect(page.locator(".features-card__title")).toHaveText([
    "Task & Project Management",
    "Checklists & Recurring Work",
    "Goals & Responsibilities",
    "Time Tracking"
  ]);
  await page.getByRole("button", { name: "All", exact: true }).click();
  await expect(page.locator(".features-card")).toHaveCount(12);
});

for (const language of publicFeaturesLanguages) {
  test(`${language} search combines with category filters and can show all features`, async ({
    page
  }) => {
    await openPublicFeatures(page, language, 1440);
    const isArabic = language === "ar";
    await page
      .getByRole("link", { name: isArabic ? "استكشف المميزات" : "Explore features" })
      .click();
    await expect(page).toHaveURL(/#.+-heading$/);
    const search = page.getByRole("searchbox");
    const width = await page
      .locator(".features-card")
      .first()
      .evaluate((card) => card.clientWidth);
    await search.fill(isArabic ? "تتبع الوقت" : "TIME TRACKING");
    await expect(page.locator(".features-card__title")).toHaveText(
      isArabic ? "تتبع الوقت" : "Time Tracking"
    );
    expect(await page.locator(".features-card").evaluate((card) => card.clientWidth)).toBe(width);
    await page
      .getByRole("button", { name: isArabic ? "الاجتماعات" : "Meetings", exact: true })
      .click();
    await expect(page.locator(".features-card")).toHaveCount(0);
    await expect(page.locator(".features-filter__count")).toContainText(isArabic ? "٠" : "0");
    await page
      .getByRole("button", { name: isArabic ? "امسح البحث والفلاتر" : "Clear search and filters" })
      .click();
    await expect(search).toBeFocused();
    await expect(search).toHaveValue("");
    await expect(page.locator(".features-card:visible")).toHaveCount(12);
  });
}

test("reduced motion keeps the complete Features catalogue visible", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openPublicFeatures(page, "en", 1440);
  await expectPublicFeaturesSectionOrder(page);
  await expect(page.locator(".features-card")).toHaveCount(12);
  expect(
    await page
      .locator(".features-index-section [data-motion-boundary]")
      .evaluateAll((nodes) =>
        nodes.every((node) => node.getAttribute("data-motion-enhanced") === "false")
      )
  ).toBe(true);
  await expectNoHorizontalOverflow(page);
});

for (const language of publicFeaturesLanguages) {
  test(`${language} Features remains complete without JavaScript`, async ({ baseURL, browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    try {
      const response = await page.goto(`${baseURL}${featuresPath(language)}`, {
        waitUntil: "domcontentloaded"
      });
      expect(response?.ok()).toBe(true);
      await expect(page.locator("html")).toHaveAttribute("lang", language);
      await expect(page.locator("html")).toHaveAttribute("dir", featuresDirection(language));
      await expectPublicFeaturesSectionOrder(page);
      await expect(page.locator(".features-card")).toHaveCount(12);
      await expect(page.locator(".features-card").first()).toBeVisible();
      await expect(page.locator(".features-card").last()).toBeVisible();
      await expect(page.locator(".features-index-cta")).toBeVisible();
      await expect(page.locator("footer.shell-footer")).toBeVisible();
      await expectNoHorizontalOverflow(page);
    } finally {
      await context.close();
    }
  });
}

test("a 200% effective zoom viewport reflows without horizontal scrolling", async ({
  baseURL,
  browser
}) => {
  const context = await browser.newContext({
    baseURL,
    deviceScaleFactor: 2,
    viewport: { height: 500, width: 390 }
  });
  const page = await context.newPage();
  try {
    await openPublicFeatures(page, "en", 390, 500);
    await expectPublicFeaturesSectionOrder(page);
    await expectNoHorizontalOverflow(page);
  } finally {
    await context.close();
  }
});
