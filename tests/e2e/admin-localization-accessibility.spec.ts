import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";
import { test } from "./helpers/admin-test";

import { adminBaseUrl, loginAsSeededAdmin } from "./helpers/admin-auth";
import {
  adminArchetypeRoutes,
  adminLabel,
  adminLocales,
  adminRouteWidths,
  expectAdminDocument,
  expectNoDocumentOverflow,
  firstRouteHref,
  setAdminLocale,
  switchAdminLocaleWithKeyboard
} from "./helpers/admin-localization";

test.describe.configure({ mode: "serial" });

async function expectNoSeriousAxeViolations(page: Page, include?: string) {
  let builder = new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]);
  if (include) builder = builder.include(include);
  const results = await builder.analyze();
  const blocking = results.violations.filter(
    (violation) => violation.impact === "critical" || violation.impact === "serious"
  );
  expect(blocking, JSON.stringify(blocking, null, 2)).toEqual([]);
}

async function adminLocaleTransitionAnimations(page: Page) {
  return page.evaluate(() =>
    document.getAnimations().flatMap((animation) => {
      if (!(animation instanceof CSSAnimation) || !(animation.effect instanceof KeyframeEffect)) {
        return [];
      }
      return [
        {
          firstOpacity: String(animation.effect.getKeyframes().at(0)?.opacity ?? ""),
          lastOpacity: String(animation.effect.getKeyframes().at(-1)?.opacity ?? ""),
          name: animation.animationName,
          pseudoElement: animation.effect.pseudoElement
        }
      ];
    })
  );
}

test("auth forms pass serious and critical axe checks in both locales and widths", async ({
  page
}) => {
  test.setTimeout(180_000);
  for (const locale of adminLocales) {
    await setAdminLocale(page, locale);
    for (const width of adminRouteWidths) {
      await page.setViewportSize({ height: 900, width });
      await page.goto(`${adminBaseUrl()}/login`);
      await expectAdminDocument(page, locale);
      await expectNoSeriousAxeViolations(page);
    }
  }
});

test("table, long-form, Media, popup, and Page Builder archetypes pass axe", async ({ page }) => {
  test.setTimeout(360_000);
  await loginAsSeededAdmin(page);
  const pageEditor = await firstRouteHref(page, "/pages", /^\/pages\/[0-9a-f-]{20,}$/i);
  expect(pageEditor).not.toBeNull();
  const routes = [
    adminArchetypeRoutes.table,
    adminArchetypeRoutes.longForm,
    adminArchetypeRoutes.odoo,
    adminArchetypeRoutes.odooSettings,
    adminArchetypeRoutes.media,
    adminArchetypeRoutes.popupEditor,
    pageEditor!
  ];

  for (const locale of adminLocales) {
    await setAdminLocale(page, locale);
    for (const width of adminRouteWidths) {
      await page.setViewportSize({ height: 900, width });
      for (const route of routes) {
        await page.goto(`${adminBaseUrl()}${route}`);
        await expectAdminDocument(page, locale);
        await expectNoSeriousAxeViolations(page);
        if (route === pageEditor) {
          const openBlocks = page.getByRole("button", {
            name: adminLabel("pageBuilder.actions.openBlocksLibrary", locale)
          });
          await expect(openBlocks).toBeVisible({ timeout: 30_000 });
          await openBlocks.click();
          await expect(page.getByRole("dialog")).toBeVisible();
          await expectNoSeriousAxeViolations(page, '[role="dialog"]');
          await page.keyboard.press("Escape");
        }
      }
    }
  }
});

test("keyboard switching, focus restoration, and portal direction remain accessible", async ({
  page
}) => {
  test.setTimeout(120_000);
  await loginAsSeededAdmin(page);
  await setAdminLocale(page, "en");
  await page.goto(`${adminBaseUrl()}/pages`);
  await switchAdminLocaleWithKeyboard(page, "ar");

  const languageSwitch = page.locator(".admin-language-switch");
  await languageSwitch.blur();
  await languageSwitch.focus();
  const tooltip = page.getByRole("tooltip");
  await expect(tooltip).toBeVisible();
  await expect
    .poll(() => tooltip.evaluate((element) => getComputedStyle(element).direction))
    .toBe("rtl");
  await page.keyboard.press("Escape");
  await expect(tooltip).toHaveCount(0);

  const pageEditor = await firstRouteHref(page, "/pages", /^\/pages\/[0-9a-f-]{20,}$/i);
  expect(pageEditor).not.toBeNull();
  await page.goto(`${adminBaseUrl()}${pageEditor}`);
  const openBlocks = page.getByRole("button", {
    name: adminLabel("pageBuilder.actions.openBlocksLibrary", "ar")
  });
  await openBlocks.focus();
  await openBlocks.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect
    .poll(() => dialog.evaluate((element) => getComputedStyle(element).direction))
    .toBe("rtl");
  await expect(dialog.locator(":focus")).toHaveCount(1);
  await expectNoSeriousAxeViolations(page, '[role="dialog"]');
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(openBlocks).toBeFocused();
});

