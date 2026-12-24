import { expect, test } from "@playwright/test";

import {
  expectBreakpointNavigation,
  expectFaqActionsSafe,
  expectFaqResultCount,
  expectNoHorizontalOverflow,
  expectPublicFaqsSectionOrder,
  expectPublishedFaqs,
  faqsDirection,
  faqsPath,
  openPublicFaqs,
  publicFaqsLanguages,
  publicFaqsWidths
} from "./helpers/public-faqs";

test.describe("responsive bilingual public FAQs", () => {
  for (const language of publicFaqsLanguages) {
    for (const width of publicFaqsWidths) {
      test(`${language} at ${width}px keeps the four-section FAQ composition usable`, async ({
        page
      }) => {
        await openPublicFaqs(page, language, width);
        await expect(page.locator("header.shell-header")).toBeVisible();
        await expect(page.locator("main.site-main")).toBeVisible();
        await expect(page.locator("footer.shell-footer")).toBeVisible();
        await expect(page.locator("main h1")).toHaveCount(1);
        await expectPublicFaqsSectionOrder(page);
        await expectPublishedFaqs(page, language);
        await expect(page.locator(".faqs-next-step-card")).toHaveCount(4);
        await expectBreakpointNavigation(page, width);
        await expectFaqActionsSafe(page);
        await expectNoHorizontalOverflow(page);
      });
    }
  }
});

test("FAQ search hydrates with a stable accessible id", async ({ page }) => {
  const hydrationErrors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error" && /hydration|hydrated/iu.test(message.text())) {
      hydrationErrors.push(message.text());
    }
  });

  await openPublicFaqs(page, "en", 1440);
  const search = page.getByRole("searchbox", { name: "Search questions and answers" });
  const searchId = await search.getAttribute("id");

  expect(searchId).toMatch(/^.+-search$/u);
  await expect(page.locator(`label[for="${searchId}"]`)).toBeVisible();
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      })
  );
  expect(hydrationErrors).toEqual([]);
});

for (const width of [599, 600, 839, 840, 1199, 1200, 1599, 1600]) {
  test(`exact Material 3 boundaries reflow without horizontal overflow at ${width}px`, async ({
    page
  }) => {
    await openPublicFaqs(page, "en", width);
    await expectPublicFaqsSectionOrder(page);
    await expectBreakpointNavigation(page, width);
    await expectNoHorizontalOverflow(page);
  });
}

