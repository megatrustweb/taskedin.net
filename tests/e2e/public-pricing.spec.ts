import { expect, test } from "@playwright/test";

import {
  expectBreakpointNavigation,
  expectNoHorizontalOverflow,
  expectPricingActionsSafe,
  expectedPlanRows,
  expectPlanModes,
  expectQuoteDialog,
  expectPublicPricingSectionOrder,
  openPublicPricing,
  pricingDirection,
  pricingPath,
  publicPricingLanguages,
  publicPricingWidths,
  publishedPlanCount
} from "./helpers/public-pricing";

test.describe("responsive bilingual public Pricing", () => {
  for (const language of publicPricingLanguages) {
    for (const width of publicPricingWidths) {
      test(`${language} at ${width}px keeps the six-section Pricing composition usable`, async ({
        page
      }) => {
        await openPublicPricing(page, language, width);
        await expect(page.locator("header.shell-header")).toBeVisible();
        await expect(page.locator("main.site-main")).toBeVisible();
        await expect(page.locator("footer.shell-footer")).toBeVisible();
        await expect(page.locator("main h1")).toHaveCount(1);
        await expectPublicPricingSectionOrder(page);
        await expect(page.locator(".pricing-comparison__table")).toHaveCount(1);
        await expect(page.locator(".pricing-comparison__group")).toHaveCount(3);
        await expectBreakpointNavigation(page, width);
        await expectPricingActionsSafe(page);
        const { quotes } = await expectPlanModes(page.locator(".pricing-plans-ui"));
        if (await quotes.count()) await expectQuoteDialog(page, quotes.first());
        await expectNoHorizontalOverflow(page);
      });
    }
  }
});

test("plan actions and the billing period switch are keyboard operable", async ({ page }) => {
  await openPublicPricing(page, "en", 1440);
  const { hasPrices, toggle, quotes } = await expectPlanModes(page.locator(".pricing-plans-ui"));
  if (!hasPrices) return expectQuoteDialog(page, quotes.last());
  const monthly = page.getByRole("button", { name: "Monthly", exact: true });
  const yearly = page.getByRole("button", { name: "Yearly", exact: true });
  await expect(yearly).toHaveAttribute("aria-pressed", "true");
  await expect(toggle).toHaveAttribute("data-period", "yearly");
  const activePosition = () =>
    toggle.evaluate((element) =>
      parseFloat(getComputedStyle(element, "::before").insetInlineStart)
    );
  const yearlyPosition = await activePosition();
  await monthly.focus();
  await page.keyboard.press("Enter");
  await expect(monthly).toHaveAttribute("aria-pressed", "true");
  await expect(yearly).toHaveAttribute("aria-pressed", "false");
  await expect(toggle).toHaveAttribute("data-period", "monthly");
  const monthlyPosition = await monthly.evaluate((button: HTMLButtonElement) => button.offsetLeft);
  expect(monthlyPosition).toBeLessThan(yearlyPosition);
  await expect.poll(activePosition).toBeCloseTo(monthlyPosition, 1);
});

test("pricing interactions preserve the cards and viewport", async ({ page }) => {
  await openPublicPricing(page, "en", 1440, 900);
  const { hasPrices, toggle, cards, quotes, priced } = await expectPlanModes(
    page.locator(".pricing-plans-ui")
  );
  const control = hasPrices ? toggle : quotes.first().locator('button[aria-haspopup="dialog"]');
  await control.scrollIntoViewIfNeeded();
  const before = {
    amounts: await priced
      .locator(".pricing-price-counter")
      .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("data-pricing-amount"))),
    heights: await cards.evaluateAll((nodes) =>
      nodes.map((node) => Math.round(node.getBoundingClientRect().height))
    ),
    scrollY: await page.evaluate(() => window.scrollY)
  };

  if (hasPrices) {
    await page.getByRole("button", { name: "Monthly", exact: true }).click();
    await expect(toggle).toHaveAttribute("data-period", "monthly");
  } else {
    await expectQuoteDialog(page, quotes.first());
  }
  await page.waitForTimeout(500);

  const after = {
    amounts: await priced
      .locator(".pricing-price-counter")
      .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("data-pricing-amount"))),
    heights: await cards.evaluateAll((nodes) =>
      nodes.map((node) => Math.round(node.getBoundingClientRect().height))
    ),
    scrollY: await page.evaluate(() => window.scrollY)
  };
  if (hasPrices) expect(after.amounts).not.toEqual(before.amounts);
  expect(after.heights).toEqual(before.heights);
  expect(Math.abs(after.scrollY - before.scrollY)).toBeLessThanOrEqual(1);
});

