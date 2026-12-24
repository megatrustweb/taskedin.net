import AxeBuilder from "@axe-core/playwright";
import { expectedPlanRows, expectPlanModes } from "./helpers/public-pricing";
import { expect, test, type Page } from "@playwright/test";

import { publicBlockingAxeViolations } from "../../apps/public-website/src/testing/public-accessibility-policy";

import {
  expectCompletePublicHomeComposition,
  expectNoHorizontalOverflow,
  openPublicHome,
  publicHomeLanguages,
  type PublicHomeLanguage
} from "./helpers/public-home";

test.use({ contextOptions: { reducedMotion: "reduce" } });

async function settleMotionForAxe(page: Page) {
  await page.addStyleTag({
    content:
      "*,*::before,*::after{animation:none!important;transition:none!important}.site-main>.home-section{content-visibility:visible!important}"
  });
  // Scroll the lazy gallery into view so the audit sees its interactive state.
  const gallery = page.locator(".home-solution-slider").first();
  if (await gallery.count()) {
    await gallery.scrollIntoViewIfNeeded();
    await expect(gallery).toHaveAttribute("data-slider-enhanced", "true");
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  }
  await page.locator("[data-motion-boundary]").evaluateAll((boundaries) => {
    for (const boundary of boundaries) {
      boundary.setAttribute("data-motion-state", "revealed");
    }
  });
  await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())));
}

async function expectHeadingHierarchy(page: Page) {
  const levels = await page
    .locator("main h1, main h2, main h3, main h4, main h5, main h6")
    .evaluateAll((headings) =>
      headings
        .filter((heading) => {
          const style = window.getComputedStyle(heading);
          return style.display !== "none" && style.visibility !== "hidden";
        })
        .map((heading) => Number(heading.tagName.slice(1)))
    );

  expect(levels.length).toBeGreaterThan(0);
  expect(levels[0]).toBe(1);
  expect(levels.filter((level) => level === 1)).toHaveLength(1);
  for (let index = 1; index < levels.length; index += 1) {
    expect(levels[index]!).toBeLessThanOrEqual(levels[index - 1]! + 1);
  }
}

async function expectNamedControlsAndStates(page: Page) {
  const unnamedButtons = await page.getByRole("button").evaluateAll(
    (buttons) =>
      buttons.filter((button) => {
        const ariaLabel = button.getAttribute("aria-label")?.trim();
        const text = button.textContent?.trim();
        return !ariaLabel && !text;
      }).length
  );
  expect(unnamedButtons).toBe(0);

  const languageControl = page.locator(".shell-header-tool--language a");
  const appearanceControl = page.locator("[data-public-color-scheme-trigger]");
  await expect(languageControl).toHaveAttribute("aria-describedby", "shell-language-tooltip");
  await expect(appearanceControl).toHaveAttribute("aria-describedby", "shell-appearance-tooltip");
  await expect(appearanceControl).toHaveAttribute("aria-haspopup", "menu");
  await expect(appearanceControl).not.toHaveAttribute("aria-disabled", "true");
  await expect(page.locator("[data-public-color-scheme-option]")).toHaveCount(3);
  await appearanceControl.focus();
  await expect(appearanceControl).toBeFocused();
  await expect(page.locator("#shell-language-tooltip")).toHaveAttribute("role", "tooltip");
  await expect(page.locator("#shell-appearance-tooltip")).toHaveAttribute("role", "tooltip");

  for (const tablist of await page.getByRole("tablist").all()) {
    const tabs = tablist.getByRole("tab");
    await expect(tabs).not.toHaveCount(0);
    const selected = await tabs.evaluateAll(
      (nodes) => nodes.filter((node) => node.getAttribute("aria-selected") === "true").length
    );
    expect(selected).toBe(1);
  }

  const questions = page.locator(".home-faq__question");
  for (let index = 0; index < (await questions.count()); index += 1) {
    const question = questions.nth(index);
    await expect(question).toHaveAttribute("aria-controls", /.+/);
    await expect(question).toHaveAttribute("aria-expanded", /true|false/);
    await expect(page.locator(`#${await question.getAttribute("aria-controls")}`)).toHaveAttribute(
      "role",
      "region"
    );
  }

  const carousels = page.locator('.home-carousel[role="region"]');
  await expect(carousels).not.toHaveCount(0);
  for (const carousel of await carousels.all()) {
    await expect(carousel).toHaveAttribute("aria-label", /.+/);
    await expect(carousel.locator(".home-carousel__control")).toHaveCount(2);
  }

  const paginatedCarousels = carousels.filter({
    has: page.locator("[data-carousel-page]")
  });
  await expect(paginatedCarousels).not.toHaveCount(0);
  for (const carousel of await paginatedCarousels.all()) {
    await expect(carousel.locator("[data-carousel-page]").first()).toHaveAttribute(
      "aria-label",
      /.+/
    );
  }
}

