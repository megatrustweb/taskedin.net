import { expect, test } from "@playwright/test";
import { publishedIndexPath } from "./helpers/published-page";

import {
  aboutDirection,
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

const originalCard = '[role="listitem"] > .about-capability-card';

test("origin timeline and expanding capabilities remain keyboard usable", async ({ page }) => {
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
  await capabilities.scrollIntoViewIfNeeded();
  await expect(page.locator(".about-capabilities")).toHaveAttribute("data-loop", "true");
  const cards = capabilities.locator(originalCard + " summary");
  await expect(cards).toHaveCount(8);
  await cards.first().focus();
  await page.keyboard.press("ArrowRight");
  await expect(cards.nth(1)).toBeFocused();
  await expect(capabilities.locator(".about-capabilities__track")).toHaveAttribute(
    "data-active-index",
    "1"
  );
  await expect(capabilities.locator(originalCard + "[open] summary")).toHaveCount(1);
});

test("the Arabic capability selector follows RTL arrows and keeps exactly one visible desktop panel", async ({
  page
}) => {
  await openPublicAbout(page, "ar", 1440);
  const section = page.locator(".about-capabilities");
  await section.scrollIntoViewIfNeeded();
  await expect(section).toHaveAttribute("data-loop", "true");
  const cards = section.locator(originalCard + " summary");
  await cards.first().focus();
  await page.keyboard.press("ArrowLeft");
  await expect(cards.nth(1)).toBeFocused();
  await expect(
    page.locator(originalCard).nth(1).locator(".about-capability-card__panel")
  ).toBeVisible();
  await expect(page.locator(originalCard + "[open]")).toHaveCount(1);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator(originalCard + "[open]")).toHaveCount(1);
});

for (const language of publicAboutLanguages) {
  test(
    language + " expands the leading capability after autoplay, drag and wraparound",
    async ({ page }) => {
      const rtl = language === "ar";
      await openPublicAbout(page, language, rtl ? 390 : 1440);
      const section = page.locator(".about-capabilities");
      const track = section.locator(".about-capabilities__track");
      const cards = track.locator(originalCard);
      await section.scrollIntoViewIfNeeded();
      await page.mouse.move(2, 2);
      await expect(section).toHaveAttribute("data-loop", "true");
      await expect(section).toHaveAttribute("data-autoplay-state", "playing");
      await expect(track).toHaveCSS("scrollbar-width", "none");
      const expectLeading = async (index: number) => {
        await expect(track).toHaveAttribute("data-active-index", String(index), { timeout: 12000 });
        await expect(cards.nth(index)).toHaveAttribute("open", "");
        await expect
          .poll(() =>
            cards.nth(index).evaluate((card) => {
              const rail = card.closest(".about-capabilities__track")!;
              const bounds = rail.getBoundingClientRect(),
                box = card.getBoundingClientRect();
              const inset = parseFloat(getComputedStyle(rail).paddingInlineStart);
              const offset =
                getComputedStyle(rail).direction === "rtl"
                  ? bounds.right - box.right
                  : box.left - bounds.left;
              return Math.abs(offset - inset);
            })
          )
          .toBeLessThanOrEqual(1);
      };
      await expectLeading(0);
      // Upstream deferred sections can move the target while it enters the viewport.
      // Re-aim the pointer until the card actually owns the hover, without scrolling
      // the partially visible second card to the front on compact screens.
      await expect(async () => {
        const summary = cards.nth(1).locator("summary");
        const point = await summary.evaluate((node) => {
          const rail = node.closest(".about-capabilities__track")!.getBoundingClientRect();
          window.scrollBy({ top: rail.y + (rail.height - innerHeight) / 2, behavior: "instant" });
          const card = node.getBoundingClientRect();
          return {
            x: (Math.max(rail.left, card.left) + Math.min(rail.right, card.right)) / 2,
            y: card.y + card.height / 2
          };
        });
        await page.mouse.move(point.x, point.y);
        expect(await summary.evaluate((node) => node.matches(":hover"))).toBe(true);
      }).toPass({ timeout: 4000 });
      await expect(section).toHaveAttribute("data-autoplay-state", "playing");
      await expect(cards.nth(1)).toHaveAttribute("open", "");
      const controls = section.locator(".about-capabilities__controls button");
      await expect(controls).toHaveCount(2);
      await controls.first().hover();
      await expect(section).toHaveAttribute("data-autoplay-state", "playing");
      // Finish closing the hovered card before observing the autoplay sequence.
      await expect(cards.nth(1)).not.toHaveAttribute("open", "");
      const steps = await track.evaluate(async (node) => {
        const x = node.scrollLeft;
        const sequence: Array<{ old: boolean; next: boolean; still: boolean }> = [];
        const cards = Array.from(
          node.querySelectorAll<HTMLDetailsElement>('[role="listitem"] > details')
        );
        return await new Promise<typeof sequence>((resolve) => {
          const observer = new MutationObserver(() => {
            sequence.push({
              old: cards[0]!.open,
              next: cards[1]!.open,
              still: Math.abs(node.scrollLeft - x) < 1
            });
            if (sequence.length === 2) finish();
          });
          const timeout = window.setTimeout(finish, 10000);
          function finish() {
            window.clearTimeout(timeout);
            observer.disconnect();
            resolve(sequence);
          }
          observer.observe(node, { subtree: true, attributes: true, attributeFilter: ["open"] });
        });
      });
      expect(steps).toEqual([
        { old: true, next: true, still: true },
        { old: false, next: true, still: true }
      ]);
      await expectLeading(1);
      const box = (await track.boundingBox())!;
      const start = rtl ? 40 : box.x + 630;
      await page.mouse.move(start, box.y + 90);
      await page.mouse.down();
      await page.mouse.move(start + (rtl ? 300 : -315), box.y + 90, { steps: 12 });
      await page.mouse.up();
      await page.mouse.move(2, 2);
      await expectLeading(2);
      if (!rtl) {
        await cards.nth(3).locator("summary").click();
        await page.mouse.move(2, 2);
        await expectLeading(3);
      }
      await track.focus();
      await page.keyboard.press("End");
      await expectLeading(7);
      await page.keyboard.press(rtl ? "ArrowLeft" : "ArrowRight");
      await expectLeading(0);
      await controls.first().click();
      await expectLeading(7);
      await expectNoHorizontalOverflow(page);
    }
  );
}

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
  await expect(page.locator(originalCard)).toHaveCount(8);
  await expect(page.locator("#origin .about-origin-timeline__rail li")).toHaveCount(9);
  await expect(page.locator(originalCard + " summary")).toHaveCount(8);
  const rail = page.locator(".about-capabilities");
  await rail.scrollIntoViewIfNeeded();
  await expect(rail).toHaveAttribute("data-loop", "true");
  await expect(rail).toHaveAttribute("data-autoplay-state", "disabled");
  await expect(rail.locator(".about-capabilities__controls button")).toHaveCount(2);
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
    const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
    const page = await context.newPage();
    try {
      const response = await page.goto(await publishedIndexPath(page, language, "about-us"), {
        waitUntil: "domcontentloaded"
      });
      expect(response?.ok()).toBe(true);
      await expect(page.locator("html")).toHaveAttribute("lang", language);
      await expect(page.locator("html")).toHaveAttribute("dir", aboutDirection(language));
      await expectPublicAboutSectionOrder(page);
      await expect(page.locator(originalCard)).toHaveCount(8);
      await expect(page.locator("#origin .about-origin-timeline__rail li")).toHaveCount(9);
      await expect(page.locator(originalCard + " summary")).toHaveCount(8);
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