for (const language of publicFaqsLanguages) {
  test(`${language} search and category filters combine and remain keyboard usable`, async ({
    page
  }) => {
    await openPublicFaqs(page, language, 1440);
    const originalUrl = page.url();
    const directory = page.locator(".faqs-directory");
    const search = directory.getByRole("searchbox", {
      name: language === "ar" ? "ابحث في الأسئلة والإجابات" : "Search questions and answers"
    });
    // Questions and category membership are owned by the current CMS collection.
    const questions = directory.locator(".faqs-directory-item__question-copy");
    const total = await questions.count();
    const labels = await questions.locator(".faqs-directory-item__category").allTextContents();
    const category = labels[0];
    expect(category).toBeTruthy();
    const sample = await questions
      .filter({ has: page.locator(".faqs-directory-item__category") })
      .first()
      .locator("span:last-child")
      .innerText();
    expect(sample.trim()).not.toBe("");
    const count = labels.filter((label) => label === category).length;
    const filters = directory.locator(".faqs-directory__categories");
    const filter = filters.getByRole("button", { name: category, exact: true });
    await filter.focus();
    await page.keyboard.press("Enter");
    await expect(filter).toHaveAttribute("aria-pressed", "true");
    await expect(questions).toHaveCount(count);
    await expectFaqResultCount(page, language, count);
    await search.focus();
    await search.fill(sample);
    await expect(questions).toHaveCount(1);
    await expect(questions).toContainText(sample);
    await expectFaqResultCount(page, language, 1);
    await expect(questions.locator(".faqs-directory-item__category")).toHaveText(category);
    // The searchbox also promises matches inside answers, including collapsed ones.
    const answer = await directory.locator(".faqs-directory-item__rich-text").textContent();
    const phrase = (answer ?? "").trim().split(/\s+/u).slice(0, 5).join(" ");
    expect(phrase).not.toBe("");
    await search.fill(phrase);
    await expect(questions).toContainText([sample]);
    await directory
      .getByRole("button", { name: language === "ar" ? "مسح البحث" : "Clear search" })
      .click();
    await expect(search).toHaveValue("");
    await expect(questions).toHaveCount(count);
    await expect(filter).toHaveAttribute("aria-pressed", "true");
    await filters.getByRole("button").first().click();
    await expect(filter).toHaveAttribute("aria-pressed", "false");
    await expect(questions).toHaveCount(total);
    await expectFaqResultCount(page, language, total);
    await expect(page).toHaveURL(originalUrl);
  });

  test(`${language} answers open independently by keyboard and pointer`, async ({ page }) => {
    await openPublicFaqs(page, language, language === "ar" ? 390 : 1440);
    const rows = page.locator(".faqs-directory-item");
    const questions = rows.locator(".faqs-directory-item__question");
    // The initial number of expanded answers is configured in the directory block.
    const target = questions.last();
    const answer = rows.last().getByRole("region", { includeHidden: true });
    const firstAnswer = rows.first().locator(".faqs-directory-item__answer");
    if ((await questions.first().getAttribute("aria-expanded")) === "false") {
      await questions.first().click();
    }
    if ((await target.getAttribute("aria-expanded")) === "true") await target.click();
    await expect(questions.first()).toHaveAttribute("aria-expanded", "true");
    await expect(firstAnswer).toBeVisible();
    await expect(answer).toBeHidden();
    await target.press("Enter");
    await expect(target).toHaveAttribute("aria-expanded", "true");
    await expect(answer).toBeVisible();
    await expect(firstAnswer).toBeVisible();
    await questions.first().click();
    await expect(questions.first()).toHaveAttribute("aria-expanded", "false");
    await expect(firstAnswer).toBeHidden();
    await expect(answer).toBeVisible();
    await expectNoHorizontalOverflow(page);
  });

  test(`${language} combined filters show a localized empty state and recover`, async ({
    page
  }) => {
    await openPublicFaqs(page, language, 390);
    const directory = page.locator(".faqs-directory");
    const filters = directory.locator(".faqs-directory__categories button");
    const category = filters.last();
    await category.click();
    await expect(category).toHaveAttribute("aria-pressed", "true");
    const rows = directory.locator(".faqs-directory-item");
    const count = await rows.count();
    expect(count).toBeGreaterThan(0);
    await directory
      .getByRole("searchbox")
      .fill(language === "ar" ? "لا يوجد سؤال كهذا" : "unmatched-faq-9876");
    await expect(directory.getByRole("status")).toContainText(
      language === "ar" ? "لا توجد أسئلة مطابقة" : "No matching questions"
    );
    await expect(rows).toHaveCount(0);
    await expectFaqResultCount(page, language, 0);
    await directory
      .getByRole("button", { name: language === "ar" ? "مسح البحث" : "Clear search" })
      .click();
    await expect(category).toHaveAttribute("aria-pressed", "true");
    await expect(rows).toHaveCount(count);
    await expectFaqResultCount(page, language, count);
    await expectNoHorizontalOverflow(page);
  });
}

test("reduced motion keeps the complete FAQ page visible", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openPublicFaqs(page, "en", 1440);
  await expectPublicFaqsSectionOrder(page);
  await expectPublishedFaqs(page, "en");
  expect(
    await page
      .locator(".faqs-section [data-motion-boundary], .contact-section [data-motion-boundary]")
      .evaluateAll((nodes) =>
        nodes.every((node) => node.getAttribute("data-motion-enhanced") === "false")
      )
  ).toBe(true);
  await expectNoHorizontalOverflow(page);
});

for (const language of publicFaqsLanguages) {
  test(`${language} FAQs remain complete without JavaScript`, async ({ baseURL, browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    try {
      const response = await page.goto(`${baseURL}${faqsPath(language)}`, {
        waitUntil: "domcontentloaded"
      });
      expect(response?.ok()).toBe(true);
      await expect(page.locator("html")).toHaveAttribute("lang", language);
      await expect(page.locator("html")).toHaveAttribute("dir", faqsDirection(language));
      await expectPublicFaqsSectionOrder(page);
      await expectPublishedFaqs(page, language);
      await expect(page.locator(".faqs-directory-item__answer:not(:visible)")).toHaveCount(0);
      await expect(page.locator(".faqs-cta")).toBeVisible();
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
    await openPublicFaqs(page, "en", 390, 500);
    await expectPublicFaqsSectionOrder(page);
    await expectNoHorizontalOverflow(page);
  } finally {
    await context.close();
  }
});
