import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { publicBlockingAxeViolations } from "../../apps/public-website/src/testing/public-accessibility-policy";

import {
  expectNoHorizontalOverflow,
  expectPublicAboutSectionOrder,
  openPublicAbout,
  publicAboutLanguages
} from "./helpers/public-about";

async function expectHeadingHierarchy(page: Page) {
  const levels = await page
    .locator("main h1, main h2, main h3")
    .evaluateAll((headings) =>
      headings
        .filter((heading) => getComputedStyle(heading).display !== "none")
        .map((heading) => Number(heading.tagName.slice(1)))
    );
  expect(levels[0]).toBe(1);
  expect(levels.filter((level) => level === 1)).toHaveLength(1);
  for (let index = 1; index < levels.length; index += 1) {
    expect(levels[index]!).toBeLessThanOrEqual(levels[index - 1]! + 1);
  }
}

async function expectLocalizedMediaAlternatives(page: Page, language: "ar" | "en") {
  const alternatives = await page
    .locator("main img:not([aria-hidden='true'])")
    .evaluateAll((images) => images.map((image) => image.getAttribute("alt") ?? ""));
  expect(alternatives.length).toBeGreaterThan(0);
  expect(alternatives.every((alternative) => Boolean(alternative.trim()))).toBe(true);
  if (language === "ar") {
    expect(alternatives.some((alternative) => /[\u0600-\u06ff]/.test(alternative))).toBe(true);
  }
}

for (const language of publicAboutLanguages) {
  for (const width of [390, 1440] as const) {
    test(`${language} About at ${width}px is axe-clean and semantically ordered`, async ({
      page
    }) => {
      await openPublicAbout(page, language, width);
      await expect(page.getByRole("banner")).toHaveCount(1);
      await expect(page.getByRole("main")).toHaveCount(1);
      await expect(page.getByRole("contentinfo")).toHaveCount(1);
      await expectPublicAboutSectionOrder(page);
      await expectHeadingHierarchy(page);
      await expectLocalizedMediaAlternatives(page, language);
      await expect(page.locator(".about-origin-timeline__rail")).toHaveAttribute("tabindex", "0");
      await expect(page.locator("[data-capability-selector]")).toHaveAttribute("role", "list");
      await expect(page.locator('[data-capability-selector] [role="listitem"]')).toHaveCount(8);
      await expect(
        page.getByRole("list", {
          name: language === "ar" ? "مراحل تطور الفكرة" : "Origin milestones"
        })
      ).toHaveCount(1);
      await expectNoHorizontalOverflow(page);

      // Offscreen sections can suspend their animations until scrolled into view.
      // Wait only for entrance fades in the initial viewport, excluding the float.
      await expect
        .poll(() =>
          page
            .locator("main .about-section")
            .evaluateAll((sections) =>
              sections
                .filter((section) => section.getBoundingClientRect().top < window.innerHeight)
                .every((section) =>
                  section
                    .getAnimations({ subtree: true })
                    .every(
                      (animation) =>
                        !(animation instanceof CSSAnimation) ||
                        !animation.animationName.includes("reveal") ||
                        animation.playState !== "running"
                    )
                )
            )
        )
        .toBe(true);

      const result = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      expect(publicBlockingAxeViolations(result.violations)).toEqual([]);
    });
  }
}
