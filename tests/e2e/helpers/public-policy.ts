import { expect, type Page } from "@playwright/test";

import { expectNoHorizontalOverflow } from "./public-home";

export const publicPolicyLanguages = ["ar", "en"] as const;
export const publicPolicyWidths = [390, 720, 1024, 1440, 1728] as const;
export const primaryPolicySlugs = [
  "privacy-policy",
  "terms-and-conditions",
  "returns-policy"
] as const;

export type PublicPolicyLanguage = (typeof publicPolicyLanguages)[number];
export type PrimaryPolicySlug = (typeof primaryPolicySlugs)[number];

export function policyPath(language: PublicPolicyLanguage, slug: string) {
  return language === "ar" ? `/${slug}` : `/en/${slug}`;
}

export function policyDirection(language: PublicPolicyLanguage) {
  return language === "ar" ? "rtl" : "ltr";
}

export async function openPublicPolicy(
  page: Page,
  language: PublicPolicyLanguage,
  slug: string,
  width: number,
  height = 1000
) {
  await page.setViewportSize({ width, height });
  // Layout assertions need the route stylesheet, which can finish after DOMContentLoaded.
  const response = await page.goto(policyPath(language, slug), { waitUntil: "load" });
  expect(response?.ok()).toBe(true);
  await expect(page.locator("html")).toHaveAttribute("lang", language);
  await expect(page.locator("html")).toHaveAttribute("dir", policyDirection(language));
  await expect(page.locator('[data-widget-preset="policyHero"]')).toBeVisible();
}

export async function expectPublicPolicySectionOrder(page: Page) {
  await expect(page.locator("main .policy-section")).toHaveCount(4);
  expect(
    await page
      .locator("main .policy-section")
      .evaluateAll((sections) =>
        sections.map((section) =>
          section.querySelector("[data-widget-preset]")?.getAttribute("data-widget-preset")
        )
      )
  ).toEqual(["policyHero", "policyDocument", "policyRelated", "policyCta"]);
}

export { expectNoHorizontalOverflow };

export async function expectPolicyGridColumns(page: Page, width: number) {
  await expect
    .poll(() =>
      page
        .locator(".policy-related__grid")
        .evaluate(
          (element) =>
            getComputedStyle(element).gridTemplateColumns.split(" ").filter(Boolean).length
        )
    )
    .toBe(width < 600 ? 1 : width < 1200 ? 2 : 4);
}