async function expectLocalizedMediaAlternatives(page: Page, language: PublicHomeLanguage) {
  const media = await page.locator("main img").evaluateAll((images) =>
    images.map((image) => ({
      alternative: image.getAttribute("alt"),
      decorative: image.getAttribute("aria-hidden") === "true"
    }))
  );
  expect(media.length).toBeGreaterThan(0);
  expect(media.every(({ alternative }) => alternative !== null)).toBe(true);

  const meaningfulAlternatives = media
    .filter(({ decorative }) => !decorative)
    .map(({ alternative }) => alternative ?? "");
  expect(meaningfulAlternatives.length).toBeGreaterThan(0);
  expect(meaningfulAlternatives.every((alternative) => Boolean(alternative.trim()))).toBe(true);
  if (language === "ar") {
    expect(meaningfulAlternatives.some((alternative) => /[\u0600-\u06ff]/.test(alternative))).toBe(
      true
    );
  }

  const decorativeAlternatives = media
    .filter(({ decorative }) => decorative)
    .map(({ alternative }) => alternative ?? "");
  expect(decorativeAlternatives.every((alternative) => alternative === "")).toBe(true);
}

async function expectKeyboardFocusVisible(page: Page) {
  await page.locator("body").click({ position: { x: 1, y: 1 } });
  await page.keyboard.press("Tab");
  const focusStyle = await page.evaluate(() => {
    const active = document.activeElement;
    if (!(active instanceof HTMLElement)) return null;
    const style = window.getComputedStyle(active);
    return {
      boxShadow: style.boxShadow,
      outlineStyle: style.outlineStyle,
      outlineWidth: Number.parseFloat(style.outlineWidth)
    };
  });

  expect(focusStyle).not.toBeNull();
  expect(
    (focusStyle?.outlineStyle !== "none" && (focusStyle?.outlineWidth ?? 0) > 0) ||
      focusStyle?.boxShadow !== "none"
  ).toBe(true);
}

for (const language of publicHomeLanguages) {
  for (const width of [390, 1440] as const) {
    test(`${language} Home at ${width}px has no serious or critical accessibility violations`, async ({
      page
    }) => {
      await openPublicHome(page, language, width);
      await expect(page.getByRole("banner")).toHaveCount(1);
      await expect(page.getByRole("main")).toHaveCount(1);
      await expect(page.getByRole("contentinfo")).toHaveCount(1);
      if (width < 840) {
        await page.locator(".shell-menu-button").click();
        await expect(page.getByRole("navigation").first()).toBeVisible();
        await page.locator(".shell-drawer-close").click();
      } else {
        await expect(page.getByRole("navigation").first()).toBeVisible();
      }
      await expectCompletePublicHomeComposition(page);
      await expectHeadingHierarchy(page);
      await expectNamedControlsAndStates(page);
      await expectLocalizedMediaAlternatives(page, language);
      await expectKeyboardFocusVisible(page);
      await expectNoHorizontalOverflow(page);
      await settleMotionForAxe(page);

      const result = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      const blocking = publicBlockingAxeViolations(result.violations);
      expect(blocking).toEqual([]);
    });
  }
}

