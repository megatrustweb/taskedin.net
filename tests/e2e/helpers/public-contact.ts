import { expect, type Page } from "@playwright/test";

import {
  defaultPublicHomeLanguage,
  expectBreakpointNavigation,
  expectNoHorizontalOverflow,
  type PublicHomeLanguage
} from "./public-home";

export const publicContactWidths = [390, 720, 1024, 1440, 1728] as const;
export const publicContactLanguages = ["en", "ar"] as const satisfies readonly PublicHomeLanguage[];

export const publicContactSectionOrder = [
  ["inner_hero", "contactHero"],
  ["contact_info", "contactDetails"],
  ["service_request_form", "contactServiceRequest"],
  ["cards_grid", "contactHelpPaths"]
] as const;

export function contactPath(language: PublicHomeLanguage) {
  return language === defaultPublicHomeLanguage ? "/contact-us" : `/${language}/contact-us`;
}

export function contactDirection(language: PublicHomeLanguage) {
  return language === "ar" ? "rtl" : "ltr";
}

export async function openPublicContact(
  page: Page,
  language: PublicHomeLanguage,
  width: number,
  height = 1_000
) {
  await page.setViewportSize({ width, height });
  const response = await page.goto(contactPath(language), { waitUntil: "domcontentloaded" });
  expect(response?.ok(), `Contact ${language} returned ${response?.status()}`).toBe(true);
  await expect(page.locator(".site-shell")).toHaveAttribute("lang", language);
  await expect(page.locator(".site-shell")).toHaveAttribute("dir", contactDirection(language));
  await expect(page.locator("html")).toHaveAttribute("lang", language);
  await expect(page.locator("html")).toHaveAttribute("dir", contactDirection(language));
  await expect(page.locator(".shell-menu-button")).toHaveAttribute("data-enhanced", "true");
  await expect
    .poll(() =>
      page
        .locator(".contact-section [data-motion-boundary]")
        .evaluateAll((nodes) => nodes.every((node) => node.hasAttribute("data-motion-enhanced")))
    )
    .toBe(true);
  await page.evaluate(async () => document.fonts.ready);
}

export async function expectPublicContactSectionOrder(page: Page) {
  const actual = await page.locator("main .contact-section").evaluateAll((sections) =>
    sections.map((section) => {
      const widget = section.querySelector<HTMLElement>(".contact-widget");
      return [widget?.dataset.widgetKey ?? "", widget?.dataset.widgetPreset ?? ""];
    })
  );
  expect(actual).toEqual(publicContactSectionOrder);
}

export async function expectContactActionsSafe(page: Page) {
  await expect(
    page.locator('main a[href="#"], main a[href*="example.invalid"], main a[href^="javascript:"]')
  ).toHaveCount(0);
  await expect(page.locator('.contact-hero a[href="#contact-request"]')).toBeVisible();
  for (const action of await page.locator(".contact-hero .cms-link, .contact-form__submit").all()) {
    const box = await action.boundingBox();
    const identity = `${await action.getAttribute("class")} (${await action.textContent()})`;
    expect(box?.height ?? 0, `${identity} touch height`).toBeGreaterThanOrEqual(44);
    expect(
      box?.height ?? Number.POSITIVE_INFINITY,
      `${identity} maximum height`
    ).toBeLessThanOrEqual(50.5);
  }
}

export async function expectContactSectionsPainted(page: Page) {
  expect(
    await page
      .locator(".contact-section [data-motion-boundary]")
      .evaluateAll((nodes) => nodes.every((node) => Number(getComputedStyle(node).opacity) > 0.99))
  ).toBe(true);
}

export { expectBreakpointNavigation, expectNoHorizontalOverflow };
