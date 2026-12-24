import { expect, test } from "@playwright/test";

import {
  expectNoHorizontalOverflow,
  expectPolicyGridColumns,
  expectPublicPolicySectionOrder,
  openPublicPolicy,
  policyDirection,
  policyPath,
  primaryPolicySlugs,
  publicPolicyLanguages,
  publicPolicyWidths
} from "./helpers/public-policy";

test.describe("responsive bilingual public policy pages", () => {
  for (const slug of primaryPolicySlugs) {
    for (const language of publicPolicyLanguages) {
      for (const width of publicPolicyWidths) {
        test(`${slug} ${language} at ${width}px keeps the policy document usable`, async ({
          page
        }) => {
          await openPublicPolicy(page, language, slug, width);
          await expect(page.locator("header.shell-header")).toBeVisible();
          await expect(page.locator("footer.shell-footer")).toBeVisible();
          await expect(page.locator("main h1")).toHaveCount(1);
          await expectPublicPolicySectionOrder(page);
          await expect(page.locator(".policy-pending-notice")).toBeVisible();
          await expect(
            page
              .locator(".policy-widget")
              .filter({ hasText: /\b(TBD|CMS|placeholder)\b|نظام إدارة المحتوى/i })
          ).toHaveCount(0);
          await expect(page.locator(".policy-document__article")).toHaveAttribute("lang", language);
          await expect(page.locator(".policy-metadata dd")).toHaveCount(3);
          const rows = await page
            .locator(".policy-metadata > div")
            .evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().top));
          expect(new Set(rows).size).toBe(width < 640 ? 3 : 1);
          const headingColor = await page
            .locator(".policy-cta h2")
            .evaluate((heading) => getComputedStyle(heading).color);
          await expect(page.locator(".policy-cta .cms-formatted-text")).toHaveCSS(
            "color",
            headingColor
          );
          await expect(page.locator(".policy-toc a")).toHaveCount(8);
          const headings = await page
            .locator(".policy-document__article :is(h2,h3)")
            .evaluateAll((nodes) =>
              nodes.map((node) => ({ id: node.id, label: node.textContent }))
            );
          const targets = await page.locator(".policy-toc a").evaluateAll((nodes) =>
            nodes.map((node) => ({
              id: node.getAttribute("href")?.slice(1),
              label: node.textContent
            }))
          );
          expect(targets).toEqual(headings);
          expect(new Set(targets.map((target) => target.id)).size).toBe(targets.length);
          await expect(page.locator(".policy-related-card")).toHaveCount(4);
          await expectPolicyGridColumns(page, width);
          await expect(page.locator('main a[href="#"]')).toHaveCount(0);
          await expectNoHorizontalOverflow(page);
        });
      }
    }
  }
});

test("exact Material 3 boundaries reflow without horizontal overflow", async ({ page }) => {
  await openPublicPolicy(page, "en", "privacy-policy", 599);

  for (const width of [599, 600, 839, 840, 1199, 1200, 1599, 1600]) {
    await page.setViewportSize({ height: 1000, width });
    await expectPublicPolicySectionOrder(page);
    await expectPolicyGridColumns(page, width);
    await expectNoHorizontalOverflow(page);
  }
});

for (const language of publicPolicyLanguages) {
  for (const width of [390, 1440]) {
    test(`${language} at ${width}px supports keyboard anchors and an active reading position`, async ({
      page
    }) => {
      await openPublicPolicy(page, language, "privacy-policy", width);
      await expect(page.locator("[data-public-page-loader]")).toHaveAttribute(
        "data-loader-phase",
        "hidden"
      );
      const target = page.locator(".policy-toc a").nth(2);
      const href = await target.getAttribute("href");
      await target.focus();
      await expect(target).toBeFocused();
      await target.press("Enter");
      await expect.poll(() => new URL(page.url()).hash).toBe(href);
      await expect(target).toHaveAttribute("aria-current", "location");
      await expect(page.locator(`[id="${href?.slice(1)}"]`)).toBeInViewport();
      if (width >= 840) await expect(page.locator(".policy-toc")).toBeInViewport();
    });
  }
  test(`${language} Privacy remains complete without JavaScript`, async ({ baseURL, browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    try {
      const response = await page.goto(`${baseURL}${policyPath(language, "privacy-policy")}`, {
        waitUntil: "domcontentloaded"
      });
      expect(response?.ok()).toBe(true);
      await expect(page.locator("html")).toHaveAttribute("lang", language);
      await expect(page.locator("html")).toHaveAttribute("dir", policyDirection(language));
      await expectPublicPolicySectionOrder(page);
      await expect(page.locator(".policy-toc a")).toHaveCount(8);
      await expect(page.locator(".policy-document__article")).toBeVisible();
      await expectNoHorizontalOverflow(page);
    } finally {
      await context.close();
    }
  });
}

test("reduced motion keeps policy sections stable", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openPublicPolicy(page, "en", "privacy-policy", 1440);
  await expectPublicPolicySectionOrder(page);
  await expectNoHorizontalOverflow(page);
});

test("a 200% effective zoom viewport reflows without horizontal scrolling", async ({
  baseURL,
  browser
}) => {
  const context = await browser.newContext({
    baseURL,
    deviceScaleFactor: 2,
    viewport: { height: 500, width: 390 }
  });
  const page = await context.newPage();
  try {
    await openPublicPolicy(page, "en", "privacy-policy", 390, 500);
    await expectPublicPolicySectionOrder(page);
    await expectNoHorizontalOverflow(page);
  } finally {
    await context.close();
  }
});

test("Delivery Policy receives a bilingual smoke check", async ({ page }) => {
  for (const language of publicPolicyLanguages) {
    await openPublicPolicy(page, language, "delivery-policy", 1024);
    await expectPublicPolicySectionOrder(page);
    await expect(page.locator(".policy-toc a")).toHaveCount(2);
    await expect(page.locator(".policy-document__article :is(h2,h3)")).toHaveCount(2);
    await expect(page.locator(".policy-document__article")).toContainText(
      language === "ar" ? "دعوة الانضمام" : "invitation"
    );
  }
});
