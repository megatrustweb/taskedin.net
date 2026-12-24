import { expect } from "@playwright/test";
import { adminBaseUrl, loginAsSeededAdmin } from "./helpers/admin-auth";
import {
  adminLabel,
  expectNoDocumentOverflow,
  firstRouteHref,
  setAdminLocale
} from "./helpers/admin-localization";
import { test } from "./helpers/admin-test";

test("plan creation and editing have independent responsive columns and a compact description", async ({
  page
}) => {
  test.setTimeout(165000);
  await loginAsSeededAdmin(page);
  const existing = await firstRouteHref(
    page,
    "/pricing/plans",
    /^\/pricing\/plans\/[0-9a-f-]{20,}$/i,
    25000
  );
  expect(existing).toBeTruthy();
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const locale of ["en", "ar"] as const) {
    await setAdminLocale(page, locale);
    for (const path of ["/pricing/plans/new", existing!]) {
      const kind = path.endsWith("/new") ? "new" : "edit";
      await page.goto(adminBaseUrl() + path);
      const editor = page.getByRole("region", {
        name: adminLabel("pricing.plans.editor.aria", locale)
      });
      const plan = editor.getByRole("group", {
        name: adminLabel("pricing.plans.detailsTitle", locale),
        exact: true
      });
      const modules = editor.getByRole("group", {
        name: adminLabel("pricing.plans.section.modules", locale),
        exact: true
      });
      const description = plan.locator("textarea.formatted-text-editor__input");
      await expect(description).toHaveAttribute("rows", "3", { timeout: 30000 });
      for (const width of [390, 720, 1024, 1200, 1280, 1366, 1440, 1728]) {
        await page.setViewportSize({ width, height: 970 });
        await expectNoDocumentOverflow(page);
        const measures = await description.evaluate((node) => {
          const css = getComputedStyle(node);
          const padding = parseFloat(css.paddingTop) + parseFloat(css.paddingBottom);
          return {
            lines: (node.clientHeight - padding) / parseFloat(css.lineHeight),
            minimum: (parseFloat(css.minHeight) - padding) / parseFloat(css.lineHeight)
          };
        });
        const first = (await plan.boundingBox())!;
        const second = (await modules.boundingBox())!;
        const gap = second.y - first.y;
        const overflow = await editor.evaluate((el) => el.scrollWidth - el.clientWidth);
        expect(overflow).toBeLessThanOrEqual(1);
        expect(measures.minimum).toBeCloseTo(3, 1);
        expect(measures.lines).toBeCloseTo(3, 1);
        if (width >= 1200) {
          expect(gap).toBeCloseTo(0, 0);
          expect(first.x < second.x).toBe(locale === "en");
          expect(first.width).toBeCloseTo(second.width, 0);
        }
        if (width === 390) expect(gap).toBeGreaterThan(first.height);
        if (width === 390 || width === 1440) {
          await page.evaluate(() => scrollTo(0, 0));
          await page.screenshot({
            path: test.info().outputPath(`${locale}-${kind}-${width}.png`),
            animations: "disabled"
          });
        }
      }
      const toggles = editor.locator("details > summary");
      expect(await toggles.count()).toBeGreaterThanOrEqual(5);
      for (const summary of await toggles.all()) {
        const panel = summary.locator("..");
        await summary.press("Enter");
        await expect(panel).toHaveJSProperty("open", false);
        await summary.press("Space");
        await expect(panel).toHaveJSProperty("open", true);
      }
      await page.evaluate(() => (document.body.style.zoom = "200%"));
      await expectNoDocumentOverflow(page);
      await page.evaluate(() => document.body.style.removeProperty("zoom"));
    }
  }
});

test("plan actions and feature artwork stay editable across pricing types", async ({ page }) => {
  test.setTimeout(110000);
  await loginAsSeededAdmin(page);
  await setAdminLocale(page, "en");
  await page.goto(adminBaseUrl() + "/pricing/plans/new");
  const label = (key: Parameters<typeof adminLabel>[0]) => adminLabel(key, "en");
  const editor = page.getByRole("region", { name: label("pricing.plans.editor.aria") });
  const actions = editor.getByRole("group", {
    name: label("pricing.plans.section.action"),
    exact: true
  });
  const toggle = actions.getByRole("checkbox", { name: label("pricing.mode.showTrial") });
  const destination = actions.getByRole("group", {
    name: label("pricing.plans.fields.trialDestination"),
    exact: true
  });
  const type = editor.locator('select:has(option[value="REQUEST_QUOTE"])');
  await expect(toggle).toBeChecked({ timeout: 30000 });
  for (const mode of ["REQUEST_QUOTE", "FIXED", "STARTING_FROM"]) {
    await type.selectOption(mode);
    await expect(destination).toBeVisible();
    await expect(
      actions.getByText(label("pricing.mode.trialLabel"), { exact: true })
    ).toBeVisible();
    await toggle.uncheck();
    await expect(destination).toHaveCount(0);
    await toggle.check();
  }
  await editor.getByRole("button", { name: label("pricing.plans.manual") }).click();
  const feature = editor.getByRole("button", {
    name: label("pricing.plans.featureIcon"),
    exact: true
  });
  await expect(feature.locator('[data-module-icon="badge-check"]')).toBeVisible();
  await feature.click();
  await expect(feature).toHaveAttribute("aria-expanded", "true");
  for (const width of [390, 768, 1024, 1366, 1728]) {
    await page.setViewportSize({ width, height: 940 });
    await expectNoDocumentOverflow(page);
  }
});

test("module images stay in their own compact column immediately before the name", async ({
  page
}) => {
  test.setTimeout(120000);
  await loginAsSeededAdmin(page);
  for (const locale of ["en", "ar"] as const) {
    await setAdminLocale(page, locale);
    await page.goto(adminBaseUrl() + "/pricing/modules");
    const images = page.locator('tbody td[data-column="image"]');
    await expect(images.first()).toBeVisible({ timeout: 30000 });
    for (const width of [390, 720, 1024, 1440, 1728]) {
      await page.setViewportSize({ width, height: 950 });
      await expectNoDocumentOverflow(page);
      const gaps = await images.evaluateAll((cells) =>
        cells.map((cell) => {
          const name = cell.nextElementSibling?.querySelector(".pages-table-title");
          const icon = cell.firstElementChild?.getBoundingClientRect();
          if (!name || !icon) return -1;
          const title = name.getBoundingClientRect();
          return Math.max(title.left - icon.right, icon.left - title.right);
        })
      );
      for (const gap of gaps) {
        expect(gap, `${locale} at ${width}`).toBeGreaterThanOrEqual(8);
        expect(gap, `${locale} at ${width}`).toBeLessThan(52);
      }
    }
  }
});
