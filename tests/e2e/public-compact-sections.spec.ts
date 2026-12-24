import { expect, test } from "@playwright/test";
import { openPublicFeatures } from "./helpers/public-features";
import {
  openPublicHome,
  publicHomeLanguages,
  suppressUnrelatedPublicPopup
} from "./helpers/public-home";

test.use({ hasTouch: true, isMobile: true });

for (const language of publicHomeLanguages) {
  test(`${language} compact ambient motion respects visibility and both banner links fit`, async ({
    page
  }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await openPublicHome(page, language, 390, 844);
    const orbit = page.locator(".home-integrations__motion");
    await orbit.scrollIntoViewIfNeeded();
    await expect(orbit).toHaveAttribute("data-orbit-state", "running");
    await expect(orbit.locator(".home-integrations__ring").first()).toHaveCSS(
      "animation-name",
      "taskedin-integration-ring-sweep"
    );
    const rays = page.locator(".home-store-falling-rays");
    await rays.scrollIntoViewIfNeeded();
    await expect(rays).toHaveAttribute("data-falling-rays-state", "running");
    await expect(orbit).toHaveAttribute("data-orbit-state", "static");
    const buttons = page.locator(".home-cta .home-cta__action-column .cms-link");
    await expect(buttons).toHaveCount(2);
    for (const width of [320, 390, 768]) {
      await page.setViewportSize({ width, height: 844 });
      await buttons.first().scrollIntoViewIfNeeded();
      const [a, b] = await buttons.evaluateAll((nodes) =>
        nodes.map((n) => {
          const { top, left, right, height } = n.getBoundingClientRect();
          return { top, left, right, height, over: n.scrollWidth - n.clientWidth };
        })
      );
      expect(Math.abs(a!.top - b!.top)).toBeLessThan(1);
      expect(a!.right <= b!.left || b!.right <= a!.left).toBeTruthy();
      for (const rect of [a!, b!]) {
        expect(rect.height).toBeGreaterThanOrEqual(44);
        expect(rect.over).toBeLessThanOrEqual(1);
      }
    }
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(rays).toHaveAttribute("data-falling-rays-state", "disabled");
    await orbit.scrollIntoViewIfNeeded();
    await expect(orbit).toHaveAttribute("data-orbit-state", "static");
  });

  test(`${language} empty feature results clear search and return focus`, async ({ page }) => {
    await suppressUnrelatedPublicPopup(page);
    await openPublicFeatures(page, language, 360, 800);
    const input = page.locator(".features-filter__search input");
    await input.fill("zz-no-such-feature-974");
    const empty = page.locator('[data-empty-results="features"]');
    await expect(empty.getByRole("status")).toBeVisible();
    await empty.getByRole("button").click();
    await expect(input).toHaveValue("");
    await expect(input).toBeFocused();
    await expect(page.locator(".features-card").first()).toBeVisible();
  });
}
