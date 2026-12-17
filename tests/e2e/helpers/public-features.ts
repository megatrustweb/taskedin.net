import { expect, type Page } from "@playwright/test";

import {
  defaultPublicHomeLanguage,
  expectBreakpointNavigation,
  expectNoUnsafePublicCtas,
  expectNoHorizontalOverflow,
  type PublicHomeLanguage
} from "./public-home";

export const publicFeaturesWidths = [390, 720, 1024, 1440, 1728] as const;
export const publicFeaturesLanguages = [
  "en",
  "ar"
] as const satisfies readonly PublicHomeLanguage[];

export const publicFeaturesSectionOrder = [
  ["inner_hero", "featuresIndexHero"],
  ["feature_listing", "featuresIndexGrid"],
  ["cta_banner", "featuresIndex"]
] as const;

export function featuresPath(language: PublicHomeLanguage) {
  return language === defaultPublicHomeLanguage ? "/features" : `/${language}/features`;
}

export function featuresDirection(language: PublicHomeLanguage) {
  return language === "ar" ? "rtl" : "ltr";
}

export async function openPublicFeatures(
  page: Page,
  language: PublicHomeLanguage,
  width: number,
  height = 1_000
) {
  await page.setViewportSize({ width, height });
  const response = await page.goto(featuresPath(language), { waitUntil: "domcontentloaded" });
  expect(response?.ok(), `Features ${language} returned ${response?.status()}`).toBe(true);
  await expect(page.locator(".site-shell")).toHaveAttribute("lang", language);
  await expect(page.locator(".site-shell")).toHaveAttribute("dir", featuresDirection(language));
  await expect(page.locator("html")).toHaveAttribute("lang", language);
  await expect(page.locator("html")).toHaveAttribute("dir", featuresDirection(language));
  await expect(page.locator(".shell-menu-button")).toHaveAttribute("data-enhanced", "true");
  await expect(page.locator(".features-filtered-listing")).toHaveAttribute(
    "data-features-filter-enhanced",
    "true"
  );
  await expect
    .poll(() =>
      page
        .locator(".features-index-section [data-motion-boundary]")
        .evaluateAll((nodes) => nodes.every((node) => node.hasAttribute("data-motion-enhanced")))
    )
    .toBe(true);
  await page.evaluate(async () => document.fonts.ready);
}

export async function expectPublicFeaturesSectionOrder(page: Page) {
  const actual = await page.locator("main .features-index-section").evaluateAll((sections) =>
    sections.map((section) => {
      const widget = section.querySelector<HTMLElement>(".features-index-widget");
      return [widget?.dataset.widgetKey ?? "", widget?.dataset.widgetPreset ?? ""];
    })
  );
  expect(actual).toEqual(publicFeaturesSectionOrder);
}

export async function expectFeatureActionsSafe(page: Page, language: PublicHomeLanguage) {
  const prefix = language === defaultPublicHomeLanguage ? "" : `/${language}`;
  const contact = `main a[href="${prefix}/contact-us"]`;
  await expect(
    page.locator(language === "ar" ? `${contact}, main a[href="${prefix}/تواصل-معنا"]` : contact)
  ).toHaveCount(1);
  await expect(page.locator('main a[href="#"], main a[href*="example.invalid"]')).toHaveCount(0);
  const explore = page.locator('.features-index-hero a[href^="#"]');
  await expect(explore).toHaveCount(1);
  expect(await explore.getAttribute("href")).toBe(
    `#${await page.locator(".features-index-listing__intro").getAttribute("id")}`
  );
  for (const action of await page.locator("main .home-widget__actions .cms-link").all()) {
    const box = await action.boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
    expect(box?.height ?? Number.POSITIVE_INFINITY).toBeLessThanOrEqual(50.5);
  }

  const cardActions = page.locator(".features-card__action a");
  await expect(cardActions).toHaveCount(12);
  const expectedLabel = language === "ar" ? "اعرف المزيد" : "Learn More";
  expect(
    (await cardActions.locator("span:not(.sr-only)").allTextContents()).map((label) => label.trim())
  ).toEqual(Array.from({ length: 12 }, () => expectedLabel));
  await expectNoUnsafePublicCtas(page);
}

export { expectBreakpointNavigation, expectNoHorizontalOverflow };
