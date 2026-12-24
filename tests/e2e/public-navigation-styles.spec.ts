import { expect, test } from "@playwright/test";
import { openPublicFeatureDetail } from "./helpers/public-feature-detail";
import {
  openPublicHome,
  publicHomeLanguages,
  suppressUnrelatedPublicPopup
} from "./helpers/public-home";
import { publishedHome } from "./helpers/published-page";

const destinations = [
  {
    slug: "blogs",
    selector: '.blogs-index-featured .home-carousel__page:not([aria-current="true"])',
    property: "background-color",
    expected: "rgba(0, 0, 0, 0)"
  },
  {
    slug: "pricing",
    selector: '.pricing-page-faq .home-faq__list[data-faq-enhanced="true"]',
    property: "display",
    expected: "block"
  },
  {
    slug: "about-us",
    selector: ".about-cards--aboutCapabilities .about-capabilities__intro",
    property: "display",
    expected: "grid"
  }
] as const;

for (const language of publicHomeLanguages) {
  test(`${language} header navigation preserves each destination's own section styles`, async ({
    page
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openPublicHome(page, language, 1440);
    const { path } = await publishedHome(page, language);
    const documentStart = await page.evaluate(() => performance.timeOrigin);
    const direct = await page.context().newPage();
    await direct.emulateMedia({ reducedMotion: "reduce" });
    await direct.setViewportSize({ width: 1440, height: page.viewportSize()!.height });
    await direct.goto(path("about-us"));
    const bannerStyle = async (target: typeof page) => {
      const banner = target.locator(".about-section--cta_banner--aboutCta");
      await expect(banner).toBeVisible();
      await target.evaluate(() => document.fonts.ready);
      return banner.evaluate((el) =>
        [el, ...el.querySelectorAll(".about-cta,h2,.home-widget__actions,.cms-link,li")].map(
          (node) => {
            const css = getComputedStyle(node);
            return [
              css.display,
              css.backgroundImage,
              css.backgroundColor,
              css.color,
              css.padding,
              css.justifyContent,
              css.fontSize,
              css.flexDirection,
              css.gap
            ];
          }
        )
      );
    };
    const baseline = await bannerStyle(direct);
    expect(baseline[0][1]).toContain("linear-gradient");
    await direct.close();
    for (const { slug, selector, property, expected } of destinations) {
      await test.step(slug, async () => {
        const href = path(slug);
        await page.locator(`header a[href="${href}"]:visible`).first().click();
        await page.waitForURL((url) => decodeURIComponent(url.pathname) === href);
        const section = page.locator(selector).first();
        await expect(section).toBeVisible();
        expect(await page.evaluate(() => performance.timeOrigin)).toBe(documentStart);
        await expect.soft(section).toHaveCSS(property, expected);
        if (slug === "about-us") expect(await bannerStyle(page)).toEqual(baseline);
        if (slug === "pricing") {
          await expect(section.locator(".home-faq__item").first()).toHaveCSS("box-shadow", "none");
        }
      });
    }
  });

  test(`${language} Back restores the feature guide gutter after visiting Blogs`, async ({
    page
  }) => {
    await suppressUnrelatedPublicPopup(page);
    await page.emulateMedia({ reducedMotion: "reduce" });
    const hasGuide = await openPublicFeatureDetail(page, language, "custom-workspaces", 1440);
    test.skip(!hasGuide, "The seed catalogue has no article-style feature guides.");
    await expect(page.locator(".shell-menu-button")).toHaveAttribute("data-enhanced", "true");
    const guide = page.locator(".feature-guide > .section-shell__container");
    const start = await page.evaluate(() => performance.timeOrigin);
    const gutter = await guide.evaluate((el) => getComputedStyle(el).paddingInlineStart);
    const { path } = await publishedHome(page, language);
    await page
      .locator(`header a[href="${path("blogs")}"]:visible`)
      .first()
      .click();
    await expect(page.locator(".blogs-index-featured")).toBeVisible();
    await page.goBack();
    await expect(guide).toBeVisible();
    expect(await page.evaluate(() => performance.timeOrigin)).toBe(start);
    await expect(guide).toHaveCSS("padding-inline-start", gutter);
  });
}
