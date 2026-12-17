import { expect, test } from "@playwright/test";

import {
  aboutDirection,
  aboutPath,
  expectAboutActionsSafe,
  expectAboutTitleScale,
  expectBreakpointNavigation,
  expectNoHorizontalOverflow,
  expectPublicAboutSectionOrder,
  expectStableMediaDimensions,
  openPublicAbout,
  publicAboutLanguages,
  publicAboutWidths
} from "./helpers/public-about";

test.describe("responsive bilingual public About", () => {
  for (const language of publicAboutLanguages) {
    for (const width of publicAboutWidths) {
      test(`${language} at ${width}px keeps the CMS composition usable`, async ({ page }) => {
        await openPublicAbout(page, language, width);

        await expect(page.locator("header.shell-header")).toBeVisible();
        await expect(page.locator("main.site-main")).toBeVisible();
        await expect(page.locator("footer.shell-footer")).toBeVisible();
        await expect(page.locator("main h1")).toHaveCount(1);
        await expectPublicAboutSectionOrder(page);
        await expectAboutTitleScale(page, width);
        await expectBreakpointNavigation(page, width);
        await expectAboutActionsSafe(page, language);
        await expectStableMediaDimensions(page);
        await expectNoHorizontalOverflow(page);
      });
    }
  }
});

test("origin timeline and collapsed capabilities remain keyboard usable", async ({ page }) => {
  await openPublicAbout(page, "en", 1440);

  const timeline = page.locator(".about-origin-timeline__rail");
  await expect(timeline.locator("li")).toHaveCount(9);
  await expect(timeline.locator(".about-origin-timeline__date")).toHaveCount(9);
  expect(
    await timeline
      .locator("li")
      .first()
      .evaluate((item) => getComputedStyle(item).transitionDuration)
  ).toBe("0s");
  await timeline.focus();
  await expect(timeline).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(timeline.locator('[data-about-timeline-marker="1"]')).toBeFocused();
  await expect(timeline.locator("li").nth(1)).toHaveAttribute("data-about-timeline-active", "true");

  const capabilities = page.locator('[data-widget-preset="aboutCapabilities"]');
  const cards = capabilities.locator(".home-feature-card");
  await expect(cards).toHaveCount(5);
  await cards.first().focus();
  await page.keyboard.press("ArrowRight");
  await expect(cards.nth(1)).toBeFocused();
  await expect(cards.nth(1)).toHaveAttribute("data-capability-state", "expanded");
});

test("the Arabic capability selector follows RTL arrows and keeps exactly one visible desktop panel", async ({
  page
}) => {
  await openPublicAbout(page, "ar", 1440);
  const cards = page.locator(".about-capability-card");
  await cards.first().focus();
  await page.keyboard.press("ArrowLeft");
  await expect(cards.nth(1)).toBeFocused();
  await expect(cards.nth(1).locator(".home-feature-card__expanded-panel")).toBeVisible();
  await expect(
    page.locator(".about-capability-card .home-feature-card__expanded-panel:visible")
  ).toHaveCount(1);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(
    page.locator(".about-capability-card .home-feature-card__expanded-panel:visible")
  ).toHaveCount(5);
});

test("all animated About blocks use the Home replay-on-scroll contract", async ({ page }) => {
  await openPublicAbout(page, "en", 1440);

  const sections = await page.locator("main .about-section").count();
  await expect(page.locator('.about-section [data-motion-replay="true"]')).toHaveCount(
    sections - 1
  );
  await expect(page.locator('.about-section [data-motion-staged="true"]')).toHaveCount(1);
  await expect(page.locator(".about-origin-timeline__shape")).toHaveCount(9);
  await expect(page.locator("[data-about-origin-timeline]")).toHaveAttribute(
    "data-motion-state",
    "prepared"
  );
});

test("origin timeline owns page scroll and releases the hidden header at its boundary", async ({
  page
}) => {
  await openPublicAbout(page, "en", 1440, 900);

  const timeline = page.locator("[data-about-origin-timeline]");
  await timeline.evaluate((element) => {
    window.scrollTo({ top: window.scrollY + element.getBoundingClientRect().top });
  });
  await expect(timeline).toHaveAttribute("data-about-timeline-state", "active");
  await expect(timeline).toHaveAttribute("data-motion-state", "revealed");
  await expect(page.locator("header.shell-header")).toHaveAttribute("data-scroll-state", "hidden");

  await timeline.evaluate((element) => {
    const bounds = element.getBoundingClientRect();
    window.scrollTo({
      top: window.scrollY + bounds.top + bounds.height - window.innerHeight
    });
  });
  await expect(timeline).toHaveAttribute("data-about-timeline-state", "after");
  await expect(page.locator("header.shell-header")).toHaveAttribute("data-scroll-state", "nav");
});

