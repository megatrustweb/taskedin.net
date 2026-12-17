import { expect, type Page } from "@playwright/test";

import {
  defaultPublicHomeLanguage,
  expectBreakpointNavigation,
  expectNoHorizontalOverflow,
  expectNoUnsafePublicCtas,
  type PublicHomeLanguage
} from "./public-home";

export const publicOnboardingWidths = [390, 720, 1024, 1440, 1728] as const;
export const publicOnboardingLanguages = [
  "en",
  "ar"
] as const satisfies readonly PublicHomeLanguage[];

export const publicOnboardingSectionOrder = [
  ["inner_hero", "onboardingHero"],
  ["cards_grid", "onboardingLearningPath"],
  ["onboarding_videos", "onboardingLibrary"],
  ["cta_banner", "onboardingCta"]
] as const;

export function onboardingPath(language: PublicHomeLanguage) {
  return language === defaultPublicHomeLanguage ? "/onboarding" : `/${language}/onboarding`;
}

export function onboardingDirection(language: PublicHomeLanguage) {
  return language === "ar" ? "rtl" : "ltr";
}

export async function openPublicOnboarding(
  page: Page,
  language: PublicHomeLanguage,
  width: number,
  height = 1_000
) {
  await page.setViewportSize({ width, height });
  const response = await page.goto(onboardingPath(language), { waitUntil: "domcontentloaded" });
  expect(response?.ok(), `Onboarding ${language} returned ${response?.status()}`).toBe(true);
  await expect(page.locator(".site-shell")).toHaveAttribute("lang", language);
  await expect(page.locator(".site-shell")).toHaveAttribute("dir", onboardingDirection(language));
  await expect(page.locator("html")).toHaveAttribute("lang", language);
  await expect(page.locator("html")).toHaveAttribute("dir", onboardingDirection(language));
  await expect(page.locator(".shell-menu-button")).toHaveAttribute("data-enhanced", "true");
  await expect(page.locator(".onboarding-library")).toHaveAttribute(
    "data-onboarding-enhanced",
    "true"
  );
  await expect
    .poll(() =>
      page
        .locator(".onboarding-section [data-motion-boundary]")
        .evaluateAll((nodes) => nodes.every((node) => node.hasAttribute("data-motion-enhanced")))
    )
    .toBe(true);
  await page.evaluate(async () => document.fonts.ready);
}

export async function expectPublicOnboardingSectionOrder(page: Page) {
  const actual = await page.locator("main .onboarding-section").evaluateAll((sections) =>
    sections.map((section) => {
      const widget = section.querySelector<HTMLElement>(".onboarding-widget");
      return [widget?.dataset.widgetKey ?? "", widget?.dataset.widgetPreset ?? ""];
    })
  );
  expect(actual).toEqual(publicOnboardingSectionOrder);
}

export async function expectOnboardingActionsSafe(page: Page, language: PublicHomeLanguage) {
  const prefix = language === defaultPublicHomeLanguage ? "" : `/${language}`;
  const links = await page
    .locator("main a[href]")
    .evaluateAll((anchors) =>
      anchors.map((anchor) => decodeURI(anchor.getAttribute("href") ?? ""))
    );
  for (const [slug, arabic] of [
    ["onboarding#onboarding-tutorials", "دليل-الاستخدام#onboarding-tutorials"],
    ["features", "المميزات"]
  ] as const) {
    const expected = [`${prefix}/${slug}`];
    if (language === "ar") expected.push(`${prefix}/${arabic}`);
    expect(links.filter((href) => expected.includes(href))).toHaveLength(1);
  }
  await expect(page.locator('main a[href="#"], main a[href*="example.invalid"]')).toHaveCount(0);
  for (const action of await page.locator("main .home-widget__actions .cms-link").all()) {
    const box = await action.boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
    expect(box?.height ?? Number.POSITIVE_INFINITY).toBeLessThanOrEqual(50.5);
  }

  const tutorialActions = page.locator(".onboarding-tutorial__action");
  const actionCount = await tutorialActions.count();
  if (actionCount > 0) {
    const expectedLabel = language === "ar" ? "شاهد الدرس" : "Watch Tutorial";
    expect(await tutorialActions.allTextContents()).toEqual(
      expect.arrayContaining(
        Array.from({ length: actionCount }, () => expect.stringContaining(expectedLabel))
      )
    );
    for (const action of await tutorialActions.all()) {
      await expect(action).toHaveAttribute("href", /^https:\/\//);
    }
  } else {
    await expect(page.locator(".onboarding-tutorial__status")).toHaveCount(9);
  }
  await expectNoUnsafePublicCtas(page);
}

export { expectBreakpointNavigation, expectNoHorizontalOverflow };
