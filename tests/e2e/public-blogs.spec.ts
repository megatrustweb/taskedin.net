import { expect, test, type Page } from "@playwright/test";
import {
  blogsPath,
  expectBlogCollectionCtas,
  expectBreakpointNavigation,
  expectNoHorizontalOverflow,
  expectPublicBlogsSectionOrder,
  openPublicBlogs,
  publicBlogsLanguages,
  publicBlogsWidths
} from "./helpers/public-blogs";

async function expectBlogGutters(page: Page) {
  const base = await page
    .locator(".shell-header-container")
    .first()
    .evaluate((el) => Number.parseFloat(getComputedStyle(el).paddingInlineStart));
  const gutters = await page
    .locator(
      ":is(.blogs-index-section, .article-hero, .article-reading) > .section-shell__container"
    )
    .evaluateAll((containers) =>
      containers.map((container) => {
        const style = getComputedStyle(container);
        return {
          start: Number.parseFloat(style.paddingInlineStart),
          end: Number.parseFloat(style.paddingInlineEnd)
        };
      })
    );
  expect(gutters.length).toBeGreaterThan(0);
  for (const gutter of gutters) {
    expect(gutter.start).toEqual(gutter.end);
    expect(gutter.start).toBeGreaterThan(base);
  }
}

test.describe("responsive bilingual public Blogs", () => {
  for (const language of publicBlogsLanguages) {
    for (const width of publicBlogsWidths) {
      test(`${language} at ${width}px keeps the Blogs composition usable`, async ({ page }) => {
        await openPublicBlogs(page, language, width);
        await expect(page.locator("header.shell-header")).toBeVisible();
        await expect(page.locator("footer.shell-footer")).toBeVisible();
        await expect(page.locator("main h1")).toHaveCount(1);
        await expectPublicBlogsSectionOrder(page);
        await expectBlogGutters(page);
        await expect(page.locator(".blogs-index-card")).toHaveCount(6);
        await expect(page.locator(".blogs-index-featured-card")).toHaveCount(3);
        await expectBlogCollectionCtas(page, language);
        await expectBreakpointNavigation(page, width);
        await expectNoHorizontalOverflow(page);
      });
    }
  }
});

test("search and category filters are URL-backed and keep empty state server rendered", async ({
  page
}) => {
  await openPublicBlogs(page, "en", 1440);
  await page.getByRole("searchbox").fill("no-such-taskedin-article");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page).toHaveURL(/\/blogs\?q=no-such-taskedin-article/);
  await expect(page.locator(".blogs-index-empty")).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});

