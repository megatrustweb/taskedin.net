import { expect, type Page } from "@playwright/test";

import type { PublicFaqItem } from "../../../apps/public-website/src/lib/types";
import {
  defaultPublicHomeLanguage,
  expectBreakpointNavigation,
  expectNoHorizontalOverflow,
  type PublicHomeLanguage
} from "./public-home";

export const publicFaqsWidths = [390, 720, 1024, 1440, 1728] as const;
export const publicFaqsLanguages = ["en", "ar"] as const satisfies readonly PublicHomeLanguage[];

export const publicFaqsSectionOrder = [
  ["inner_hero", "contactHero"],
  ["faq_accordion", "faqsDirectory"],
  ["cards_grid", "faqsNextSteps"],
  ["cta_banner", "faqsCta"]
] as const;

export function faqsPath(language: PublicHomeLanguage) {
  return language === defaultPublicHomeLanguage ? "/faqs" : `/${language}/faqs`;
}

export function faqsDirection(language: PublicHomeLanguage) {
  return language === "ar" ? "rtl" : "ltr";
}

export async function openPublicFaqs(
  page: Page,
  language: PublicHomeLanguage,
  width: number,
  height = 1_000
) {
  await page.setViewportSize({ width, height });
  const response = await page.goto(faqsPath(language), { waitUntil: "domcontentloaded" });
  expect(response?.ok(), `FAQs ${language} returned ${response?.status()}`).toBe(true);
  await expect(page.locator(".site-shell")).toHaveAttribute("lang", language);
  await expect(page.locator(".site-shell")).toHaveAttribute("dir", faqsDirection(language));
  await expect(page.locator("html")).toHaveAttribute("lang", language);
  await expect(page.locator("html")).toHaveAttribute("dir", faqsDirection(language));
  await page.evaluate(async () => document.fonts.ready);
  await expect(page.locator(".faqs-directory")).toHaveAttribute("data-faq-enhanced", "true");
}

export async function expectPublicFaqsSectionOrder(page: Page) {
  const actual = await page
    .locator("main .faqs-section, main .contact-section--inner_hero--contactHero")
    .evaluateAll((sections) =>
      sections.map((section) => {
        const widget = section.querySelector<HTMLElement>(".faqs-widget, .contact-hero");
        return [widget?.dataset.widgetKey ?? "", widget?.dataset.widgetPreset ?? ""];
      })
    );
  expect(actual).toEqual(publicFaqsSectionOrder);
}

export async function expectFaqResultCount(
  page: Page,
  language: PublicHomeLanguage,
  count: number
) {
  const liveCount = page.locator(".faqs-directory__count");
  await expect(liveCount).toHaveAttribute("aria-live", "polite");
  const localized = new Intl.NumberFormat(language === "ar" ? "ar-EG-u-nu-arab" : "en-US").format(
    count
  );
  await expect(liveCount).toContainText(new RegExp(`(?:^|[^0-9٠-٩])${localized}(?![0-9٠-٩])`, "u"));
}

export async function expectPublishedFaqs(page: Page, language: PublicHomeLanguage) {
  // The public collection is the source of truth, including in the no-script context.
  const response = await page.request.get(new URL("/api/v1/public/faqs", page.url()).href);
  await expect(response).toBeOK();
  const records = (await response.json()) as PublicFaqItem[];
  const questions = records.map((faq) => (language === "ar" ? faq.questionAr : faq.questionEn));
  const categories = new Set(
    records.flatMap(({ category }) =>
      category ? [language === "ar" ? category.nameAr : category.nameEn] : []
    )
  );
  expect(categories.size).toBeGreaterThan(1);
  const rows = page.locator(".faqs-directory-item");
  await expect(rows).toHaveCount(records.length);
  await expect(rows.locator("h3 .faqs-directory-item__question")).toHaveCount(records.length);
  await expect(rows.locator(".faqs-directory-item__question-copy > span:last-child")).toHaveText(
    questions
  );
  await expect(rows.locator(".faqs-directory-item__answer")).toHaveCount(records.length);
  const languagePattern = language === "ar" ? /\p{Script=Arabic}/u : /[a-z]/iu;
  await expect(rows.locator(".faqs-directory-item__rich-text")).toHaveText(
    records.map(() => languagePattern)
  );
  const filters = page.locator(".faqs-directory__categories button");
  await expect(filters).toHaveCount(categories.size + 1);
  await expect(filters.first()).toHaveAttribute("aria-pressed", "true");
  if ((await page.locator(".faqs-directory").getAttribute("data-faq-enhanced")) === "true") {
    for (const name of categories) {
      await expect(
        page.locator(".faqs-directory__categories").getByRole("button", { name, exact: true })
      ).toHaveCount(1);
    }
  } else {
    await expect(page.locator(".faqs-directory__categories")).toBeHidden();
  }
  await expectFaqResultCount(page, language, records.length);
  // Include collapsed answers and every section, not just currently visible text.
  const copy = (await page.locator("main .faqs-widget, main .contact-hero").allTextContents()).join(
    "\n"
  );
  expect(copy).not.toMatch(
    /TBD|CMS|content management system|نظام (?:إدارة )?المحتوى|إدارة محتوى الموقع/iu
  );
}

export async function expectFaqActionsSafe(page: Page) {
  await expect(page.locator('main a[href="#"], main a[href*="example.invalid"]')).toHaveCount(0);
  await expect(page.locator("main .faqs-next-step-card a[href]")).toHaveCount(4);
  for (const action of await page
    .locator("main .contact-hero .home-widget__actions .cms-link, main .faqs-cta .cms-link")
    .all()) {
    const box = await action.boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
    expect(box?.height ?? Number.POSITIVE_INFINITY).toBeLessThanOrEqual(50.5);
  }
  for (const action of await page.locator("main .faqs-next-step-card .cms-link").all()) {
    const box = await action.boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
  }
}

export { expectBreakpointNavigation, expectNoHorizontalOverflow };
