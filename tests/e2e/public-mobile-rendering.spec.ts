import { expect, test } from "@playwright/test";

import { openPublicFeatureDetail } from "./helpers/public-feature-detail";
import {
  homePath,
  openPublicHome,
  publicHomeLanguages,
  suppressUnrelatedPublicPopup
} from "./helpers/public-home";

test.describe("mobile public rendering", () => {
  test.use({
    hasTouch: true,
    viewport: { width: 390, height: 844 },
    contextOptions: { reducedMotion: "reduce" }
  });

  for (const language of publicHomeLanguages) {
    test(`${language} starts the footer stars on approach and respects reduced motion`, async ({
      page
    }) => {
      await suppressUnrelatedPublicPopup(page);
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await openPublicFeatureDetail(page, language, "project-task-management", 390, 844);
      const stars = page.locator('.shell-footer > [data-stellar-background="stars"]');
      await expect(stars).toHaveAttribute("data-stellar-state", "static");
      await page.locator(".shell-footer-brand").scrollIntoViewIfNeeded();
      await expect(stars).toHaveAttribute("data-stellar-state", "running");
      const layer = stars.locator("[data-stellar-layer]").first();
      await expect(layer).toHaveCSS("animation-name", "taskedin-stellar-layer-drift");
      await expect(layer).toHaveCSS("animation-play-state", "running");
      await page.emulateMedia({ reducedMotion: "reduce" });
      await expect(stars).toHaveAttribute("data-stellar-state", "static");
      await expect(layer).toHaveCSS("animation-name", "none");
    });

    test(`${language} hydrates the menu and restores focus after a tap`, async ({ page }) => {
      await openPublicHome(page, language, 390, 844);
      const trigger = page.locator(".shell-menu-button");
      await trigger.tap();
      await expect(trigger).toHaveAttribute("aria-expanded", "true");
      await expect(page.locator("#shell-mobile-drawer a[href]").first()).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(trigger).toHaveAttribute("aria-expanded", "false");
      await expect(trigger).toBeFocused();
    });

    test(`${language} retains the CMS shell and status on a missing URL`, async ({ page }) => {
      const base = homePath(language).replace(/\/$/, "");
      const response = await page.goto(base + "/missing-public-rendering-check");
      expect(response?.status()).toBe(404);
      expect(response?.headers()["x-robots-tag"]).toContain("noindex");
      await expect(page.locator(".site-shell")).toHaveAttribute("lang", language);
      await expect(page.locator("header.shell-header")).toBeVisible();
      await expect(page.locator("main h1")).toBeVisible();
      await expect(page.locator("footer.shell-footer")).toBeVisible();
    });

    for (const javaScriptEnabled of [true, false]) {
      test.describe(`JavaScript ${javaScriptEnabled ? "on" : "off"}`, () => {
        test.use({ javaScriptEnabled });

        test(`${language} feature tour reaches the actual heading below the fold`, async ({
          page
        }) => {
          await suppressUnrelatedPublicPopup(page);
          await openPublicFeatureDetail(page, language, "project-task-management", 390, 844);
          await expect(page.locator(".shell-menu-button")).toBeVisible();
          if (!javaScriptEnabled) {
            await page.setViewportSize({ width: 1440, height: 844 });
            await expect(page.locator("header nav a").first()).toBeVisible();
            await page.setViewportSize({ width: 390, height: 844 });
          }
          const link = page.locator(".feature-detail-hero__tour-link");
          const heading = page.locator(".feature-detail-section--featureDetailMedia h2");
          await expect(link).toHaveAttribute("href", "#" + (await heading.getAttribute("id")));
          await link.tap();
          await expect(heading).toBeInViewport({ ratio: 1 });
        });
      });
    }
  }
});
