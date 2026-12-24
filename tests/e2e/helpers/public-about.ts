import { expect, type Page } from "@playwright/test";
import { publishedIndexPath } from "./published-page";

import {
  defaultPublicHomeLanguage,
  expectBreakpointNavigation,
  expectNoHorizontalOverflow,
  expectStableMediaDimensions,
  type PublicHomeLanguage
} from "./public-home";

export const publicAboutWidths = [390, 720, 1024, 1440, 1728] as const;
export const publicAboutLanguages = ["en", "ar"] as const satisfies readonly PublicHomeLanguage[];

export const publicAboutSectionOrder = [
  ["inner_hero", "aboutHero"],
  ["cards_grid", "aboutReasons"],
  ["how_it_works", "aboutOriginTimeline"],
  ["rich_text", "aboutStory"],
  ["cards_grid", "aboutPrinciples"],
  ["benefits", "mediaSplit"],
  ["cards_grid", "aboutCapabilities"],
  ["cards_grid", "aboutResults"],
  ["logo_grid", "aboutBrands"],
  ["cta_banner", "aboutCta"]
] as const;

export function aboutPath(language: PublicHomeLanguage) {
  return language === defaultPublicHomeLanguage ? "/about-us" : `/${language}/about-us`;
}

export function aboutDirection(language: PublicHomeLanguage) {
  return language === "ar" ? "rtl" : "ltr";
}

export async function openPublicAbout(
  page: Page,
  language: PublicHomeLanguage,
  width: number,
  height = 1_000
) {
  await page.setViewportSize({ width, height });
  const response = await page.goto(await publishedIndexPath(page, language, "about-us"), {
    waitUntil: "domcontentloaded"
  });
  expect(response?.ok(), `About ${language} returned ${response?.status()}`).toBe(true);
  await expect(page.locator(".site-shell")).toHaveAttribute("lang", language);
  await expect(page.locator(".site-shell")).toHaveAttribute("dir", aboutDirection(language));
  await expect(page.locator("html")).toHaveAttribute("lang", language);
  await expect(page.locator("html")).toHaveAttribute("dir", aboutDirection(language));
  await page.evaluate(async () => document.fonts.ready);
  await expect(page.locator("[data-about-origin-timeline]")).toHaveAttribute(
    "data-about-timeline-ready",
    "true"
  );
}

export async function expectPublicAboutSectionOrder(page: Page) {
  const actual = await page
    .locator("main .about-section, main .home-section--benefits--mediaSplit")
    .evaluateAll((sections) =>
      sections.map((section) => {
        const widget = section.querySelector<HTMLElement>(".about-widget, .home-media-split");
        return [widget?.dataset.widgetKey ?? "", widget?.dataset.widgetPreset ?? ""];
      })
    );
  // The live composition moves Checklist Split before Text and Steps; the template keeps it after the grid.
  const expected = [...publicAboutSectionOrder];
  if (actual[3]?.[1] === "mediaSplit") {
    expected.splice(5, 1);
    expected.splice(3, 0, publicAboutSectionOrder[5]);
  }
  expect(actual).toEqual(expected);
}

export async function expectAboutTitleScale(page: Page, width: number) {
  const expected =
    width >= 1600
      ? 36
      : width >= 1200
        ? 34
        : width >= 840
          ? 32
          : width >= 600
            ? 30
            : Math.max(23, Math.min(width * 0.0635, 27));
  const sizes = await page
    .locator(".about-widget .cms-section-heading h2")
    .evaluateAll((headings) =>
      headings.map((heading) => Number.parseFloat(getComputedStyle(heading).fontSize))
    );

  expect(sizes.length).toBeGreaterThan(0);
  expect(sizes.every((size) => Math.abs(size - expected) < 0.1)).toBe(true);
}

export async function expectAboutActionsSafe(page: Page, language: PublicHomeLanguage) {
  const prefix = language === defaultPublicHomeLanguage ? "" : `/${language}`;
  const hero = page.locator(".about-hero");
  const product = page.locator(".home-media-split");

  const verifyLink = async (container: typeof hero, slug: string, arabic: string) => {
    const destinations = [`${prefix}/${slug}`];
    if (language === "ar") destinations.push(`${prefix}/${arabic}`);
    const links = container.locator("a[href]");
    const hrefs = await links.evaluateAll((anchors) =>
      anchors.map((anchor) => decodeURI(anchor.getAttribute("href") ?? ""))
    );
    expect(hrefs.filter((href) => destinations.includes(href))).toHaveLength(1);
    await expect(links.nth(hrefs.findIndex((href) => destinations.includes(href)))).toBeVisible();
  };
  await verifyLink(hero, "about-us#origin", "من-نحن#origin");
  for (const spotlight of await product.all()) {
    await verifyLink(spotlight, "features", "المميزات");
    await verifyLink(spotlight, "contact-us", "تواصل-معنا");
  }
  await expect(page.locator('main a[href^="#"], main a[href*="example.invalid"]')).toHaveCount(0);
  for (const link of await page.locator("main .home-widget__actions a").all()) {
    const box = await link.boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
    expect(box?.height ?? Number.POSITIVE_INFINITY).toBeLessThanOrEqual(50.5);
  }
}

export { expectBreakpointNavigation, expectNoHorizontalOverflow, expectStableMediaDimensions };
