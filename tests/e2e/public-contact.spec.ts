import { expect, test } from "@playwright/test";

import {
  contactDirection,
  contactPath,
  expectBreakpointNavigation,
  expectContactActionsSafe,
  expectContactSectionsPainted,
  expectNoHorizontalOverflow,
  expectPublicContactSectionOrder,
  openPublicContact,
  publicContactLanguages,
  publicContactWidths
} from "./helpers/public-contact";

test.describe("responsive bilingual public Contact", () => {
  for (const language of publicContactLanguages) {
    for (const width of publicContactWidths) {
      test(`${language} at ${width}px keeps the four-section Contact composition usable`, async ({
        page
      }) => {
        await openPublicContact(page, language, width);
        await expect(page.locator("header.shell-header")).toBeVisible();
        await expect(page.locator("main.site-main")).toBeVisible();
        await expect(page.locator("footer.shell-footer")).toBeVisible();
        await expect(page.locator("main h1")).toHaveCount(1);
        await expectPublicContactSectionOrder(page);
        await expect(page.locator(".contact-detail-card").first()).toBeVisible();
        await expect(
          page
            .locator(".contact-widget")
            .filter({ hasText: /\b(TBD|CMS|Odoo)\b|نظام المحتوى|ستظهر البيانات بعد نشرها/i })
        ).toHaveCount(0);
        await expect(page.locator(".contact-help-card")).toHaveCount(4);
        await expect(page.locator('.contact-form input[role="combobox"]')).toBeVisible();
        const form = page.locator(".contact-service__form-panel");
        const guide = page.locator(".contact-service__trust");
        await expect(guide).toBeVisible();
        const panelBox = (await form.boundingBox())!;
        const guideBox = (await guide.boundingBox())!;
        // CMS layout controls can stack or reverse the panels at any breakpoint.
        const gap = Math.max(
          guideBox.y - panelBox.y - panelBox.height,
          panelBox.y - guideBox.y - guideBox.height,
          guideBox.x - panelBox.x - panelBox.width,
          panelBox.x - guideBox.x - guideBox.width
        );
        expect(gap).toBeGreaterThan(10);
        await expect
          .poll(() => page.locator('.contact-form input[name="requestTypeId"]').count())
          .toBeGreaterThan(0);
        await expectBreakpointNavigation(page, width);
        await expectContactActionsSafe(page);
        await expectContactSectionsPainted(page);
        await expectNoHorizontalOverflow(page);
      });
    }
  }
});

for (const width of [599, 600, 839, 840, 1199, 1200, 1599, 1600]) {
  test(`exact Material 3 boundaries reflow without horizontal overflow at ${width}px`, async ({
    page
  }) => {
    await openPublicContact(page, "en", width);
    await expectPublicContactSectionOrder(page);
    await expectBreakpointNavigation(page, width);
    await expectNoHorizontalOverflow(page);
  });
}

test("the strict form validates and retries the same intent after a lost reply", async ({
  page
}) => {
  let submitted: Record<string, unknown> | undefined;
  const keys: unknown[] = [];
  await page.route("**/api/v1/public/forms/service-request", async (route) => {
    submitted = route.request().postDataJSON() as Record<string, unknown>;
    keys.push(submitted.idempotencyKey);
    if (keys.length === 1) return route.abort("failed");
    await route.fulfill({
      body: JSON.stringify({ id: "submission-test", odooSyncStatus: "PENDING", status: "NEW" }),
      contentType: "application/json",
      status: 201
    });
  });
  await openPublicContact(page, "en", 1440);
  const send = page.locator(".contact-form__submit");
  await send.click();
  await expect(page.locator(".contact-form__status--error")).toContainText(
    "Review the highlighted fields"
  );

  await expect(page.locator('.contact-form input[name="fullName"]')).toBeFocused();
  await page.locator('input[name="fullName"]').fill("Taskedin QA");
  await page.locator('input[name="email"]').fill("qa@example.test");
  await page.locator('.contact-form input[role="combobox"]').fill("Egypt");
  await page.locator('.contact-form [data-country="EG"]').click();
  await page.locator('.contact-form input[name="city"]').press("Tab");
  await expect(page.locator('.contact-form input[name="requestTypeId"]').first()).toBeFocused();
  const requestType = page.locator(".contact-form__request-chip").first();
  await requestType.scrollIntoViewIfNeeded();
  await requestType.click();
  await expect(requestType.locator('input[name="requestTypeId"]')).toBeChecked();
  await page
    .locator('textarea[name="message"]')
    .fill("Please help our operations team evaluate the Taskedin service.");
  await send.click();
  await expect(page.locator(".contact-form__status--error")).toBeVisible();
  await send.click();

  await expect(page.getByRole("status").filter({ hasText: "Your request was sent" })).toBeVisible();
  await expect(page.locator('.contact-form input[role="combobox"]')).toHaveValue("");
  await expect(page.locator('.contact-form select[name="country"]')).toHaveValue("");
  expect(keys).toEqual([submitted?.idempotencyKey, submitted?.idempotencyKey]);
  expect(submitted).toMatchObject({
    country: "EG",
    email: "qa@example.test",
    fullName: "Taskedin QA"
  });
  expect(String(submitted?.requestTypeId)).toMatch(/^[0-9a-f-]{36}$/i);
  expect(String(submitted?.idempotencyKey)).toMatch(
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
  );
  expect(String(submitted?.message).length).toBeGreaterThanOrEqual(20);
});

