import { expect, test } from "@playwright/test";

import {
  expectBreakpointNavigation,
  expectNoHorizontalOverflow,
  expectOnboardingActionsSafe,
  expectPublicOnboardingSectionOrder,
  onboardingDirection,
  onboardingPath,
  openPublicOnboarding,
  publicOnboardingLanguages,
  publicOnboardingWidths
} from "./helpers/public-onboarding";

test.describe("responsive bilingual public Onboarding", () => {
  for (const language of publicOnboardingLanguages) {
    for (const width of publicOnboardingWidths) {
      test(`${language} at ${width}px keeps the Onboarding composition usable`, async ({
        page
      }) => {
        await openPublicOnboarding(page, language, width);
        await expect(page.locator("header.shell-header")).toBeVisible();
        await expect(page.locator("main.site-main")).toBeVisible();
        await expect(page.locator("footer.shell-footer")).toBeVisible();
        await expect(page.locator("main h1")).toHaveCount(1);
        await expectPublicOnboardingSectionOrder(page);
        await expect(page.locator(".onboarding-learning-path__steps li")).toHaveCount(5);
        await expect(page.locator(".onboarding-featured__card")).toHaveCount(1);
        await expect(page.locator(".onboarding-tutorial-card")).toHaveCount(8);
        await expect(page.locator(".onboarding-library__categories button")).toHaveCount(8);
        const countColumns = (selector: string) =>
          page
            .locator(selector)
            .evaluateAll(
              (nodes) =>
                nodes.filter(
                  (node) =>
                    Math.abs(
                      node.getBoundingClientRect().top - nodes[0]!.getBoundingClientRect().top
                    ) < 1
                ).length
            );
        await expect
          .poll(() => countColumns(".onboarding-learning-path__steps li"))
          .toBe(width < 840 ? 1 : width < 1200 ? 3 : 5);
        await expect
          .poll(() => countColumns(".onboarding-tutorial-card"))
          .toBe(width < 600 ? 1 : width < 1200 ? 2 : 4);
        await expectBreakpointNavigation(page, width);
        await expectOnboardingActionsSafe(page, language);
        await expectNoHorizontalOverflow(page);
      });
    }
  }
});

test("search and category filters combine and remain keyboard usable", async ({ page }) => {
  await openPublicOnboarding(page, "en", 1440);
  await expect(page.locator(".onboarding-library")).toHaveAttribute(
    "data-onboarding-enhanced",
    "true"
  );
  const searchTrigger = page.getByRole("button", { name: "Search tutorials" });
  await searchTrigger.focus();
  await page.keyboard.press("Enter");
  await page.getByRole("searchbox", { name: "Search tutorials" }).fill("permissions");
  await expect(page.locator(".onboarding-tutorial-card")).toHaveCount(1);
  await expect(page.locator(".onboarding-tutorial-card h3")).toHaveText(
    "Manage Roles and Permissions"
  );
  await page.getByRole("button", { name: "Close search" }).click();
  const tasks = page.getByRole("button", { name: "Tasks", exact: true });
  await tasks.click();
  await expect(tasks).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".onboarding-tutorial-card")).toHaveCount(2);
});

test("Arabic mobile search clears on Escape without resetting the category", async ({ page }) => {
  await openPublicOnboarding(page, "ar", 390);
  const trigger = page.locator(".onboarding-search__trigger");
  const tasks = page
    .locator(".onboarding-library__categories button")
    .filter({ hasText: /^المهام$/ });
  await tasks.click();
  await expect(page.locator(".onboarding-tutorial-card")).toHaveCount(2);
  await trigger.click();
  const input = page.getByRole("searchbox");
  await expect(input).toBeFocused();
  await input.fill("المتأخر");
  await expect(page.locator(".onboarding-tutorial-card")).toHaveCount(1);
  await input.press("Escape");
  await expect(trigger).toBeFocused();
  await expect(tasks).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".onboarding-tutorial-card")).toHaveCount(2);
});

test("combined filters expose the localized no-results state", async ({ page }) => {
  await openPublicOnboarding(page, "en", 1440);
  await expect(page.locator(".onboarding-library")).toHaveAttribute(
    "data-onboarding-enhanced",
    "true"
  );
  await page.getByRole("button", { name: "Search tutorials" }).click();
  await page.getByRole("searchbox", { name: "Search tutorials" }).fill("no such tutorial");
  await expect(page.locator(".onboarding-library__empty")).toHaveText(
    "No tutorials match this category or search."
  );
  await expect(page.locator(".onboarding-tutorial-card")).toHaveCount(0);
});

test("reduced motion keeps the complete Onboarding library visible", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openPublicOnboarding(page, "en", 1440);
  await expectPublicOnboardingSectionOrder(page);
  await expect(page.locator(".onboarding-tutorial-card")).toHaveCount(8);
  expect(
    await page
      .locator(".onboarding-section [data-motion-boundary]")
      .evaluateAll((nodes) =>
        nodes.every((node) => node.getAttribute("data-motion-enhanced") === "false")
      )
  ).toBe(true);
  await expectNoHorizontalOverflow(page);
});

for (const language of publicOnboardingLanguages) {
  test(`${language} Onboarding remains complete without JavaScript`, async ({
    baseURL,
    browser
  }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    try {
      const response = await page.goto(`${baseURL}${onboardingPath(language)}`, {
        waitUntil: "domcontentloaded"
      });
      expect(response?.ok()).toBe(true);
      await expect(page.locator("html")).toHaveAttribute("lang", language);
      await expect(page.locator("html")).toHaveAttribute("dir", onboardingDirection(language));
      await expectPublicOnboardingSectionOrder(page);
      await expect(page.locator(".onboarding-tutorial-card")).toHaveCount(8);
      await expect(page.locator(".onboarding-tutorial-card").first()).toBeVisible();
      await expect(page.locator(".onboarding-tutorial-card").last()).toBeVisible();
      await expect(page.locator(".onboarding-cta")).toBeVisible();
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
    await openPublicOnboarding(page, "en", 390, 500);
    await expectPublicOnboardingSectionOrder(page);
    await expectNoHorizontalOverflow(page);
  } finally {
    await context.close();
  }
});