test("unsaved editor dialog is localized, focus-trapped, and accessible", async ({ page }) => {
  test.setTimeout(120_000);
  await loginAsSeededAdmin(page);

  for (const locale of adminLocales) {
    await setAdminLocale(page, locale);
    await page.goto(`${adminBaseUrl()}/pages/new`);
    await expectAdminDocument(page, locale);

    const title = page.locator(`#page-title-${locale}`);
    await title.fill(`Unsaved ${locale} ${Date.now()}`);
    const back = page.getByRole("link", {
      name: adminLabel("pages.actions.back", locale)
    });
    await back.click();

    const dialog = page.getByRole("alertdialog", {
      name: adminLabel("common.editorSafety.unsaved.title", locale)
    });
    const keepEditing = dialog.getByRole("button", {
      name: adminLabel("common.editorSafety.unsaved.keepEditing", locale),
      exact: true
    });
    await expect(keepEditing).toBeFocused();
    await expect
      .poll(() => dialog.evaluate((element) => getComputedStyle(element).direction))
      .toBe(locale === "ar" ? "rtl" : "ltr");
    await expectNoSeriousAxeViolations(page, '[role="alertdialog"]');
    await page.keyboard.press("Shift+Tab");
    await expect(
      dialog.getByRole("button", { name: adminLabel("common.editorSafety.unsaved.close", locale) })
    ).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(back).toBeFocused();
    await expect(title).not.toHaveValue("");
  }
});

test("language switching moves the Admin snapshot toward the destination direction", async ({
  page
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await setAdminLocale(page, "en");
  await loginAsSeededAdmin(page);
  await page.goto(`${adminBaseUrl()}/pages`);
  const html = page.locator("html");
  const languageSwitch = page.locator(".admin-language-switch");

  await languageSwitch.click();
  await expect(html).toHaveAttribute("data-admin-locale-transition", "to-rtl");
  const rtlAnimations = await adminLocaleTransitionAnimations(page);
  expect(rtlAnimations).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        lastOpacity: "0",
        name: "admin-locale-old-to-rtl",
        pseudoElement: "::view-transition-old(root)"
      }),
      expect.objectContaining({
        firstOpacity: "0",
        name: "admin-locale-new-from-rtl",
        pseudoElement: "::view-transition-new(root)"
      })
    ])
  );
  await expectAdminDocument(page, "ar");
  await expect(languageSwitch).toBeFocused();
  await expect(html).not.toHaveAttribute("data-admin-locale-transition", /.+/, {
    timeout: 2_000
  });

  await languageSwitch.click();
  await expect(html).toHaveAttribute("data-admin-locale-transition", "to-ltr");
  const ltrAnimations = await adminLocaleTransitionAnimations(page);
  expect(ltrAnimations).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        lastOpacity: "0",
        name: "admin-locale-old-to-ltr",
        pseudoElement: "::view-transition-old(root)"
      }),
      expect.objectContaining({
        firstOpacity: "0",
        name: "admin-locale-new-from-ltr",
        pseudoElement: "::view-transition-new(root)"
      })
    ])
  );
  await expectAdminDocument(page, "en");
  await expect(languageSwitch).toBeFocused();
  await expect(html).not.toHaveAttribute("data-admin-locale-transition", /.+/, {
    timeout: 2_000
  });
});

test("reduced motion switches language without a document transition", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await setAdminLocale(page, "en");
  await loginAsSeededAdmin(page);
  await page.goto(`${adminBaseUrl()}/pages`);
  await page.locator(".admin-language-switch").click();
  await expectAdminDocument(page, "ar");
  await expect(page.locator("html")).not.toHaveAttribute("data-admin-locale-transition", /.+/);
  expect(await adminLocaleTransitionAnimations(page)).not.toEqual(
    expect.arrayContaining([expect.objectContaining({ name: /admin-locale-/ })])
  );
});

test("200% text zoom and reduced motion keep compact Arabic content usable", async ({ page }) => {
  await loginAsSeededAdmin(page);
  await setAdminLocale(page, "ar");
  await page.setViewportSize({ height: 900, width: 390 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`${adminBaseUrl()}/settings/branding`);
  await expectAdminDocument(page, "ar");
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "200%";
  });
  await expect(
    page.getByRole("heading", { name: adminLabel("settings.branding.title", "ar") })
  ).toBeVisible();
  await expectNoDocumentOverflow(page);
  expect(await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches)).toBe(
    true
  );
});
