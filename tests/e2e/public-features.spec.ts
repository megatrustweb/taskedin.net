import { expect, test } from "@playwright/test";
import { parseManagedRotatingText } from "../../packages/shared-types-validation/src/managed-rotating-text";
import { asObject, configText } from "../../apps/public-website/src/lib/i18n";
import { expectUnframedCardIcon } from "./helpers/card-icon";
import { publishedIndexPath, publishedPage } from "./helpers/published-page";

import {
  expectBreakpointNavigation,
  expectFeatureActionsSafe,
  expectNoHorizontalOverflow,
  expectPublicFeaturesSectionOrder,
  featuresDirection,
  openPublicFeatures,
  publishedDirectory,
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
        await expect(page.locator(".features-index-hero__breadcrumb a")).toBeVisible();
        expect(
          await page
            .locator(".features-index-hero .cms-section-heading__eyebrow")
            .evaluate((el) => getComputedStyle(el, "::before").backgroundImage)
        ).toContain("/brand/taskedin-favicon.png");
        const published = await expectPublicFeaturesSectionOrder(page);
        const hero = published.page.widgets?.find(
          (widget) => widget.widgetDefinition?.key === "inner_hero"
        );
        const title = configText(
          asObject(language === "ar" ? hero?.contentAr : hero?.contentEn),
          "title"
        );
        expect(title).not.toBe("");
        // A CMS author can replace any rotating phrase with static text.
        const parsed = parseManagedRotatingText(title);
        await expect(page.locator(".features-index-hero .cms-managed-text__rotation")).toHaveCount(
          parsed.segments.filter((segment) => segment.kind === "rotation").length
        );
        if (!parsed.hasRotation)
          await expect(page.locator("main h1")).toHaveText(
            parsed.segments
              .map((segment) => (segment.kind === "static" ? segment.text : ""))
              .join("")
          );
        await expect(
          page.locator(".features-card__heading > .features-card__icon + .features-card__title")
        ).toHaveCount(12);
        await expectUnframedCardIcon(page.locator(".features-card__icon").first());
        await expect(page.locator(".features-index-cta .cms-section-heading")).toHaveCSS(
          "text-align",
          "center"
        );
        await expect(page.locator(".features-card")).toHaveCount(12);
        expect(
          await page
            .locator(".features-card__action")
            .evaluateAll((actions) => actions.map((action) => getComputedStyle(action).alignSelf))
        ).toEqual(Array(12).fill("flex-end"));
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
        await expectFeatureActionsSafe(page, published);
        await expectNoHorizontalOverflow(page);
      });
    }
  }
});

test("category filters update the visible card set and remain keyboard usable", async ({
  page
}) => {
  await openPublicFeatures(page, "en", 1440);
  const directory = await publishedDirectory(page);
  const category = directory.find(({ page }) => page.slugEn === "time-tracking")?.category;
  if (!category) throw new Error("Missing time tracking category");
  const expected = directory
    .filter((feature) => feature.category?.id === category.id)
    .map((feature) => feature.nameEn || feature.page.titleEn);
  expect(expected.length).toBeGreaterThan(0);
  expect(expected.length).toBeLessThan(directory.length);
  const categoryButton = page.getByRole("button", { name: category.nameEn, exact: true });
  await categoryButton.focus();
  await page.keyboard.press("Enter");
  await expect(categoryButton).toHaveAttribute("aria-pressed", "true");
  await expect(categoryButton).toBeFocused();
  await expect(page.locator(".features-card")).toHaveCount(expected.length);
  await expect(page.locator(".features-card:visible")).toHaveCount(expected.length);
  await expect(page.locator(".features-card__title")).toHaveText(expected);
  await expect(page.locator(".features-filter__count")).toHaveText(
    `${expected.length} ${expected.length === 1 ? "feature" : "features"}`
  );
  const listing = (await publishedPage(page)).page.widgets?.find(
    (widget) => widget.widgetDefinition?.key === "feature_listing"
  );
  const all = configText(asObject(listing?.contentEn), "allLabel") || "All";
  const reset = page.getByRole("button", { name: all, exact: true });
  await reset.click();
  await expect(reset).toHaveAttribute("aria-pressed", "true");
  await expect(categoryButton).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator(".features-card")).toHaveCount(12);
});

for (const language of publicFeaturesLanguages) {
  test(`${language} search combines with category filters and can show all features`, async ({
    page
  }) => {
    await openPublicFeatures(page, language, 1440);
    const isArabic = language === "ar";
    const directory = await publishedDirectory(page);
    const time = directory.find(({ page }) => page.slugEn === "time-tracking");
    const meetings = directory.find(({ page }) => page.slugEn === "meetings-decisions")?.category;
    if (!time || !meetings) throw new Error("Missing search fixtures");
    const title = isArabic ? time.nameAr || time.page.titleAr : time.nameEn || time.page.titleEn;
    await page
      .getByRole("link", { name: isArabic ? "استكشف المميزات" : "Explore features" })
      .click();
    await expect(page).toHaveURL(/#.+-heading$/);
    const search = page.getByRole("searchbox");
    const width = await page
      .locator(".features-card")
      .first()
      .evaluate((card) => card.clientWidth);
    await search.fill(isArabic ? title.replace(/\p{M}/gu, "") : title.toUpperCase());
    await expect(page.locator(".features-card__title")).toHaveText(title);
    expect(await page.locator(".features-card").evaluate((card) => card.clientWidth)).toBe(width);
    await page
      .getByRole("button", { name: isArabic ? meetings.nameAr : meetings.nameEn, exact: true })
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
    const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
    const page = await context.newPage();
    try {
      const response = await page.goto(await publishedIndexPath(page, language, "features"), {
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
