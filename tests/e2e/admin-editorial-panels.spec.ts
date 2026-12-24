import { expect, type Locator, type Page } from "@playwright/test";
import { adminBaseUrl, loginAsSeededAdmin } from "./helpers/admin-auth";
import {
  adminLabel,
  expectNoDocumentOverflow,
  firstRouteHref,
  setAdminLocale
} from "./helpers/admin-localization";
import { test } from "./helpers/admin-test";

async function validatePanels(page: Page, first: Locator, second: Locator, rtl: boolean) {
  await expect(second).toBeVisible({ timeout: 30000 });
  for (const width of [390, 720, 1024, 1440, 1728]) {
    await page.setViewportSize({ width, height: 950 });
    await expectNoDocumentOverflow(page);
    const left = (await first.boundingBox())!;
    const right = (await second.boundingBox())!;
    if (width >= 1440) {
      expect(left.y).toBeCloseTo(right.y, 0);
      expect(left.x > right.x).toBe(rtl);
    }
    if (width === 390) expect(left.y + left.height).toBeLessThanOrEqual(right.y + 1);
    for (const panel of [first, second]) {
      expect(await panel.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    }
    if (width === 1440 && page.url().endsWith("/new")) {
      await page.locator("#page-details-form").screenshot({
        animations: "disabled",
        path: test.info().outputPath(page.url().includes("/features/") ? "feature.png" : "blog.png")
      });
    }
  }
  await page.evaluate(() => (document.body.style.zoom = "200%"));
  await expectNoDocumentOverflow(page);
  await page.evaluate(() => document.body.style.removeProperty("zoom"));
}

async function fillTitles(page: Page, locale: "ar" | "en") {
  const titles = { ar: "اختبار الواجهة", en: "Preview only" };
  const first = page.locator("#page-title-" + locale);
  await first.fill(titles[locale]);
  await first.locator("..").getByRole("button").click();
  const other = locale === "ar" ? "en" : "ar";
  await page.locator("#page-title-" + other).fill(titles[other]);
}

async function captureCreation(page: Page, scope: "blogs" | "features") {
  const submissions: unknown[] = [];
  await page.route("**/api/v1/cms/pages/" + scope, (route) => {
    submissions.push(route.request().postDataJSON());
    return route.fulfill({ status: 400, json: { message: "Test form only" } });
  });
  await page.locator("#page-details-form button[type=submit]").click();
  await expect.poll(() => submissions.length).toBe(1);
  return submissions[0];
}

for (const locale of ["ar", "en"] as const) {
  test(locale + " editorial templates and responsive creation panels", async ({ page }) => {
    test.setTimeout(150000);
    page.setDefaultTimeout(18000);
    await loginAsSeededAdmin(page);
    await setAdminLocale(page, locale);
    await page.emulateMedia({ reducedMotion: "reduce" });
    const rtl = locale === "ar";
    const basic = page.locator("#page-details-form-basic-panel");
    const feature = page.getByRole("group", {
      name: adminLabel("content.features.details.title", locale),
      exact: true
    });
    for (const scope of ["blogs", "features"] as const) {
      const edit = await firstRouteHref(
        page,
        "/" + scope,
        new RegExp("^/" + scope + "/[0-9a-f-]{20,}$", "i"),
        30000
      );
      expect(edit).toBeTruthy();
      const filter = page.getByRole("combobox", {
        name: adminLabel("pages.filters.template", locale),
        exact: true
      });
      await expect.poll(() => filter.locator("option").count()).toBeGreaterThan(1);
      const filtered = page.waitForResponse((response) => {
        const url = new URL(response.url());
        return (
          url.pathname === "/api/v1/cms/pages" &&
          url.searchParams.has("templateId") &&
          url.searchParams.get("scope") === scope
        );
      });
      const [template] = await filter.selectOption({ index: 1 });
      await expect(page).toHaveURL(new RegExp("templateId=" + template));
      const response = await filtered;
      expect(response.ok()).toBeTruthy();
      const rows: { items: Array<{ sourceTemplateId: string }> } = await response.json();
      expect(rows.items.length).toBeGreaterThan(0);
      expect(rows.items.every((row) => row.sourceTemplateId === template)).toBeTruthy();
      await expect(filter).toHaveValue(template!);
      if (scope === "features") {
        await page.goto(adminBaseUrl() + edit);
        await validatePanels(page, basic, feature, rtl);
        await expect(page.locator("form form")).toHaveCount(0);
      }
    }
    await page.goto(adminBaseUrl() + "/features/new");
    await validatePanels(page, basic, feature, rtl);
    await basic.locator("summary").press("Enter");
    await expect(basic).toHaveJSProperty("open", false);
    const search = page.locator("#page-details-form-search-panel");
    const basicBox = (await basic.boundingBox())!;
    const gap = (await search.boundingBox())!.y - basicBox.y - basicBox.height;
    expect(gap).toBeLessThan(24);
    const social = page.locator("#page-details-form-social-panel");
    const featureBox = (await feature.boundingBox())!;
    const socialBox = (await social.boundingBox())!;
    expect(socialBox.x).toBeCloseTo(featureBox.x, 0);
    expect(socialBox.y - featureBox.y - featureBox.height).toBeLessThan(24);
    await basic.locator("summary").press("Space");
    const templates = page.locator("#page-template");
    expect(await templates.locator("option").count()).toBeGreaterThan(3);
    const [templateId] = await templates.selectOption({ index: 3 });
    await feature
      .getByRole("button", {
        name: new RegExp(adminLabel("content.features.fields.icon", locale) + " ·")
      })
      .click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("searchbox").fill("kanban");
    await dialog.locator("button[aria-pressed]").click();
    const [categoryId] = await feature.locator("select:required").selectOption({ index: 1 });
    await fillTitles(page, locale);
    const details = await captureCreation(page, "features");
    expect(details).toMatchObject({
      templateId,
      categoryId,
      details: { iconKey: "kanban", iconMediaId: null }
    });

    await page.goto(adminBaseUrl() + "/blogs/new");
    const listing = page.getByRole("region", {
      name: adminLabel("content.editorial.blogListing", locale)
    });
    const taxonomy = page.getByRole("region", {
      name: adminLabel("content.editorial.blogSettings", locale)
    });
    await validatePanels(page, listing, taxonomy, rtl);
    await fillTitles(page, locale);
    await listing.locator("#readingTimeMinutesEn").fill("7");
    await listing.locator("summary").press("Enter");
    await expect(listing.locator("#readingTimeMinutesEn")).toBeHidden();
    await taxonomy.getByRole("checkbox").first().check();
    await taxonomy.locator("summary").press("Enter");
    const blog = await captureCreation(page, "blogs");
    expect(blog).toMatchObject({ readingTimeMinutesEn: 7, tagIds: [expect.any(String)] });
    expect(blog).not.toHaveProperty("expectedVersion");
  });
}