for (const language of publicHomeLanguages) {
  for (const width of [390, 768, 1024, 1440, 1728] as const) {
    test(`${language} Home pricing at ${width}px has no serious or critical accessibility violations`, async ({
      page
    }) => {
      await openPublicHome(page, language, width);
      const section = page.locator(".home-pricing");
      await section.scrollIntoViewIfNeeded();
      const { cards, hasPrices, toggle } = await expectPlanModes(section);
      const count = await cards.count();
      await expect(section.locator(".home-pricing__card")).toHaveCount(count);
      await expectNoHorizontalOverflow(page);

      if (hasPrices) {
        const toggleGeometry = await toggle.evaluate((toggle) => {
          const indicator = window.getComputedStyle(toggle, "::before");
          return {
            height: Math.round(toggle.getBoundingClientRect().height),
            indicatorRadius: indicator.borderRadius,
            outerRadius: window.getComputedStyle(toggle).borderRadius
          };
        });
        expect(toggleGeometry.height).toBeLessThanOrEqual(50);
        expect(toggleGeometry.indicatorRadius).toBe(toggleGeometry.outerRadius);
      }

      if (width >= 840 || (count >= 4 && width >= 600)) {
        const geometry = await cards.evaluateAll((nodes) =>
          nodes.map((card) => {
            const bounds = card.getBoundingClientRect();
            const features =
              card.querySelector(".home-pricing__modules") ??
              card.querySelector(".home-pricing__features");
            const action = card.querySelector(":scope > .cms-link");
            const footer = action ?? card.querySelector(":scope > [data-plan-trial] > .cms-link");
            return {
              footerBottom: footer ? footer.getBoundingClientRect().bottom : null,
              actionGap:
                features && action
                  ? Math.round(
                      action.getBoundingClientRect().top - features.getBoundingClientRect().bottom
                    )
                  : null,
              top: Math.round(bounds.top),
              height: Math.round(bounds.height)
            };
          })
        );
        const rows = expectedPlanRows(count, width);
        const tops = [...new Set(geometry.map(({ top }) => top))];
        expect(tops).toHaveLength(rows.length);
        for (const [i, top] of tops.entries()) {
          const row = geometry.filter((card) => card.top === top);
          expect(row).toHaveLength(rows[i]!);
          expect(new Set(row.map(({ height }) => height)).size).toBe(1);
          const bottoms = row.flatMap(({ footerBottom }) =>
            footerBottom === null ? [] : [footerBottom]
          );
          if (bottoms.length > 1)
            expect(Math.max(...bottoms) - Math.min(...bottoms)).toBeLessThanOrEqual(1);
        }
        for (const { actionGap } of geometry) {
          if (actionGap !== null) expect(actionGap).toBeGreaterThanOrEqual(17);
        }
      }
      await settleMotionForAxe(page);

      const result = await new AxeBuilder({ page })
        .include(".home-pricing")
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      const blocking = publicBlockingAxeViolations(result.violations);
      expect(blocking).toEqual([]);
    });
  }
}

for (const language of publicHomeLanguages) {
  for (const width of [390, 1440] as const) {
    test(`${language} Features Wheel V2 at ${width}px has no serious or critical accessibility violations`, async ({
      page
    }) => {
      await openPublicHome(page, language, width);
      const sectionSelectors = [".home-section--cards_grid--featuresWheelV2"] as const;

      for (const selector of sectionSelectors) {
        const section = page.locator(selector);
        await section.scrollIntoViewIfNeeded();
        if (width < 840) {
          await expect(section.locator(".features-wheel-compact-stack")).toBeVisible();
          await expect(section.locator(".features-wheel-compact-stack__item")).toHaveCount(9);
          await expect(section.getByRole("tablist")).toBeHidden();
          await expect(section.getByRole("tabpanel")).toBeHidden();
        } else {
          await expect(section.locator(".features-wheel-compact-stack")).toBeHidden();
          await expect(section.getByRole("tablist")).toHaveCount(1);
          await expect(section.getByRole("tabpanel")).toHaveCount(1);
        }
        await settleMotionForAxe(page);

        const result = await new AxeBuilder({ page }).include(selector).analyze();
        const blocking = publicBlockingAxeViolations(result.violations);
        expect(blocking).toEqual([]);
      }
    });
  }
}

for (const language of publicHomeLanguages) {
  for (const width of [390, 1440] as const) {
    test(`${language} Integrations at ${width}px has no serious or critical accessibility violations`, async ({
      page
    }) => {
      await openPublicHome(page, language, width);
      const section = page.locator(".home-section--logo_grid--integrationsOrbit");
      await section.scrollIntoViewIfNeeded();
      await expect(section.locator(".home-integrations__node")).toHaveCount(6);
      await settleMotionForAxe(page);

      const result = await new AxeBuilder({ page })
        .include(".home-section--logo_grid--integrationsOrbit")
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      const blocking = publicBlockingAxeViolations(result.violations);
      expect(blocking).toEqual([]);
    });
  }
}
