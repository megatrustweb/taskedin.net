import { expect, type Page } from "@playwright/test";
import { asObject, configText, pagePath } from "../../../apps/public-website/src/lib/i18n";
import type { PublicFeature, PublicPageResponse } from "../../../apps/public-website/src/lib/types";
import { publishedIndexPath, publishedPage } from "./published-page";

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
  ["rich_text", "aboutStory"],
  ["app_store_links", "storeDownload"],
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
  const response = await page.goto(await publishedIndexPath(page, language, "features"), {
    waitUntil: "domcontentloaded"
  });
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
  const actual = await page.locator("main .section-shell").evaluateAll((sections) =>
    sections.map((section) => {
      const widget = section.querySelector<HTMLElement>("[data-widget-key][data-widget-preset]");
      return [widget?.dataset.widgetKey ?? "", widget?.dataset.widgetPreset ?? ""];
    })
  );
  // The seed includes Wide Device View. Editors can remove it from the live
  // page. Check its presence and position against the API, never the DOM.
  const published = await publishedPage(page);
  expect(published.page.purpose).toBe("FEATURES_INDEX");
  const hasStore = published.page.widgets?.some(
    (widget) => widget.widgetDefinition?.key === "app_store_links"
  );
  const expected = publicFeaturesSectionOrder.filter(
    ([, preset]) => preset !== "storeDownload" || hasStore
  );
  expect(actual).toEqual(expected);
  await expect(page.locator(".section-scroll-mask")).toHaveCount(hasStore ? 1 : 0);
  return published;
}

export async function publishedDirectory(page: Page) {
  const response = await page.request.get("/api/v1/public/features");
  expect(response.ok()).toBe(true);
  const { items }: { items: PublicFeature[] } = await response.json();
  return items.filter((feature) => feature.showOnIndex);
}

export async function expectFeatureActionsSafe(page: Page, published: PublicPageResponse) {
  const { language, defaultLanguage } = published;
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
  const listing = published.page.widgets?.find(
    (widget) => widget.widgetDefinition?.key === "feature_listing"
  );
  const fallback = configText(
    asObject(language === "ar" ? listing?.contentAr : listing?.contentEn),
    "learnMoreLabel"
  );
  const expected = (await publishedDirectory(page)).map((feature) => ({
    href: pagePath(feature.page, language, defaultLanguage),
    label: (language === "ar" ? feature.ctaLabelAr : feature.ctaLabelEn)?.trim() || fallback
  }));
  const actual = await cardActions.evaluateAll((links) =>
    links.map((link) => ({
      href: decodeURIComponent(link.getAttribute("href") ?? ""),
      label: link.querySelector("span:not(.sr-only)")?.textContent?.trim()
    }))
  );
  expect(actual).toHaveLength(expected.length);
  expect(actual).toEqual(expect.arrayContaining(expected));
  await expectNoUnsafePublicCtas(page);
}

export { expectBreakpointNavigation, expectNoHorizontalOverflow };
