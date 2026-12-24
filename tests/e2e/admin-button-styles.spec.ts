import AxeBuilder from "@axe-core/playwright";
import { expect, type Locator } from "@playwright/test";
import { blockButtonStyles } from "../../packages/shared-types-validation/src/button-styles";
import { adminBaseUrl, loginAsSeededAdmin } from "./helpers/admin-auth";
import {
  adminLabel,
  adminLocales,
  expectAdminDocument,
  setAdminLocale
} from "./helpers/admin-localization";
import { test } from "./helpers/admin-test";

async function expectNoOverflow(element: Locator) {
  expect(await element.evaluate((node) => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(
    1
  );
}

for (const locale of adminLocales) {
  test(`${locale} button styles support search, inheritance and history without saving`, async ({
    page
  }) => {
    test.setTimeout(120_000);
    await loginAsSeededAdmin(page);
    await setAdminLocale(page, locale);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 1440, height: 960 });
    await page.goto(adminBaseUrl() + "/pages/blocks");
    await expectAdminDocument(page, locale);
    const name = locale === "ar" ? "مقدمة بأجهزة" : "Device Hero";
    await page.getByPlaceholder(adminLabel("pageBuilder.blocks.filters.search", locale)).fill(name);
    const edit = (locale === "ar" ? "تعديل " : "Edit ") + name;
    await page.getByRole("link", { name: edit, exact: true }).click();
    await page
      .getByRole("tab", { name: adminLabel("pageBuilder.inspector.tab.style", locale) })
      .click({ timeout: 35_000 });
    const section = { name: adminLabel("widgets.buttons.title", locale) };
    const panel = page.getByRole("region", section);
    const primary = panel.getByRole("button", {
      name: adminLabel("widgets.buttons.primary", locale)
    });
    const original = await primary.locator("[data-style]").getAttribute("data-style");
    const style = original === "headerOutline" ? "headerPrimary" : "headerOutline";
    const dialog = page.getByRole("dialog", section);
    const search = dialog.getByRole("searchbox");
    const choices = dialog.locator("button[value]");
    await primary.press("Enter");
    await expect(search).toBeFocused();
    await expect(choices).toHaveCount(blockButtonStyles.length);
    await expect(dialog.locator('button[aria-pressed="true"]')).toHaveAttribute("value", original!);
    await search.fill(locale === "ar" ? "Logo Orbit" : "مدار شعارات");
    await expect(choices).toHaveCount(1);
    await expect(choices).toHaveAttribute("value", "sectionPrimary");
    await search.fill("nonexistent-style");
    await expect(dialog.getByRole("status")).toBeVisible();
    await search.fill(locale === "ar" ? "header" : "الترويسة");
    await expect(choices).toHaveCount(2);
    const option = dialog.getByRole("button", {
      name: adminLabel(`widgets.buttons.${style}`, locale)
    });
    await option.press("Enter");
    await expect(primary).toBeFocused();
    await expect(primary.locator("[data-style]")).toHaveAttribute("data-style", style);
    const rendered = page
      .frameLocator("iframe.visual-preview-frame")
      .locator(".home-hero__copy .cms-link--primary");
    await expect(rendered).toHaveClass(new RegExp(`block-button--${style}\\b`), {
      timeout: 30_000
    });
    await expect(rendered).toHaveCSS("border-radius", "6px");
    await expect(rendered).toHaveCSS("min-block-size", "48px");
    const undo = page.locator("[data-history-action=undo]:visible").first();
    await undo.click();
    await expect(primary).toBeFocused();
    await expect(primary.locator("[data-style]")).toHaveAttribute("data-style", original!);
    await page.locator("[data-history-action=redo]:visible").first().click();
    await expect(primary).toBeFocused();
    await expect(primary.locator("[data-style]")).toHaveAttribute("data-style", style);
    await primary.click();
    await expect(search).toHaveValue("");
    await expect(option).toHaveAttribute("aria-pressed", "true");
    await dialog
      .getByRole("button", { name: adminLabel("widgets.buttons.original", locale) })
      .click();
    await expect(primary.locator("[data-style]")).toHaveAttribute("data-style", "heroPrimary");
    await expect(rendered).toHaveCSS("border-radius", "999px");
    await primary.click();
    await expect(dialog.locator('button[aria-pressed="true"]')).toHaveAttribute(
      "value",
      "heroPrimary"
    );
    await page.keyboard.press("Escape");
    for (const width of [1600, 1200, 840, 600, 390]) {
      await page.setViewportSize({ width, height: 940 });
      const dark = width === 600 || width === 1200;
      await page.emulateMedia({ colorScheme: dark ? "dark" : "light", reducedMotion: "reduce" });
      await expectNoOverflow(panel);
      if (width === 1600 || width === 390) {
        await panel.screenshot({ path: test.info().outputPath(`picker-${locale}-${width}.png`) });
      }
      await primary.click();
      await expect(search).toBeFocused();
      await expectNoOverflow(dialog);
      await expectNoOverflow(choices.first());
      await expectNoOverflow(choices.last());
      if (width === 1200 || width === 1600) {
        const audit = await new AxeBuilder({ page }).include('[role="dialog"]').analyze();
        expect(
          audit.violations.flatMap((violation) =>
            violation.nodes.map((node) => [violation.id, node.target, node.failureSummary])
          )
        ).toEqual([]);
      }
      if (width === 1200 || width === 1600 || width === 390) {
        await dialog.screenshot({ path: test.info().outputPath(`gallery-${locale}-${width}.png`) });
      }
      if (width === 390) {
        await dialog.evaluate((element) => (element.style.zoom = "2"));
        await expectNoOverflow(dialog);
        await expectNoOverflow(choices.first());
      }
      await page.keyboard.press("Escape");
      await expect(primary).toBeFocused();
    }
  });
}
