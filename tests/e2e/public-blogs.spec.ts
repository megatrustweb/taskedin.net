import { expect, test, type Page } from "@playwright/test";
import {
  blogsPath,
  blogArticlePath,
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
        await expect(
          page.locator('.blogs-index-featured [role="listitem"] .blogs-index-featured-card')
        ).toHaveCount(3);
        const rail = page.locator(".blogs-index-featured .home-carousel");
        await expect(rail).toHaveAttribute("data-loop", "true");
        await expect(rail).toHaveAttribute("data-autoplay", "true");
        await expect(rail).toHaveAttribute("data-autoplay-interval", "3500");
        await expect(page.locator(".blogs-index-card .blogs-index-card__link").first()).toHaveCSS(
          "align-self",
          "flex-end"
        );
        const article = page.locator(".blogs-index-card").first();
        const destination = await article.locator(".blogs-index-card__link").getAttribute("href");
        expect(destination).toBeTruthy();
        await expect(article.locator("h3 a")).toHaveAttribute("href", destination!);
        await expectBlogCollectionCtas(page, language);
        await expectBreakpointNavigation(page, width);
        await expectNoHorizontalOverflow(page);
      });
    }
  }
});

test("featured playback advances on a reveal section and pauses only while held by default", async ({
  page
}) => {
  await openPublicBlogs(page, "en", 1440);
  const rail = page.locator(".blogs-index-featured .home-carousel");
  await page.mouse.move(1, 1);
  await rail.scrollIntoViewIfNeeded();
  await expect(rail).toHaveAttribute("data-autoplay-state", "playing");
  const active = rail.locator('[data-carousel-page][aria-current="true"]');
  const first = Number(await active.getAttribute("data-carousel-page"));
  const total = await rail.locator("[data-carousel-page]").count();
  expect(total).toBeGreaterThan(1);
  await expect(active).toHaveAttribute("data-carousel-page", String((first + 1) % total));
  await rail.hover();
  await expect(rail.locator(".home-carousel__autoplay")).toHaveCount(0);
  await expect(rail).toHaveAttribute("data-autoplay-state", "playing");
  const hold = { isPrimary: true, pointerId: 7, pointerType: "touch", button: 0 };
  await rail.dispatchEvent("pointerdown", hold);
  await expect(rail).toHaveAttribute("data-autoplay-state", "paused");
  await page.locator("body").dispatchEvent("pointerup", hold);
  await expect(rail).toHaveAttribute("data-autoplay-state", "playing");
});

for (const language of publicBlogsLanguages) {
  test(`${language} filters update cards in place, debounce search and support history`, async ({
    page
  }) => {
    await openPublicBlogs(page, language, 1440);
    const search = page.getByRole("searchbox");
    const results = page.locator(".blogs-index-results");
    const category = page.locator(".blogs-index-categories a").nth(1);
    const tag = page.locator(".blogs-index-tag-filter select");
    const navigations: string[] = [];
    page.on("request", (request) => {
      if (request.isNavigationRequest() && request.frame() === page.mainFrame())
        navigations.push(request.url());
    });
    await expect(page.locator(".blogs-index-search button")).toHaveCount(0);
    await category.click();
    await expect(page).toHaveURL(/category=/);
    await tag.selectOption({ index: 1 });
    await expect(page).toHaveURL(/category=.*tag=/);
    await page.goBack();
    await expect(tag).toHaveValue("");
    await expect(page).toHaveURL(/category=/);
    await search.focus();
    const text = language === "ar" ? "اختبار-لا-توجد-نتائج" : "no-such-taskedin-article";
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const queries: string[] = [];
    await page.route(
      (url) => url.searchParams.has("q"),
      async (route) => {
        const request = route.request();
        if (request.headers()["rsc"] === "1") {
          queries.push(new URL(request.url()).searchParams.get("q")!);
          await gate;
        }
        await route.continue();
      }
    );
    await search.fill("temp");
    await search.fill(text);
    try {
      await expect(results).toHaveAttribute("aria-busy", "true");
      await expect(results.locator(".blogs-index-loading")).toBeVisible();
      await expect.poll(() => queries).toEqual([text]);
    } finally {
      release();
    }
    await expect.poll(() => new URL(page.url()).searchParams.get("q")).toBe(text);
    await expect(page.locator(".blogs-index-empty")).toBeVisible();
    await expect(search).toBeFocused();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    await results.locator("[data-clear-articles]").click();
    await expect(search).toHaveValue("");
    await expect(search).toBeFocused();
    await expect(tag).toHaveValue("");
    await expect.poll(() => new URL(page.url()).search).toBe("");
    await expect(results.locator(".blogs-index-card")).toHaveCount(6);
    expect(navigations).toEqual([]);
  });
}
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
      await expect(page.locator(".blogs-index-featured-card:visible")).toHaveCount(3);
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
      await page.goto(await blogArticlePath(page, language));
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
      const response = await page.goto(await blogArticlePath(page, language), {
        waitUntil: "domcontentloaded"
      });
      expect(response?.ok()).toBe(true);
      const hero = page.locator("main .article-hero");
      await expect(hero.getByRole("heading", { level: 1 })).toBeVisible();
      const back = hero.getByRole("link").first();
      await back.focus();
      await expect(back).toBeFocused();
      // The seed path can redirect to an independently authored Arabic slug.
      const listing = await page.request.get(blogsPath(language));
      expect(listing.ok()).toBe(true);
      await expect(back).toHaveAttribute("href", decodeURI(new URL(listing.url()).pathname));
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
      const response = await page.goto(await blogArticlePath(page, language), {
        waitUntil: "domcontentloaded"
      });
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
      await page.goto(await blogArticlePath(page, language));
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
