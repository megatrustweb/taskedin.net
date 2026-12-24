import { expect } from "@playwright/test";
import { adminBaseUrl, loginAsSeededAdmin } from "./helpers/admin-auth";
import {
  adminLabel,
  expectNoDocumentOverflow,
  firstRouteHref,
  setAdminLocale
} from "./helpers/admin-localization";
import { test } from "./helpers/admin-test";

function item(id: string, nameEn: string, nameAr: string) {
  return { id, nameEn, nameAr, slugAr: nameAr, slugEn: nameEn, ordering: 0 };
}
const categories = [item("a", "Teamwork", "العمل الجماعي"), item("b", "Productivity", "الإنتاجية")];
const tags = [
  item("t", "Time management", "إدارة الوقت"),
  item("p", "Planning", "التخطيط"),
  item("f", "Focus", "التركيز"),
  item("d", "Delegation", "التفويض"),
  item("r", "Remote work", "العمل عن بُعد"),
  item("o", "Operations", "العمليات")
];

for (const locale of ["ar", "en"] as const) {
  test(locale + " article metadata panels and searchable blog assignments", async ({ page }) => {
    test.setTimeout(110000);
    page.setDefaultTimeout(16000);
    await loginAsSeededAdmin(page);
    await setAdminLocale(page, locale);
    const path = await firstRouteHref(page, "/blogs", /^\/blogs\/[0-9a-f-]{20,}$/i, 25000);
    expect(path).toBeTruthy();
    const post = {
      id: "sample",
      publishedAt: await page.evaluate(() => new Date(2021, 0, 15, 10, 30, 45, 123).toISOString()),
      isFeatured: false,
      featuredOrder: 0,
      excerptEn: "A simple way to plan your week and give each task a clear owner.",
      excerptAr: "طريقة بسيطة لتخطيط الأسبوع وتحديد المسؤول عن كل مهمة.",
      authorNameAr: "فريق التحرير",
      authorNameEn: "Editorial team",
      ctaLabelAr: "اقرأ المقال",
      ctaLabelEn: "Read article",
      readingTimeMinutesAr: 5,
      readingTimeMinutesEn: 4,
      categoryId: "a",
      tags: [{ tag: tags[0] }]
    };
    await page.route("**/api/v1/content/blog-categories", (route) =>
      route.fulfill({ json: categories })
    );
    await page.route("**/api/v1/content/blog-tags", (route) => route.fulfill({ json: tags }));
    await page.route("**/api/v1/cms/pages" + path + "/settings", (route) =>
      route.fulfill({ json: { post } })
    );
    const submissions: unknown[] = [];
    const pageId = path!.split("/").at(-1);
    await page.route("**/api/v1/cms/pages/" + pageId + "/editorial", (route) => {
      if (route.request().method() !== "POST") return route.continue();
      submissions.push(route.request().postDataJSON());
      return route.fulfill({ json: { saved: true } });
    });
    await page.goto(adminBaseUrl() + path);
    const details = page.getByRole("region", {
      name: adminLabel("content.editorial.blogListing", locale)
    });
    const taxonomy = page.getByRole("region", {
      name: adminLabel("content.editorial.blogSettings", locale)
    });
    await expect(details).toBeVisible({ timeout: 30000 });
    // Blog metadata now participates in the page-wide draft operation.
    const form = details.locator("..").filter({ has: taxonomy });
    const save = page.locator(".page-editor-header").getByRole("button", {
      name: adminLabel("pageBuilder.actions.draft", locale)
    });
    await expect(save).toBeDisabled();
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const width of [390, 720, 1024, 1440, 1728]) {
      await page.setViewportSize({ width, height: 970 });
      await expectNoDocumentOverflow(page);
      const first = await details.boundingBox();
      const next = await taxonomy.boundingBox();
      expect(first).toBeTruthy();
      expect(next).toBeTruthy();
      if (width >= 1440) {
        expect(first!.y).toBeCloseTo(next!.y, 0);
        expect(first!.x < next!.x).toBe(locale === "en");
      }
      if (width === 390) expect(first!.y + first!.height).toBeLessThanOrEqual(next!.y);
      for (const card of [details, taxonomy])
        expect(await card.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
      if (width === 1440 || width === 390) {
        // Leave room for the sticky page header above the complete form.
        await page.setViewportSize({
          width,
          height: Math.ceil((await form.boundingBox())!.height) + 450
        });
        await form.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
        await form.screenshot({
          animations: "disabled",
          path: test.info().outputPath("metadata-" + locale + "-" + width + ".png")
        });
      }
    }
    await page.evaluate(() => (document.body.style.zoom = "200%"));
    await expectNoDocumentOverflow(page);
    await page.evaluate(() => document.body.style.removeProperty("zoom"));
    // The editor shows browser-local minutes. Only a changed date enters the draft.
    const date = page.getByLabel(adminLabel("content.blog.fields.publishedAt", locale), {
      exact: true
    });
    await expect(date).toHaveAttribute("type", "datetime-local");
    await expect(date).toHaveValue("2021-01-15T10:30");
    await expect(page.locator('input[name="scheduledAt"]')).toHaveCount(0);
    await date.fill("2999-01-15T12:45");
    await expect(date).toHaveAttribute("aria-invalid", "true");
    await expect(page.locator("#blog-published-at-error")).toHaveText(
      adminLabel("content.blog.validation.pastPublication", locale)
    );
    await page
      .getByRole("button", {
        name: adminLabel("content.blog.publication.restore", locale),
        exact: true
      })
      .click();
    await expect(date).toHaveValue("2021-01-15T10:30");
    await expect(date).toHaveAttribute("aria-invalid", "false");
    await date.fill("2020-01-14T08:24");
    await expect(date).toHaveAttribute("aria-invalid", "false");
    const expectedInstant = await page.evaluate(() => new Date(2020, 0, 14, 8, 24).toISOString());
    const choose = taxonomy.getByRole("button", {
      name: adminLabel("content.blog.fields.category", locale),
      exact: true
    });
    await choose.press("ArrowDown");
    const category = page.getByRole("combobox", {
      name: new RegExp(adminLabel("content.blog.fields.category", locale))
    });
    await category.fill(locale === "ar" ? "Productivity" : "الإنتاجية");
    await category.press("Enter");
    await expect(choose).toContainText(locale === "ar" ? "الإنتاجية" : "Productivity");
    const search = taxonomy.getByRole("searchbox");
    await search.fill("No results");
    await search.press("Enter");
    await expect(taxonomy.getByText(adminLabel("common.picker.empty", locale))).toBeVisible();
    await search.fill(locale === "ar" ? "Planning" : "التخطيط");
    const match = taxonomy.getByRole("checkbox");
    await expect(match).toHaveCount(1);
    await match.press("Space");
    await expect(match).toBeChecked();
    await taxonomy
      .getByRole("button", {
        name: locale === "ar" ? "إزالة وسم إدارة الوقت" : "Remove tag Time management"
      })
      .click();
    await expect(search).toBeFocused();
    await search.fill("");
    await expect(taxonomy.getByRole("checkbox", { checked: true })).toHaveCount(1);
    await expect(save).toBeEnabled();
    expect(submissions).toHaveLength(0);
    await save.click();
    await expect.poll(() => submissions.length).toBe(1);
    expect(submissions[0]).not.toHaveProperty("blog.scheduledAt");
    expect(submissions[0]).toMatchObject({
      intent: "draft",
      blog: {
        publishedAt: expectedInstant,
        categoryId: "b",
        tagIds: ["p"],
        authorNameAr: post.authorNameAr,
        authorNameEn: post.authorNameEn,
        excerptAr: post.excerptAr,
        excerptEn: post.excerptEn
      }
    });
  });
}
