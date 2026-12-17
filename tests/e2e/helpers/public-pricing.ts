import { expect, type Frame, type Locator, type Page } from "@playwright/test";

import {
  defaultPublicHomeLanguage,
  expectBreakpointNavigation,
  expectNoHorizontalOverflow,
  type PublicHomeLanguage
} from "./public-home";

export const publicPricingWidths = [390, 720, 1024, 1440, 1728] as const;
export const publicPricingLanguages = ["en", "ar"] as const satisfies readonly PublicHomeLanguage[];

export const publicPricingSectionOrder = [
  ["inner_hero", "pricingHero"],
  ["pricing_plans", "pricingPlans"],
  ["comparison_table", "pricingComparison"],
  ["how_it_works", "pricingExplainer"],
  ["faq_accordion", "pricingFaq"],
  ["cta_banner", "pricingCta"]
] as const;

export function pricingPath(language: PublicHomeLanguage) {
  return language === defaultPublicHomeLanguage ? "/pricing" : `/${language}/pricing`;
}

export function pricingDirection(language: PublicHomeLanguage) {
  return language === "ar" ? "rtl" : "ltr";
}

export async function openPublicPricing(
  page: Page,
  language: PublicHomeLanguage,
  width: number,
  height = 1_000
) {
  await page.setViewportSize({ width, height });
  const response = await page.goto(pricingPath(language), { waitUntil: "domcontentloaded" });
  expect(response?.ok(), `Pricing ${language} returned ${response?.status()}`).toBe(true);
  await expect(page.locator(".site-shell")).toHaveAttribute("lang", language);
  await expect(page.locator(".site-shell")).toHaveAttribute("dir", pricingDirection(language));
  await expect(page.locator("html")).toHaveAttribute("lang", language);
  await expect(page.locator("html")).toHaveAttribute("dir", pricingDirection(language));
  await expect(page.locator(".shell-menu-button")).toHaveAttribute("data-enhanced", "true");
  await expect(page.locator(".pricing-plans-ui")).toHaveAttribute("data-pricing-enhanced", "true");
  await expect
    .poll(() =>
      page
        .locator(".pricing-page-section [data-motion-boundary]")
        .evaluateAll((nodes) => nodes.every((node) => node.hasAttribute("data-motion-enhanced")))
    )
    .toBe(true);
  await page.evaluate(async () => document.fonts.ready);
}

export async function expectPublicPricingSectionOrder(page: Page) {
  const actual = await page.locator("main .pricing-page-section").evaluateAll((sections) =>
    sections.map((section) => {
      const widget = section.querySelector<HTMLElement>(".pricing-page-widget");
      return [widget?.dataset.widgetKey ?? "", widget?.dataset.widgetPreset ?? ""];
    })
  );
  expect(actual).toEqual(publicPricingSectionOrder);
}

export async function expectPricingActionsSafe(page: Page) {
  await expect(page.locator('main a[href^="#"], main a[href*="example.invalid"]')).toHaveCount(0);
  for (const action of await page
    .locator("main .pricing-plan-card__action .cms-link, main .pricing-page-cta .cms-link")
    .all()) {
    const box = await action.boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
    expect(box?.height ?? Number.POSITIVE_INFINITY).toBeLessThanOrEqual(50.5);
  }
}

export async function expectPlanModes(section: Locator) {
  const cards = section.locator("[data-pricing-type]");
  const quotes = section.locator('[data-pricing-type="REQUEST_QUOTE"]');
  const priced = section.locator('[data-pricing-type="FIXED"],[data-pricing-type="STARTING_FROM"]');
  const toggle = section.locator(".pricing-billing-toggle,.home-pricing__billing");
  await expect(cards).toHaveCount(3);
  const hasPrices = (await priced.count()) > 0;
  if (hasPrices) {
    await expect(toggle).toHaveAttribute("role", "group");
    await expect(priced.locator("[data-quote-summary]")).toHaveCount(0);
  } else {
    await expect(quotes).toHaveCount(3);
    await expect(toggle).toHaveCount(0);
    await expect(
      section.locator(".home-pricing__offer,.home-pricing__note,[data-billing-period]")
    ).toHaveCount(0);
  }
  for (const card of await quotes.all()) {
    await expect(card.locator("[data-quote-summary]")).toBeVisible();
    await expect(
      card.locator(
        ".pricing-price-counter, .home-pricing__price-slot, .pricing-plan-card__price, del"
      )
    ).toHaveCount(0);
    await expect(card.locator('button[aria-haspopup="dialog"]')).toHaveAttribute("type", "button");
  }
  return { cards, quotes, priced, hasPrices, toggle };
}

export async function expectQuoteDialog(page: Page, card: Locator) {
  const trigger = card.locator('button[aria-haspopup="dialog"]');
  const url = page.url();
  const loader = page.locator("[data-public-page-loader]");
  const navigations: string[] = [];
  const onNavigation = (frame: Frame) => {
    if (frame === page.mainFrame()) navigations.push(frame.url());
  };
  page.on("framenavigated", onNavigation);
  const planName = (await card.getByRole("heading", { level: 3 }).innerText()).trim();
  await trigger.focus();
  await expect(loader).not.toHaveAttribute("data-loader-phase", "loading");
  const observed = await loader.evaluateHandle((element) => {
    const loading = () => element.getAttribute("data-loader-phase") === "loading";
    let started = loading();
    const observer = new MutationObserver((records) => {
      started ||= loading() || records.some((record) => record.oldValue === "loading");
    });
    observer.observe(element, {
      attributeFilter: ["data-loader-phase"],
      attributeOldValue: true
    });
    return () => {
      observer.disconnect();
      return started;
    };
  });
  await trigger.press("Enter");
  const dialog = card.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText(planName);
  await expect(loader).not.toHaveAttribute("data-loader-phase", "loading");
  await expect(dialog.locator('input[name="fullName"]')).toBeVisible();
  expect(await dialog.evaluate((node) => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
  await expect(dialog.getByRole("checkbox")).toHaveCount(
    await card.locator("[data-plan-modules] > div > span").count()
  );
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  page.off("framenavigated", onNavigation);
  expect(await observed.evaluate((stop) => stop())).toBe(false);
  await observed.dispose();
  expect(navigations).toEqual([]);
  expect(page.url()).toBe(url);
  await expect(loader).not.toHaveAttribute("data-loader-phase", "loading");
}

export { expectBreakpointNavigation, expectNoHorizontalOverflow };