for (const language of publicPricingLanguages) {
  test(`${language} keeps a quote opened before hydration when the form arrives`, async ({
    page
  }) => {
    let release!: () => void;
    const scripts = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route("**/*", async (route) => {
      if (route.request().resourceType() === "script") await scripts;
      await route.continue();
    });
    const dialog = page.locator("dialog[open]");
    let initialUrl: string;
    try {
      await page.goto(pricingPath(language), { waitUntil: "commit" });
      await expect(page.locator(".pricing-plan-card")).toHaveCount(
        await publishedPlanCount(page, "pricing_plans")
      );
      // A localized slug may redirect before the visitor opens the quote.
      await expect(page.locator("html")).toHaveAttribute("lang", language);
      initialUrl = page.url();
      const trigger = page.locator('button[command="show-modal"]').first();
      test.skip(!(await trigger.count()), "The active catalogue contains no quote plans.");
      test.skip(
        !(await trigger.evaluate((el) => "commandForElement" in el)),
        "No native dialog commands."
      );
      await trigger.press("Enter");
      await expect(dialog).toBeVisible();
    } finally {
      release();
    }
    await expect(dialog.getByRole("combobox")).toBeVisible();
    expect(page.url()).toBe(initialUrl);
  });

  test(`${language} quote request validates and retries a simulated submit with the same key`, async ({
    page
  }) => {
    const sent: Record<string, unknown>[] = [];
    await page.route("**/public/forms/service-request", async (route) => {
      sent.push(route.request().postDataJSON() as Record<string, unknown>);
      await route.fulfill(
        sent.length === 1
          ? { status: 503, json: {} }
          : { status: 201, json: { id: "quote-reference" } }
      );
    });
    await openPublicPricing(page, language, 390, 844);
    const { quotes } = await expectPlanModes(page.locator(".pricing-plans-ui"));
    test.skip(!(await quotes.count()), "The active catalogue contains no quote plans.");
    await quotes.first().locator('button[aria-haspopup="dialog"]').click();
    const dialog = page.getByRole("dialog");
    const submit = dialog.locator('button[type="submit"]');
    await submit.click();
    await expect(dialog.locator("[aria-invalid=true]")).toHaveCount(6);
    await expect(dialog.locator('input[name="fullName"]')).toBeFocused();
    expect(sent).toHaveLength(0);
    for (const [name, value] of Object.entries({
      fullName: "Example Person",
      companyName: "Example Team",
      email: "team@example.test",
      phone: "+20 100 000 0000",
      teamSize: "12"
    }))
      await dialog.locator(`input[name="${name}"]`).fill(value);
    const country = dialog.getByRole("combobox");
    await country.click();
    await expect(dialog.getByRole("option")).toHaveCount(249);
    await country.fill("zzzzz");
    await expect(dialog.getByRole("option")).toHaveCount(0);
    await country.press("Escape");
    await expect(dialog).toBeVisible();
    await expect(country).toHaveAttribute("aria-expanded", "false");
    await country.fill(language === "ar" ? "Egypt" : "مصر");
    const egypt = dialog.locator('[data-country="EG"]');
    await expect(egypt.locator("[data-flag-emoji], [data-flag-fallback]")).toBeVisible();
    if (language === "ar") await country.press("Enter");
    else await egypt.click();
    await expect(dialog.locator('[name="country"]')).toHaveValue("EG");
    const modules = dialog.getByRole("checkbox");
    if (await modules.count()) await modules.first().check();
    await submit.click();
    await expect(dialog.getByRole("alert")).toBeVisible();
    await submit.click();
    await expect(dialog.getByRole("status")).toContainText("quote-reference");
    expect(sent).toHaveLength(2);
    expect(sent[0]).toEqual(sent[1]);
    expect(sent[0]).toMatchObject({
      pricingPlanId: expect.any(String),
      teamSize: 12,
      country: "EG",
      idempotencyKey: expect.stringMatching(/^[0-9a-f-]{14}4[0-9a-f-]{21}$/i)
    });
    expect(sent[0]).not.toHaveProperty("requestTypeId");
  });

  test(`${language} shows the first offer and a full plan alongside the compact comparison labels`, async ({
    page
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openPublicPricing(page, language, 390, 844);
    await expect(
      page.locator(".pricing-price-counter,[data-quote-summary] > strong").first()
    ).toBeInViewport({ ratio: 1 });
    const scroller = page.locator(".pricing-comparison__scroller");
    await scroller.focus();
    await expect(scroller).toBeFocused();
    expect(await scroller.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(
      true
    );
    const headers = scroller.locator("thead").getByRole("columnheader");
    await expect(headers).toHaveCount((await publishedPlanCount(page, "comparison_table")) + 1);
    await headers.first().scrollIntoViewIfNeeded();
    await expect(headers.nth(1)).toBeInViewport({ ratio: 1 });
    const label = await headers.first().boundingBox();
    await scroller.evaluate((element) => {
      element.scrollLeft =
        (getComputedStyle(element).direction === "rtl" ? -1 : 1) * element.scrollWidth;
    });
    await expect(headers.last()).toBeInViewport({ ratio: 1 });
    expect((await headers.first().boundingBox())?.x).toEqual(label?.x);
    await expectNoHorizontalOverflow(page);
  });

  test(`${language} aligns desktop plan actions and opens the next FAQ by keyboard`, async ({
    page
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openPublicPricing(page, language, 1440, 900);
    await expect(
      page.locator(".pricing-price-counter,[data-quote-summary] > strong").first()
    ).toBeInViewport({ ratio: 1 });
    const actions = page.locator(".pricing-plan-card__action");
    const count = await publishedPlanCount(page, "pricing_plans");
    await expect(actions).toHaveCount(count);
    const tops = await actions.evaluateAll((items) =>
      items.map((item) => Math.round(item.getBoundingClientRect().top))
    );
    expect([...new Set(tops)].map((y) => tops.filter((top) => top === y).length)).toEqual(
      expectedPlanRows(count, 1440)
    );
    const question = page.locator('.pricing-page-faq button[aria-expanded="false"]').first();
    const id = await question.getAttribute("aria-controls");
    await question.focus();
    await page.keyboard.press("Enter");
    await expect(page.locator(`[id="${id}"]`)).toBeVisible();
  });
}

test("reduced motion keeps all Pricing content visible", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openPublicPricing(page, "en", 1440);
  await expectPublicPricingSectionOrder(page);
  await expect(page.locator(".pricing-plan-card")).toHaveCount(
    await publishedPlanCount(page, "pricing_plans")
  );
  expect(
    await page
      .locator(".pricing-page-section [data-motion-boundary]")
      .evaluateAll((nodes) =>
        nodes.every((node) => node.getAttribute("data-motion-enhanced") === "false")
      )
  ).toBe(true);
  await expectNoHorizontalOverflow(page);
});

for (const language of publicPricingLanguages) {
  test(`${language} Pricing remains complete without JavaScript`, async ({ baseURL, browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    try {
      const response = await page.goto(`${baseURL}${pricingPath(language)}`, {
        waitUntil: "domcontentloaded"
      });
      expect(response?.ok()).toBe(true);
      await expect(page.locator("html")).toHaveAttribute("lang", language);
      await expect(page.locator("html")).toHaveAttribute("dir", pricingDirection(language));
      await expectPublicPricingSectionOrder(page);
      const { quotes } = await expectPlanModes(page.locator(".pricing-plans-ui"));
      for (const card of await quotes.all()) {
        await expect(card.locator('button[aria-haspopup="dialog"]')).toBeHidden();
        const fallback = card.locator("noscript a");
        await expect(fallback).toBeVisible();
        await expect(fallback).toHaveAttribute("href", /^\/(?!\/)[^?#]+$/);
      }
      await expect(page.locator(".pricing-comparison__table")).toHaveCount(1);
      await expect(page.locator(".pricing-page-cta")).toBeVisible();
      await expect(page.locator("footer.shell-footer")).toBeVisible();
      await expectNoHorizontalOverflow(page);
    } finally {
      await context.close();
    }
  });
}

test("a 200% effective zoom viewport reflows without page-level horizontal scrolling", async ({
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
    await openPublicPricing(page, "en", 390, 500);
    await expectPublicPricingSectionOrder(page);
    await expectNoHorizontalOverflow(page);
  } finally {
    await context.close();
  }
});