for (const language of publicBlogsLanguages) {
  test(`${language} Blogs remains complete without JavaScript`, async ({ baseURL, browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    try {
      const response = await page.goto(`${baseURL}${blogsPath(language)}`, {
        waitUntil: "domcontentloaded"
      });
      expect(response?.ok()).toBe(true);
      await expectPublicBlogsSectionOrder(page);
      await expect(page.locator(".blogs-index-card")).toHaveCount(6);
      // React also sends a hidden stream fragment. Verify what a script-free reader can use.
      const featured = page.locator("main .blogs-index-featured-card:visible");
      await expect(featured).toHaveCount(3);
      await expect(featured.getByRole("heading", { level: 3 })).toHaveCount(3);
      await expect(featured.getByRole("link")).toHaveCount(3);
      await expect(page.locator(".blogs-index-cta")).toBeVisible();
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
    await openPublicBlogs(page, "en", 390, 500);
    await expectPublicBlogsSectionOrder(page);
    await expectNoHorizontalOverflow(page);
  } finally {
    await context.close();
  }
});

for (const language of publicBlogsLanguages) {
  const path = `${blogsPath(language)}/local-validation-readiness`;
  test(`${language} mobile article keeps the closed menu idle and jumps to the final heading`, async ({
    baseURL,
    browser
  }) => {
    const context = await browser.newContext({
      baseURL,
      hasTouch: true,
      viewport: { width: 390, height: 844 }
    });
    try {
      const page = await context.newPage();
      await page.goto(path);
      const drawer = page.locator(".shell-drawer");
      const trigger = page.locator(".shell-menu-button");
      await expect(drawer).toHaveAttribute("data-enhanced", "true");
      const discrete = await page.evaluate(() =>
        CSS.supports("transition-behavior", "allow-discrete")
      );
      if (discrete) await expect(drawer).toHaveCSS("display", "none");
      await trigger.tap();
      await expect(drawer.locator(".shell-drawer-close")).toBeFocused();
      await expect(drawer.locator("a").first()).toBeInViewport();
      await page.keyboard.press("Escape");
      await expect(trigger).toBeFocused();
      await expect(drawer).toBeHidden();
      if (discrete) await expect(drawer).toHaveCSS("display", "none");

      const last = page.locator(".article-toc a").last();
      await last.tap();
      await expect(page.locator(".article-prose :target")).toBeInViewport();
      await expect(last).toHaveAttribute("aria-current", "location");
      await expectNoHorizontalOverflow(page);
    } finally {
      await context.close();
    }
  });

  test(`${language} article guide supports keyboard reading at 200% effective zoom`, async ({
    baseURL,
    browser
  }) => {
    const context = await browser.newContext({
      baseURL,
      reducedMotion: "reduce",
      deviceScaleFactor: 2,
      viewport: { height: 500, width: 390 }
    });
    try {
      const page = await context.newPage();
      const response = await page.goto(path, { waitUntil: "domcontentloaded" });
      expect(response?.ok()).toBe(true);
      const hero = page.locator("main .article-hero");
      await expect(hero.getByRole("heading", { level: 1 })).toBeVisible();
      const back = hero.getByRole("link").first();
      await back.focus();
      await expect(back).toBeFocused();
      await expect(back).toHaveAttribute("href", blogsPath(language));
      await expect(hero.locator("h1")).toHaveCSS("animation-name", "none");
      await expect(page.locator(".article-copy")).toBeVisible();
      await expect(page.locator("main article .article-prose").first()).toBeVisible();
      await expectBlogGutters(page);
      const paragraph = page.locator(".article-prose p").first();
      await expect(paragraph).toHaveCSS("font-size", "16px");
      await expect(page.locator(".article-prose h2").first()).toHaveCSS("font-size", "21px");
      await expect(page.locator("footer.shell-footer")).toBeVisible();
      await expectNoHorizontalOverflow(page);
    } finally {
      await context.close();
    }
  });

  test(`${language} article guide remains readable without JavaScript`, async ({
    baseURL,
    browser
  }) => {
    const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
    try {
      const page = await context.newPage();
      const response = await page.goto(path, { waitUntil: "domcontentloaded" });
      expect(response?.ok()).toBe(true);
      await expect(page.locator(".article-hero h1")).toHaveCount(1);
      await expect(page.locator(".article-reading .article-prose").first()).toBeVisible();
      await expect(page.locator(".article-reading [data-motion-boundary]")).toHaveCSS(
        "opacity",
        "1"
      );
      await expect(page.locator(".article-copy")).toHaveCount(0);
      await expect(page.locator(".shell-footer")).toBeVisible();
      await expect(page.locator(".shell-nav-list > .shell-nav-item").first()).toBeVisible();
      await expectNoHorizontalOverflow(page);

      await page.setViewportSize({ width: 390, height: 844 });
      const drawer = page.locator(".shell-drawer");
      await expect(drawer).toBeHidden();
      await page.locator(".shell-menu-button").focus();
      await expect(drawer).toBeVisible();
      await page.keyboard.press("Tab");
      await expect(drawer.locator("a:focus, button:focus")).toBeVisible();
      await expectNoHorizontalOverflow(page);
      const footerLink = page.locator(".shell-footer-groups a").last();
      await footerLink.focus();
      await expect(footerLink).toBeFocused();
      await expect(footerLink).toBeInViewport();
    } finally {
      await context.close();
    }
  });

  test(`${language} mobile contents links work without JavaScript`, async ({
    baseURL,
    browser
  }) => {
    const context = await browser.newContext({
      baseURL,
      javaScriptEnabled: false,
      reducedMotion: "reduce",
      viewport: { width: 390, height: 844 }
    });
    try {
      const page = await context.newPage();
      await page.goto(path);
      const finalLink = page.locator(".article-toc a").last();
      await finalLink.focus();
      await expect(finalLink).toBeFocused();
      await expect(finalLink).toBeInViewport();
      await page.keyboard.press("Enter");
      await expect(page.locator(".article-prose :target")).toBeInViewport();
    } finally {
      await context.close();
    }
  });
}
