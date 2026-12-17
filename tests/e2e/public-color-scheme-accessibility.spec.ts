import AxeBuilder from "@axe-core/playwright";
import { expect, request as playwrightRequest, test, type Page } from "@playwright/test";

import { publicBlockingAxeViolations } from "../../apps/public-website/src/testing/public-accessibility-policy";

import { createPopupCampaignFixture } from "./helpers/popup-campaign";
import {
  expectPublicRoutePainted,
  publicColorSchemeRoot,
  setPublicColorScheme
} from "./helpers/public-color-scheme";
import { contactPath } from "./helpers/public-contact";
import { expectNoHorizontalOverflow, homePath } from "./helpers/public-home";
import { policyPath } from "./helpers/public-policy";
import { pricingPath } from "./helpers/public-pricing";

test.describe.configure({ mode: "serial" });
test.use({ colorScheme: "dark", contextOptions: { reducedMotion: "reduce" } });

async function settleForAxe(page: Page) {
  const hiddenLoader = page.locator(
    '[data-public-page-loader][data-loader-phase="hidden"][aria-hidden="true"]'
  );
  await expect(hiddenLoader).toHaveAttribute("aria-busy", "false");
  await page.addStyleTag({
    content:
      "*,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}.site-main>.home-section{content-visibility:visible!important}"
  });
  // Scroll the lazy gallery into view so the audit sees its interactive state.
  const gallery = page.locator(".home-solution-slider").first();
  if (await gallery.count()) {
    await gallery.scrollIntoViewIfNeeded();
    await expect(gallery).toHaveAttribute("data-slider-enhanced", "true");
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  }
  await page.locator("[data-motion-boundary]").evaluateAll((boundaries) => {
    for (const boundary of boundaries) boundary.setAttribute("data-motion-state", "revealed");
  });
}

async function expectNoSeriousOrCriticalViolations(page: Page, label: string) {
  await settleForAxe(page);
  const result = await new AxeBuilder({ page })
    .exclude("iframe")
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(publicBlockingAxeViolations(result.violations), label).toEqual([]);
}

test("representative Dark shell, form, table, rich-text, and error surfaces pass Axe", async ({
  page
}) => {
  test.setTimeout(180_000);
  await setPublicColorScheme(page.context(), "dark");
  for (const route of [
    { label: "Home shell", path: homePath("en"), width: 1440 },
    { label: "Contact form", path: contactPath("ar"), width: 390 },
    { label: "Pricing table", path: pricingPath("en"), width: 1024 },
    {
      label: "Policy rich text",
      path: policyPath("ar", "privacy-policy"),
      width: 768
    },
    { label: "Not found", path: "/en/dark-accessibility-not-found", status: 404, width: 390 }
  ] as const) {
    await expectPublicRoutePainted(page, route);
    await expectNoSeriousOrCriticalViolations(page, route.label);
  }
});

test("Dark popup dialog passes Axe with the background interaction boundary intact", async ({
  page
}) => {
  const api = await playwrightRequest.newContext();
  const fixture = await createPopupCampaignFixture(api, {
    delayMs: 0,
    label: "public-color-scheme-a11y",
    targetPurpose: "PRICING"
  });
  try {
    await setPublicColorScheme(page.context(), "dark");
    await page.goto(fixture.targetPath.en, { waitUntil: "load" });
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(publicColorSchemeRoot(page)).toHaveAttribute("data-public-color-scheme", "dark");
    await expectNoSeriousOrCriticalViolations(page, "promotional popup");
  } finally {
    await fixture.cleanup();
    await api.dispose();
  }
});

test("200% zoom-equivalent viewport reflows Dark content without horizontal overflow", async ({
  page
}) => {
  await setPublicColorScheme(page.context(), "dark");
  await page.setViewportSize({ height: 900, width: 640 });
  await page.goto(contactPath("en"), { waitUntil: "domcontentloaded" });
  await expect(page.locator(".contact-form")).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test("Dark and RTL never invert or mirror protected logos, product media, badges, or QR pixels", async ({
  page
}) => {
  await setPublicColorScheme(page.context(), "dark");
  await page.setViewportSize({ height: 1000, width: 1440 });
  await page.goto(homePath("ar"), { waitUntil: "domcontentloaded" });
  await expect(publicColorSchemeRoot(page)).toHaveAttribute("dir", "rtl");

  const protectedMedia = page.locator(
    '.shell-brand img, .cms-media img, .home-store-badge-artwork, [data-color-scheme-boundary="fixed-light"] svg'
  );
  await expect(protectedMedia).not.toHaveCount(0);
  const styles = await protectedMedia.evaluateAll((elements) =>
    elements.map((element) => {
      const style = getComputedStyle(element);
      const matrix = style.transform === "none" ? null : new DOMMatrixReadOnly(style.transform);
      return {
        filter: style.filter,
        mirrored: matrix ? matrix.a * matrix.d - matrix.b * matrix.c < 0 : false
      };
    })
  );
  expect(styles.some(({ filter }) => /invert\(|grayscale\(/.test(filter))).toBe(false);
  expect(styles.some(({ mirrored }) => mirrored)).toBe(false);

  const duplicateLogoNames = await page
    .locator('a:has(img[src*="taskedin"]), a:has(img[src*="Taskedin"])')
    .evaluateAll((links) =>
      links.flatMap((link) => {
        const imageAlternative = link.querySelector("img")?.getAttribute("alt")?.trim() ?? "";
        const explicitName = link.getAttribute("aria-label")?.trim() ?? "";
        const visibleText = Array.from(link.childNodes)
          .filter((node) => node.nodeType === Node.TEXT_NODE)
          .map((node) => node.textContent?.trim() ?? "")
          .join("");
        const sources = [imageAlternative, explicitName, visibleText].filter(Boolean);
        return sources.length > 1 ? [{ sources }] : [];
      })
    );
  expect(duplicateLogoNames).toEqual([]);
});