test("origin decoration stays pinned inside the sticky block and card elevation is unclipped", async ({
  page
}) => {
  await openPublicAbout(page, "en", 1440, 900);

  const timeline = page.locator("[data-about-origin-timeline]");
  const viewport = timeline.locator(".about-origin-timeline__viewport");
  const shapes = timeline.locator(".about-origin-timeline__shapes");
  const rail = timeline.locator(".about-origin-timeline__rail");
  await timeline.evaluate((element) => {
    window.scrollTo({ top: window.scrollY + element.getBoundingClientRect().top + 120 });
  });
  await expect(timeline).toHaveAttribute("data-about-timeline-state", "active");

  const before = await shapes.evaluate((element) => ({
    parentClass: element.parentElement?.className,
    top: element.getBoundingClientRect().top
  }));
  expect(before.parentClass).toBe("about-origin-timeline__viewport");
  expect(await viewport.evaluate((element) => getComputedStyle(element).position)).toBe("sticky");
  expect(await rail.evaluate((element) => getComputedStyle(element).overflow)).toBe("visible");

  await page.evaluate(() => window.scrollBy({ top: 480 }));
  await expect(timeline).toHaveAttribute("data-about-timeline-state", "active");
  const afterTop = await shapes.evaluate((element) => element.getBoundingClientRect().top);
  expect(Math.abs(afterTop - before.top)).toBeLessThanOrEqual(1);

  await rail.locator('[data-about-timeline-marker="3"]').click();
  await expect(rail.locator("li").nth(3)).toHaveAttribute("data-about-timeline-active", "true");
  await expectNoHorizontalOverflow(page);
});

test("reduced motion keeps all About content visible and disables enhancement motion", async ({
  page
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openPublicAbout(page, "en", 1440);

  await expectPublicAboutSectionOrder(page);
  await expect(
    page.locator('[data-widget-preset="aboutCapabilities"] .home-feature-card')
  ).toHaveCount(5);
  await expect(page.locator("#origin .about-origin-timeline__rail li")).toHaveCount(9);
  await expect(
    page.locator(".about-capability-card .home-feature-card__expanded-panel:visible")
  ).toHaveCount(5);
  await expect(page.locator("#origin .about-origin-timeline__rail article:visible")).toHaveCount(9);
  expect(
    await page
      .locator(".about-section [data-motion-boundary]")
      .evaluateAll((nodes) =>
        nodes.every((node) => node.getAttribute("data-motion-enhanced") === "false")
      )
  ).toBe(true);
  await expect(page.locator("[data-about-origin-timeline]")).toHaveAttribute(
    "data-motion-enhanced",
    "false"
  );
  await expectNoHorizontalOverflow(page);
});

for (const language of publicAboutLanguages) {
  test(`${language} About remains complete without JavaScript`, async ({ baseURL, browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    try {
      const response = await page.goto(`${baseURL}${aboutPath(language)}`, {
        waitUntil: "domcontentloaded"
      });
      expect(response?.ok()).toBe(true);
      await expect(page.locator("html")).toHaveAttribute("lang", language);
      await expect(page.locator("html")).toHaveAttribute("dir", aboutDirection(language));
      await expectPublicAboutSectionOrder(page);
      await expect(
        page.locator('[data-widget-preset="aboutCapabilities"] .home-feature-card')
      ).toHaveCount(5);
      await expect(page.locator("#origin .about-origin-timeline__rail li")).toHaveCount(9);
      await expect(
        page.locator(".about-capability-card .home-feature-card__expanded-panel:visible")
      ).toHaveCount(5);
      await expect(
        page.locator("#origin .about-origin-timeline__rail article:visible")
      ).toHaveCount(9);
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
    await openPublicAbout(page, "en", 390, 500);
    await expectPublicAboutSectionOrder(page);
    await expectNoHorizontalOverflow(page);
  } finally {
    await context.close();
  }
});
