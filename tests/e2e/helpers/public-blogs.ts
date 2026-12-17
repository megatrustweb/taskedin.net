import { expect, type Page } from "@playwright/test";
import {
  defaultPublicHomeLanguage,
  expectBreakpointNavigation,
  expectNoHorizontalOverflow,
  expectNoUnsafePublicCtas,
  type PublicHomeLanguage
} from "./public-home";

export const publicBlogsWidths = [390, 720, 1024, 1440, 1728] as const;
export const publicBlogsLanguages = ["en", "ar"] as const satisfies readonly PublicHomeLanguage[];
export const publicBlogsSectionOrder = [
  ["inner_hero", "blogsIndexHero"],
  ["blog_listing", "blogsFeatured"],
  ["blog_listing", "blogsIndex"],
  ["cta_banner", "blogsIndexCta"]
] as const;

export function blogsPath(language: PublicHomeLanguage) {
  return language === defaultPublicHomeLanguage ? "/blogs" : `/${language}/blogs`;
}

export async function openPublicBlogs(
  page: Page,
  language: PublicHomeLanguage,
  width: number,
  height = 1_000
) {
  await page.setViewportSize({ width, height });
  const response = await page.goto(blogsPath(language), { waitUntil: "domcontentloaded" });
  expect(response?.ok(), `Blogs ${language} returned ${response?.status()}`).toBe(true);
  const direction = language === "ar" ? "rtl" : "ltr";
  await expect(page.locator("html")).toHaveAttribute("lang", language);
  await expect(page.locator("html")).toHaveAttribute("dir", direction);
  await expect(page.locator(".site-shell")).toHaveAttribute("lang", language);
  await expect(page.locator(".site-shell")).toHaveAttribute("dir", direction);
  await page.evaluate(async () => document.fonts.ready);
}

export async function expectPublicBlogsSectionOrder(page: Page) {
  const actual = await page.locator("main .blogs-index-section").evaluateAll((sections) =>
    sections.map((section) => {
      const widget = section.querySelector<HTMLElement>(".blogs-index-widget");
      return [widget?.dataset.widgetKey ?? "", widget?.dataset.widgetPreset ?? ""];
    })
  );
  expect(actual).toEqual(publicBlogsSectionOrder);
}

export async function expectBlogCollectionCtas(page: Page, language: PublicHomeLanguage) {
  const actions = page.locator(".blogs-index-card__link");
  await expect(actions).toHaveCount(9);
  const expectedLabel = language === "ar" ? "اقرأ المقال" : "Read article";
  expect(await actions.allTextContents()).toEqual(
    expect.arrayContaining(Array.from({ length: 9 }, () => expect.stringContaining(expectedLabel)))
  );
  await expectNoUnsafePublicCtas(page);
}

export { expectBreakpointNavigation, expectNoHorizontalOverflow };