test("contact actions expose only configured channels and lead to the form", async ({ page }) => {
  await openPublicContact(page, "en", 1440);
  await expect(page.locator(".contact-details")).not.toContainText(
    "Details will appear once published."
  );
  await expect(page.locator('.contact-detail-card a[href^="mailto:"]')).toHaveAttribute(
    "href",
    /^mailto:[^\s@]+@[^\s@]+$/
  );
  await expect(page.locator(".contact-socials a").first()).toBeVisible();
  await page.locator('.contact-hero a[href="#contact-request"]').click();
  await expect(page).toHaveURL(/#contact-request$/);
  await expect(page.locator("#contact-request h2")).toBeInViewport();
  await expect(page.locator("#contact-request .contact-form")).toBeInViewport();
  await expect(page.locator("main")).not.toContainText("10 Example Street");
});

test("reduced motion keeps the complete Contact page visible", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openPublicContact(page, "en", 1440);
  await expectPublicContactSectionOrder(page);
  expect(
    await page
      .locator(".contact-section [data-motion-boundary]")
      .evaluateAll((nodes) =>
        nodes.every((node) => node.getAttribute("data-motion-enhanced") === "false")
      )
  ).toBe(true);
  await expectNoHorizontalOverflow(page);
});

for (const language of publicContactLanguages) {
  test(`${language} Contact uses footer channels, automatic field directions and local country search`, async ({
    page
  }) => {
    await openPublicContact(page, language, 390, 844);
    const form = page.locator(".contact-form");
    const links = (selector: string) =>
      page.locator(selector).evaluateAll((nodes) =>
        nodes.map((node) => ({
          href: node.getAttribute("href"),
          target: node.getAttribute("target"),
          brand:
            node.querySelector("svg")?.getAttribute("data-social-brand") ??
            node.querySelector("img")?.getAttribute("src"),
          label: node.textContent?.trim()
        }))
      );
    const footer = await links(".shell-footer-socials a");
    const social = await links(".contact-socials a");
    expect(footer.length).toBeGreaterThan(0);
    expect(social.slice(0, footer.length)).toEqual(footer);
    expect(new Set(social.map((link) => link.href)).size).toBe(social.length);
    await expect(
      page.locator(".contact-service__trust-list .checklist-mark").first()
    ).toBeVisible();
    const localizedDir = contactDirection(language);
    const fullName = form.locator('[name="fullName"]');
    await fullName.focus();
    for (const field of ["fullName", "email", "phone", "companyName", "city", "message"]) {
      const control = form.locator(`[name="${field}"]`);
      await expect(control).toHaveCSS("direction", localizedDir);
      await control.fill(
        field === "email" ? "qa@example.test" : field === "phone" ? "+20 100 000 0000" : "Team"
      );
      await expect(control).toHaveCSS("direction", "ltr");
      if (!["email", "phone"].includes(field)) {
        await control.fill("فريق المشروع");
        await expect(control).toHaveCSS("direction", "rtl");
      }
      await control.fill("");
      await expect(control).toHaveCSS("direction", localizedDir);
    }
    const picker = form.getByRole("combobox");
    await picker.click();
    await expect(form.getByRole("option")).toHaveCount(249);
    await expect(picker).toHaveCSS("direction", localizedDir);
    await picker.fill("zzzzzzzz");
    await expect(form.getByRole("option")).toHaveCount(0);
    await picker.press("Escape");
    await picker.fill(language === "ar" ? "Egypt" : "مصر");
    await expect(picker).toHaveCSS("direction", language === "ar" ? "ltr" : "rtl");
    const egypt = form.locator('[data-country="EG"]');
    await expect(egypt.locator("[data-flag-emoji]")).toBeVisible();
    await expect(egypt.locator("[data-flag-emoji]")).toHaveText("🇪🇬");
    await picker.press("Enter");
    await expect(form.locator("[data-flag-emoji]")).toHaveText("🇪🇬");
    await expect(form.locator('[name="country"]')).toHaveValue("EG");
    await picker.click();
    await picker.press("Escape");
    await expect(form.locator('[name="country"]')).toHaveValue("EG");
    await expectNoHorizontalOverflow(page);
  });

  test(`${language} Contact remains complete without JavaScript`, async ({ baseURL, browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    try {
      const response = await page.goto(`${baseURL}${contactPath(language)}`, {
        waitUntil: "domcontentloaded"
      });
      expect(response?.ok()).toBe(true);
      await expect(page.locator("html")).toHaveAttribute("lang", language);
      await expect(page.locator("html")).toHaveAttribute("dir", contactDirection(language));
      await expectPublicContactSectionOrder(page);
      await expect(page.locator(".contact-form")).toBeVisible();
      await expect(page.locator('.contact-form select[name="country"]')).toBeVisible();
      await expect(page.locator(".contact-help-card")).toHaveCount(4);
      await expect(page.locator("footer.shell-footer")).toBeVisible();
      await expectNoHorizontalOverflow(page);
    } finally {
      await context.close();
    }
  });
}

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
    await openPublicContact(page, "en", 390, 500);
    await expectPublicContactSectionOrder(page);
    await expectNoHorizontalOverflow(page);
  } finally {
    await context.close();
  }
});
