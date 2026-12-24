import { expect, test } from "@playwright/test";
import { homePath, publicHomeLanguages } from "./helpers/public-home";
import { pricingPath } from "./helpers/public-pricing";

test.describe("mobile pricing startup", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  for (const language of publicHomeLanguages) {
    test(`${language} reveals the Pricing hero before the client scripts load`, async ({
      page
    }) => {
      let release!: () => void;
      const scripts = new Promise<void>((resolve) => {
        release = resolve;
      });
      await page.route(/\/_next\/static\/chunks\/.*\.js(?:\?.*)?$/, async (route) => {
        await scripts;
        await route.continue();
      });
      try {
        await page.goto(pricingPath(language), { waitUntil: "commit" });
        const loader = page.locator("[data-public-page-loader]");
        await expect(page.locator(".pricing-page-hero h1")).toBeVisible();
        await expect(loader).toHaveAttribute("data-loader-initial", "true");
        await expect(loader).toBeHidden();
        await expect(loader).toHaveAttribute("data-loader-phase", "loading");
      } finally {
        release();
      }
      await expect(page.locator(".pricing-plans-ui")).toHaveAttribute(
        "data-pricing-enhanced",
        "true"
      );
      await expect(page.locator("[data-public-page-loader]")).toHaveAttribute(
        "data-loader-phase",
        "hidden"
      );
    });
  }

  test.describe("without JavaScript", () => {
    test.use({ javaScriptEnabled: false });
    for (const language of publicHomeLanguages) {
      test(`${language} keeps both catalogues in the visible server stream`, async ({ page }) => {
        for (const [path, grid] of [
          [homePath(language), ".home-pricing__grid"],
          [pricingPath(language), ".pricing-plan-grid"]
        ] as const) {
          await page.goto(path);
          // A large streamed boundary can leave every card in a hidden continuation.
          const offer = page.locator(`main ${grid} > article`).first();
          await expect(offer).toBeVisible();
          await offer.scrollIntoViewIfNeeded();
          await expect(offer.locator("h3")).toBeVisible();
          await expect(offer.locator("a[href]").first()).toBeVisible();
        }
      });
    }
  });
});
