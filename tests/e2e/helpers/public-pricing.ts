import { expect, type Frame, type Locator, type Page } from "@playwright/test";
import { publishedPage } from "./published-page";

import {
  defaultPublicHomeLanguage,
  expectBreakpointNavigation,
  expectNoHorizontalOverflow,
  suppressUnrelatedPublicPopup,
  type PublicHomeLanguage
} from "./public-home";

export const publicPricingWidths = [390, 720, 1024, 1440, 1728] as const;
export const publicPricingLanguages = ["en", "ar"] as const satisfies readonly PublicHomeLanguage[];

// Record the baseline after the lazy section above has been laid out and
// the entrance has finished. The subsequent click must not move the page.
export async function settlePricingControl(control: Locator) {
  await control.scrollIntoViewIfNeeded();
  await control.hover();
  await control.evaluate(async (element) => {
    const animations = new Set<Animation>();
    for (let ancestor: Element | null = element; ancestor; ancestor = ancestor.parentElement) {
      for (const animation of ancestor.getAnimations()) {
        if (Number.isFinite(animation.effect?.getComputedTiming().endTime)) {
          animations.add(animation);
        }
      }
    }
    await Promise.all([...animations].map((animation) => animation.finished));
    element.scrollIntoView({ behavior: "instant", block: "center" });
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
    );
  });
  await control.hover();
  await expect(control).toBeInViewport({ ratio: 1 });
}

export const publicPricingSectionOrder = [
  ["inner_hero", "pricingHero"],
  ["pricing_plans", "pricingPlans"],
  ["comparison_table", "pricingComparison"],
  ["how_it_works", "pricingExplainer"],
  ["faq_accordion", "pricingFaq"],
  ["cta_banner", "pricingCta"]
] as const;

export function pricingPath(language: PublicHomeLanguage) {
  // The seed uses "pricing" for both languages. A localized CMS slug avoids
  // depending on a historical redirect when testing an authored page.
  const slug = language === "ar" ? process.env.PUBLIC_PRICING_SLUG_AR || "pricing" : "pricing";
  return language === defaultPublicHomeLanguage ? `/${slug}` : `/${language}/${slug}`;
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
  await suppressUnrelatedPublicPopup(page);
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
    // An entrance translation can briefly report 43.99994 for a 44px target.
    // Recheck the rendered bounds after motion without relaxing either limit.
    await expect(async () => {
      const box = await action.boundingBox();
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
      expect(box?.height ?? Number.POSITIVE_INFINITY).toBeLessThanOrEqual(50.5);
    }).toPass({ timeout: 2_000 });
  }
}

// Each card block and comparison table can select its own subset of published plans.
export async function publishedPlanCount(
  page: Page,
  block: "pricing_teaser" | "pricing_plans" | "comparison_table"
): Promise<number> {
  const response = await page.request.get(new URL("/api/v1/public/pricing", page.url()).href);
  expect(response.ok()).toBe(true);
  const { plans }: { plans: { id: string; key: string }[] } = await response.json();
  expect(plans.length).toBeGreaterThan(0);
  expect(plans.length).toBeLessThanOrEqual(5);
  const body = await publishedPage(page);
  const section = body.page.widgets?.find((widget) => widget.widgetDefinition?.key === block);
  expect(section).toBeDefined();
  const selected = section?.config?.selectedPlanIds;
  if (!Array.isArray(selected) || !selected.length) return plans.length;
  const ids = new Set(selected.map((id) => String(id).trim()));
  return plans.filter(({ id, key }) => ids.has(id) || ids.has(key)).length;
}

export function expectedPlanRows(count: number, width: number) {
  if (width < 600 || (width < 840 && count < 4)) return Array<number>(count).fill(1);
  if (count === 5) return width >= 1200 ? [5] : [2, 2, 1];
  if (count === 4 && width < 1200) return [2, 2];
  return [count];
}

export async function expectPlanGrid(cards: Locator, width: number) {
  const boxes = await cards.evaluateAll((items) =>
    items.map((card) => {
      const { top, left, right, width } = card.getBoundingClientRect();
      return { y: Math.round(top), left, right, width };
    })
  );
  const rows = [...new Set(boxes.map((box) => box.y))];
  expect(rows.map((y) => boxes.filter((box) => box.y === y).length)).toEqual(
    expectedPlanRows(boxes.length, width)
  );
  for (const box of boxes) {
    expect(Math.abs(box.width - boxes[0]!.width)).toBeLessThan(1);
    expect(box.left).toBeGreaterThanOrEqual(0);
    expect(box.right).toBeLessThanOrEqual(width);
  }
}

export async function expectPlanModes(section: Locator) {
  const cards = section.locator("[data-pricing-type]");
  const quotes = section.locator('[data-pricing-type="REQUEST_QUOTE"]');
  const priced = section.locator('[data-pricing-type="FIXED"],[data-pricing-type="STARTING_FROM"]');
  const toggle = section.locator(".pricing-billing-toggle,.home-pricing__billing");
  const home = await section.evaluate((el) => el.classList.contains("home-pricing"));
  const count = await publishedPlanCount(section.page(), home ? "pricing_teaser" : "pricing_plans");
  await expect(cards).toHaveCount(count);
  const hasPrices = (await priced.count()) > 0;
  if (hasPrices) {
    await expect(toggle).toHaveAttribute("role", "group");
    await expect(priced.locator("[data-quote-summary]")).toHaveCount(0);
  } else {
    await expect(quotes).toHaveCount(count);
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
