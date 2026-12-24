import AxeBuilder from "@axe-core/playwright";
import { expect, type Locator, type Page, type Response } from "@playwright/test";
import { test } from "./helpers/admin-test";

import {
  adminBaseUrl,
  loginAsSeededAdmin,
  submitSeededAdminLogin,
  usePlaywrightPublicSite
} from "./helpers/admin-auth";
import { adminLabel } from "./helpers/admin-localization";
import {
  delayPopupPreview,
  waitForDelayedPopupPreview,
  releasePopupPreview
} from "./helpers/popup-preview-focus";

const COLOR_SCHEME_COOKIE = "taskedin.admin.color-scheme.v1";
const root = (page: Page) => page.locator("html");
const trigger = (page: Page) => page.locator("[data-admin-color-scheme-trigger]");
const option = (page: Page, mode: "light" | "dark" | "system") =>
  page.locator(`[data-admin-color-scheme-option="${mode}"]`);
const previewTrigger = (page: Page) => page.locator("[data-preview-appearance-trigger]");
const previewOption = (page: Page, mode: "admin" | "light" | "dark") =>
  page.locator(`[data-preview-appearance-option="${mode}"]`);

test.describe.configure({ mode: "serial" });

async function expectServerScheme(response: Response | null, expected: string) {
  expect(response).not.toBeNull();
  const markup = await response!.text();
  const htmlTag = markup.match(/<html\b[^>]*>/i)?.[0] ?? "";
  expect(htmlTag).toContain(`data-admin-color-scheme="${expected}"`);
  expect(markup.indexOf(htmlTag)).toBeLessThan(markup.search(/<body\b/i));
}

async function chooseScheme(page: Page, mode: "light" | "dark" | "system") {
  await trigger(page).click();
  await expect(page.getByRole("menu")).toBeVisible();
  await option(page, mode).click();
  await expect(root(page)).toHaveAttribute("data-admin-color-scheme", mode);
  await expect(option(page, mode)).toHaveAttribute("aria-checked", "true");
  const cookie = (await page.context().cookies()).find(({ name }) => name === COLOR_SCHEME_COOKIE);
  expect(cookie?.value).toBe(mode);
}

async function expectReceivesPointer(locator: Locator) {
  await locator.scrollIntoViewIfNeeded();
  await expect
    .poll(() =>
      locator.evaluate((element) => {
        const box = element.getBoundingClientRect();
        const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
        return element.contains(hit)
          ? "target"
          : `${hit?.tagName}.${hit?.className} at (${box.left}, ${box.top})`;
      })
    )
    .toBe("target");
}

async function choosePreviewScheme(page: Page, mode: "admin" | "light" | "dark") {
  await previewTrigger(page).click();
  await expect(page.locator(".visual-preview-appearance__menu")).toBeVisible();
  await previewOption(page, mode).click();
  await expect(previewOption(page, mode)).toHaveAttribute("aria-checked", "true");
}

async function fillPopupLocalizedField(page: Page, label: string, english: string, arabic: string) {
  await page.getByLabel(`${label} in English`, { exact: true }).fill(english);
  await page.getByRole("button", { name: `Switch ${label} to Arabic` }).click();
  await page.getByLabel(`${label} in Arabic`, { exact: true }).fill(arabic);
  await page.getByRole("button", { name: `Switch ${label} to English` }).click();
}

async function prepareValidPopupPreview(page: Page) {
  await fillPopupLocalizedField(page, "Internal name", "Appearance preview", "معاينة المظهر");
  await page.getByRole("tab", { name: "Content" }).click();
  await fillPopupLocalizedField(page, "Headline", "Preview headline", "عنوان المعاينة");
  const content = page.getByRole("tabpanel", { name: "Content", exact: true });
  await expect(content.getByRole("heading", { name: "Media", exact: true })).toBeVisible();
  await fillPopupLocalizedField(page, "Image alt text", "Preview image", "صورة المعاينة");

  const sharedImage = page.locator(".media-picker-field").filter({ hasText: "Shared image" });
  await sharedImage.getByRole("button", { name: "Choose media" }).click();
  const mediaDialog = page.getByRole("dialog", { name: "Choose media" });
  await mediaDialog.getByRole("button", { name: "Grid view" }).click();
  await mediaDialog.locator(".media-grid-card").first().click();
  await mediaDialog.getByRole("button", { name: "Use selected media" }).click();
}

async function loginForThemeTests(page: Page) {
  await loginAsSeededAdmin(page);
  await expect(trigger(page)).toBeVisible();
}

async function expectNoHorizontalOverflow(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          Math.max(document.body.scrollWidth, document.documentElement.scrollWidth) -
          window.innerWidth
      )
    )
    .toBeLessThanOrEqual(1);
}

async function expectOpenMenuInsideViewport(page: Page) {
  await trigger(page).click();
  const menu = page.getByRole("menu");
  await expect(menu).toBeVisible();
  const geometry = await menu.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    return { bottom: rect.bottom, left: rect.left, right: rect.right, top: rect.top };
  });
  expect(geometry.left).toBeGreaterThanOrEqual(0);
  expect(geometry.right).toBeLessThanOrEqual(await page.evaluate(() => window.innerWidth));
  expect(geometry.top).toBeGreaterThanOrEqual(0);
  expect(geometry.bottom).toBeLessThanOrEqual(await page.evaluate(() => window.innerHeight));
  await expectNoHorizontalOverflow(page);
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
}

async function adminViewTransitionAnimations(page: Page) {
  return page.evaluate(() =>
    document.getAnimations().flatMap((animation) => {
      if (!(animation instanceof CSSAnimation) || !(animation.effect instanceof KeyframeEffect)) {
        return [];
      }
      return [
        {
          name: animation.animationName,
          pseudoElement: animation.effect.pseudoElement
        }
      ];
    })
  );
}

test("missing and invalid cookies render the system preference in server HTML", async ({
  page
}) => {
  await page.context().clearCookies();
  const missingResponse = await page.goto(`${adminBaseUrl()}/login?theme-case=missing`);
  await expectServerScheme(missingResponse, "system");
  await expect(root(page)).toHaveAttribute("data-admin-color-scheme", "system");

  await page
    .context()
    .addCookies([{ name: COLOR_SCHEME_COOKIE, url: adminBaseUrl(), value: "unsupported" }]);
  const invalidResponse = await page.goto(`${adminBaseUrl()}/login?theme-case=invalid`);
  await expectServerScheme(invalidResponse, "system");
  await expect(root(page)).toHaveAttribute("data-admin-color-scheme", "system");
});

test("explicit dark and light preferences persist across protected navigation and reload", async ({
  page
}) => {
  await loginForThemeTests(page);

  for (const mode of ["dark", "light"] as const) {
    await chooseScheme(page, mode);
    await page.goto(`${adminBaseUrl()}/pages`);
    await expect(root(page)).toHaveAttribute("data-admin-color-scheme", mode);
    await expect(option(page, mode)).toHaveAttribute("aria-checked", "true");
    await page.reload();
    await expect(root(page)).toHaveAttribute("data-admin-color-scheme", mode);
    await expect(option(page, mode)).toHaveAttribute("aria-checked", "true");
  }
});

test("system preference follows the emulated operating-system color scheme", async ({ page }) => {
  await loginForThemeTests(page);
  await chooseScheme(page, "dark");
  await chooseScheme(page, "system");

  await page.emulateMedia({ colorScheme: "light" });
  const lightCanvas = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await expect(root(page)).toHaveAttribute("data-admin-color-scheme", "system");
  await expect
    .poll(() => page.evaluate(() => getComputedStyle(document.documentElement).colorScheme))
    .toBe("light");

  await page.emulateMedia({ colorScheme: "dark" });
  await expect
    .poll(() => page.evaluate(() => getComputedStyle(document.documentElement).colorScheme))
    .toBe("dark");
  const darkCanvas = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(darkCanvas).not.toBe(lightCanvas);
  await expect(root(page)).toHaveAttribute("data-admin-color-scheme", "system");
  expect(
    (await page.context().cookies()).find(({ name }) => name === COLOR_SCHEME_COOKIE)?.value
  ).toBe("system");
});

test("login and protected responses use the saved preference before application scripts run", async ({
  page
}) => {
  await page
    .context()
    .addCookies([{ name: COLOR_SCHEME_COOKIE, url: adminBaseUrl(), value: "dark" }]);
  await page.addInitScript(() => {
    const probeWindow = window as Window & { __adminFirstObservedSchemes?: string[] };
    probeWindow.__adminFirstObservedSchemes = [];
    const recordScheme = () => {
      const value = document.documentElement?.dataset.adminColorScheme;
      if (value && probeWindow.__adminFirstObservedSchemes?.length === 0) {
        probeWindow.__adminFirstObservedSchemes.push(value);
      }
    };
    new MutationObserver(recordScheme).observe(document, {
      attributeFilter: ["data-admin-color-scheme"],
      attributes: true,
      childList: true,
      subtree: true
    });
    recordScheme();
  });
  await usePlaywrightPublicSite(page);

  const sessionCheck = page.waitForResponse((response) => {
    return (
      response.request().method() === "GET" &&
      new URL(response.url()).pathname === "/api/v1/auth/session"
    );
  });
  const loginResponse = await page.goto(`${adminBaseUrl()}/login`);
  await sessionCheck;
  await expectServerScheme(loginResponse, "dark");
  expect(
    await page.evaluate(
      () =>
        (window as Window & { __adminFirstObservedSchemes?: string[] })
          .__adminFirstObservedSchemes?.[0]
    )
  ).toBe("dark");
  await submitSeededAdminLogin(page);
  await page.waitForURL(/\/dashboard(?:\?.*)?$/);
  await expect(trigger(page)).toBeVisible();

  const protectedResponse = await page.goto(`${adminBaseUrl()}/dashboard?theme-first-paint=dark`);
  await expectServerScheme(protectedResponse, "dark");
  expect(
    await page.evaluate(
      () =>
        (window as Window & { __adminFirstObservedSchemes?: string[] })
          .__adminFirstObservedSchemes?.[0]
    )
  ).toBe("dark");
});

test("appearance menu supports roving keyboard focus, selection, dismissal, and focus restore", async ({
  page
}) => {
  await loginForThemeTests(page);
  await trigger(page).focus();
  await page.keyboard.press("Enter");
  await expect(option(page, "system")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(option(page, "light")).toBeFocused();
  await page.keyboard.press("End");
  await expect(option(page, "system")).toBeFocused();
  await page.keyboard.press("Home");
  await expect(option(page, "light")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Space");
  await expect(root(page)).toHaveAttribute("data-admin-color-scheme", "dark");
  await expect(trigger(page)).toBeFocused();

  await page.keyboard.press("Enter");
  await expect(option(page, "dark")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toBeHidden();
  await expect(trigger(page)).toBeFocused();

  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("menu")).toBeHidden();

  await trigger(page).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menu")).toBeVisible();
  await page.locator("main").click({ position: { x: 16, y: 16 } });
  await expect(page.getByRole("menu")).toBeHidden();
});

test("public previews follow Admin, retain local overrides, reset on remount, and repost after reload", async ({
  page
}) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await loginForThemeTests(page);
  await chooseScheme(page, "light");

  await page.goto(`${adminBaseUrl()}/pages/blocks`);
  await page.getByPlaceholder("Search Block name, key, or style").fill("Home Hero");
  await page.getByRole("link", { name: "Edit Device Hero" }).click();
  await expect(previewTrigger(page)).toBeVisible();
  const compositionFrame = page.frameLocator("iframe.visual-preview-frame");
  await expect(compositionFrame.locator('[data-admin-preview-mode="composition"]')).toHaveCount(1, {
    timeout: 30_000
  });
  const compositionRoot = compositionFrame.locator("html");
  await expect(compositionRoot).toHaveAttribute("data-public-color-scheme", "light");

  await chooseScheme(page, "dark");
  await expect(compositionRoot).toHaveAttribute("data-public-color-scheme", "dark");
  await expect(compositionRoot).not.toHaveAttribute("data-public-theme-transition", /.+/);
  await page.locator(".composition-default-notice").getByRole("button").click();
  await choosePreviewScheme(page, "light");
  await expect(compositionRoot).toHaveAttribute("data-public-color-scheme", "light");
  await chooseScheme(page, "system");
  await expect(compositionRoot).toHaveAttribute("data-public-color-scheme", "light");
  await choosePreviewScheme(page, "admin");
  await expect(compositionRoot).toHaveAttribute("data-public-color-scheme", "system");

  await choosePreviewScheme(page, "dark");
  await previewTrigger(page).focus();
  await page.keyboard.press("Enter");
  await expect(previewOption(page, "dark")).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(previewOption(page, "light")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("menu", { name: "Preview appearance" })).toBeHidden();

  await page.reload();
  await expect(previewTrigger(page)).toBeVisible();
  await expect(previewOption(page, "admin")).toHaveAttribute("aria-checked", "true");
  await expect(compositionRoot).toHaveAttribute("data-public-color-scheme", "system");

  await page.goto(`${adminBaseUrl()}/popups/new`);
  await expect(previewTrigger(page)).toBeVisible();
  await prepareValidPopupPreview(page);
  const popupRoot = page.frameLocator("iframe.visual-preview-frame").locator("html");
  await expect(popupRoot).toHaveAttribute("data-public-color-scheme", "system");
  await choosePreviewScheme(page, "light");
  await expect(popupRoot).toHaveAttribute("data-public-color-scheme", "light");

  await page.goto(`${adminBaseUrl()}/pages/blocks`);
  await page.getByPlaceholder("Search Block name, key, or style").fill("Home Hero");
  await page.getByRole("button", { name: "Grid view", exact: true }).click();
  const heroCard = page.locator(".blocks-grid-card").filter({
    hasText: "Device Hero"
  });
  const thumbnail = heroCard.locator("iframe.block-preview-thumbnail__frame");
  await expect(thumbnail).toBeVisible();
  const thumbnailRoot = thumbnail.contentFrame().locator("html");
  await expect(thumbnailRoot).toHaveAttribute("data-public-color-scheme", "system");
  await chooseScheme(page, "dark");
  await expect(thumbnailRoot).toHaveAttribute("data-public-color-scheme", "dark");
  const thumbnailHandle = await thumbnail.elementHandle();
  const thumbnailFrame = await thumbnailHandle?.contentFrame();
  expect(thumbnailFrame).not.toBeNull();
  const thumbnailReloaded = page.waitForEvent(
    "framenavigated",
    (frame) => frame === thumbnailFrame && frame.url().includes("/admin-preview")
  );
  await thumbnail.evaluate((frame) => {
    frame.setAttribute("src", frame.getAttribute("src") ?? "");
  });
  await thumbnailReloaded;
  await expect(thumbnailRoot).toHaveAttribute("data-public-color-scheme", "dark");
});

test("delayed Popup preview rendering preserves the active editor menu and media focus return", async ({
  page
}) => {
  await delayPopupPreview(page);
  await loginForThemeTests(page);
  await page.goto(`${adminBaseUrl()}/popups/new`);
  await prepareValidPopupPreview(page);
  await expect(page.getByRole("dialog", { name: "Choose media" })).toBeHidden();
  await expect(
    page
      .locator(".media-picker-field")
      .filter({ hasText: "Shared image" })
      .getByRole("button", { name: "Replace media" })
  ).toBeFocused();
  await expect(page.frameLocator("iframe.visual-preview-frame").locator("html")).toHaveAttribute(
    "data-public-color-scheme",
    "system"
  );
  await previewTrigger(page).click();
  await expect(previewOption(page, "admin")).toBeFocused();
  await releasePopupPreview(page);
  await expect(
    page.frameLocator("iframe.visual-preview-frame").locator(".promotional-popup__dialog")
  ).toBeVisible();
  await expect(previewOption(page, "admin")).toBeFocused();
  await expect(page.locator(".visual-preview-appearance__menu")).toBeVisible();
  await previewOption(page, "light").click();
  await expect(page.frameLocator("iframe.visual-preview-frame").locator("html")).toHaveAttribute(
    "data-public-color-scheme",
    "light"
  );
});

test("Popup preview cleanup preserves focus returned to the editor before remount", async ({
  page
}) => {
  await delayPopupPreview(page);
  await loginForThemeTests(page);
  await page.goto(`${adminBaseUrl()}/popups/new`);
  await prepareValidPopupPreview(page);
  const preview = page.frameLocator("iframe.visual-preview-frame");
  await expect(preview.locator("html")).toHaveAttribute("data-public-color-scheme", "system");
  await waitForDelayedPopupPreview(page);
  await preview.locator("body").evaluate((body) => {
    const opener = document.createElement("button");
    opener.textContent = "Preview opener";
    body.append(opener);
  });
  await preview.getByRole("button", { name: "Preview opener", exact: true }).click();
  await releasePopupPreview(page);
  await expect(preview.locator(".promotional-popup__close")).toBeFocused();
  await previewTrigger(page).click();
  await expect(previewOption(page, "admin")).toBeFocused();
  const nextIdentity = "00000000-0000-4000-8000-000000000002";
  await releasePopupPreview(page, nextIdentity);
  await expect(preview.locator(".promotional-popup__dialog")).toHaveAttribute(
    "aria-labelledby",
    `popup-${nextIdentity}-title`
  );
  await expect(previewOption(page, "admin")).toBeFocused();
  await expect(page.locator(".visual-preview-appearance__menu")).toBeVisible();
  await previewOption(page, "dark").click();
  await expect(preview.locator("html")).toHaveAttribute("data-public-color-scheme", "dark");
});

test("pointer theme changes reveal the new palette from the activation point", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "no-preference" });
  await page.setViewportSize({ height: 800, width: 1_000 });
  await loginForThemeTests(page);
  await chooseScheme(page, "light");

  await trigger(page).click();
  const darkOption = option(page, "dark");
  const optionBox = await darkOption.boundingBox();
  expect(optionBox).not.toBeNull();
  await darkOption.click({ position: { x: 18, y: 16 } });

  await expect(root(page)).toHaveAttribute("data-admin-color-scheme", "dark");
  await expect(root(page)).toHaveAttribute("data-admin-theme-transition", /.+/);
  expect(await adminViewTransitionAnimations(page)).toEqual(
    expect.arrayContaining([
      {
        name: "admin-theme-reveal",
        pseudoElement: "::view-transition-new(root)"
      }
    ])
  );
  const reveal = await root(page).evaluate((element) => {
    const styles = getComputedStyle(element);
    return {
      radius: Number.parseFloat(styles.getPropertyValue("--admin-theme-reveal-radius")),
      x: Number.parseFloat(styles.getPropertyValue("--admin-theme-reveal-x")),
      y: Number.parseFloat(styles.getPropertyValue("--admin-theme-reveal-y"))
    };
  });
  expect(Math.abs(reveal.x - (optionBox!.x + 18))).toBeLessThanOrEqual(4);
  expect(Math.abs(reveal.y - (optionBox!.y + 16))).toBeLessThanOrEqual(4);
  expect(reveal.radius).toBeGreaterThanOrEqual(
    Math.hypot(Math.max(reveal.x, 1_000 - reveal.x), Math.max(reveal.y, 800 - reveal.y)) - 1
  );
  await expect(root(page)).not.toHaveAttribute("data-admin-theme-transition", /.+/, {
    timeout: 2_000
  });
});

test("reduced motion applies the selected theme without a reveal", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await loginForThemeTests(page);
  await chooseScheme(page, "light");
  await chooseScheme(page, "dark");
  await expect(root(page)).not.toHaveAttribute("data-admin-theme-transition", /.+/);
  expect(await adminViewTransitionAnimations(page)).not.toEqual(
    expect.arrayContaining([expect.objectContaining({ name: "admin-theme-reveal" })])
  );
});

async function openBlockDefaultsNotice(page: Page, locale: "en" | "ar", width: number) {
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await loginForThemeTests(page);
  await chooseScheme(page, "light");
  await page.goto(`${adminBaseUrl()}/pages/blocks`);
  await page.getByPlaceholder("Search Block name, key, or style").fill("Home Hero");
  await page.getByRole("link", { name: "Edit Device Hero" }).click();
  const notice = page.locator(".composition-default-notice");
  await expect(notice).toBeVisible();
  if ((await root(page).getAttribute("lang")) !== locale) {
    await page.locator(".admin-language-switch").click();
  }
  await expect(root(page)).toHaveAttribute("lang", locale);
  await expect(root(page)).toHaveAttribute("dir", locale === "ar" ? "rtl" : "ltr");
  await page.setViewportSize({ height: 900, width });
  await expect(notice).toBeVisible();
  return notice;
}

for (const locale of ["en", "ar"] as const) {
  for (const width of [390, 768, 1024, 1440, 1728] as const) {
    test(`appearance menu stays clickable above editor notices in ${locale} at ${width}px`, async ({
      page
    }) => {
      const notice = await openBlockDefaultsNotice(page, locale, width);
      await expectOpenMenuInsideViewport(page);
      await trigger(page).click();
      await expect(option(page, "dark")).toBeVisible();
      await expectReceivesPointer(option(page, "dark"));
      await page.screenshot({ path: test.info().outputPath(`notice-menu-${locale}-${width}.png`) });
      await option(page, "dark").click();
      await expect(root(page)).toHaveAttribute("data-admin-color-scheme", "dark");
      await expect(trigger(page)).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(option(page, "dark")).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(page.getByRole("menu")).toBeHidden();
      await expect(trigger(page)).toBeFocused();
      await page.keyboard.press("Enter");
      await page.keyboard.press("Home");
      await expect(option(page, "light")).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(root(page)).toHaveAttribute("data-admin-color-scheme", "light");
      await expect(root(page)).not.toHaveAttribute("data-admin-theme-transition", /.+/);
      await expect(trigger(page)).toBeFocused();
      expect(await trigger(page).evaluate((element) => element.matches(":focus-visible"))).toBe(
        true
      );
      await expect(notice).toBeVisible();
    });
  }
}

for (const locale of ["en", "ar"] as const) {
  test(`appearance menu stays clickable above editor notices at 200% zoom in ${locale}`, async ({
    page
  }) => {
    await openBlockDefaultsNotice(page, locale, 1728);
    await page.evaluate(() => {
      document.documentElement.style.zoom = "2";
    });
    await trigger(page).click();
    await expectReceivesPointer(option(page, "dark"));
    await page.screenshot({
      path: test.info().outputPath(`notice-menu-${locale}-zoom-200.png`)
    });
    await option(page, "dark").click();
    await expect(root(page)).toHaveAttribute("data-admin-color-scheme", "dark");
    await page.evaluate(() => {
      document.documentElement.style.removeProperty("zoom");
    });
  });
}

for (const locale of ["en", "ar"] as const) {
  for (const width of [390, 768, 1024, 1440, 1728] as const) {
    test(`preview appearance remains selectable after dismissing editor notices in ${locale} at ${width}px`, async ({
      page
    }) => {
      const notice = await openBlockDefaultsNotice(page, locale, width);
      await chooseScheme(page, "dark");
      await expect(notice).toBeVisible();
      await notice.getByRole("button").click();
      await expect(notice).toBeHidden();
      await page.setViewportSize({ height: 900, width });
      await expectReceivesPointer(previewTrigger(page));
      await choosePreviewScheme(page, "light");
      await expect(
        page.frameLocator("iframe.visual-preview-frame").locator("html")
      ).toHaveAttribute("data-public-color-scheme", "light");
      await choosePreviewScheme(page, "admin");
    });
  }
}

test("localized header preserves language, appearance, and staff order in LTR and RTL", async ({
  page
}) => {
  await loginForThemeTests(page);
  const languageSwitch = page.locator(".admin-language-switch");
  test.skip((await languageSwitch.count()) === 0, "Localized header is tested in its worktree.");

  for (const locale of ["en", "ar"] as const) {
    if ((await root(page).getAttribute("lang")) !== locale) {
      await languageSwitch.click();
    }
    await expect(root(page)).toHaveAttribute("lang", locale);
    await expect(root(page)).toHaveAttribute("dir", locale === "ar" ? "rtl" : "ltr");

    for (const width of [390, 768, 1024, 1440, 1728] as const) {
      await page.setViewportSize({ height: 900, width });
      const order = await page.locator(".admin-header-actions").evaluate((actions) => {
        const nodes = [
          actions.querySelector(".admin-language-switch")?.closest(".admin-global-tooltip-trigger"),
          actions.querySelector(".admin-color-scheme-menu-wrap"),
          actions.querySelector(".admin-staff-menu-wrap")
        ];
        const children = Array.from(actions.children);
        return nodes.map((node) => children.indexOf(node as Element));
      });
      expect(order).toEqual([0, 1, 2]);
      await expectOpenMenuInsideViewport(page);
    }

    await trigger(page).click();
    const transforms = await page
      .locator(
        ".admin-color-scheme-trigger svg:not(.admin-color-scheme-chevron), .admin-color-scheme-option svg"
      )
      .evaluateAll((icons) => icons.map((icon) => getComputedStyle(icon).transform));
    expect(transforms.every((transform) => transform === "none")).toBe(true);
    await page.keyboard.press("Escape");
  }
});

test("representative auth and protected surfaces have no serious color-contrast violations", async ({
  page
}) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.goto(`${adminBaseUrl()}/login`);
  let result = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
  expect(
    result.violations.filter(({ impact }) => impact === "serious" || impact === "critical")
  ).toEqual([]);

  await submitSeededAdminLogin(page);
  await page.waitForURL(/\/dashboard(?:\?.*)?$/);
  await chooseScheme(page, "dark");
  for (const route of ["/dashboard", "/pages", "/media", "/settings/branding"] as const) {
    await page.goto(`${adminBaseUrl()}${route}`);
    if (route === "/settings/branding") {
      await expect(
        page.getByText(adminLabel("general.sample", "en"), { exact: true })
      ).toBeVisible();
    }
    result = await new AxeBuilder({ page })
      .exclude("iframe")
      .withRules(["color-contrast"])
      .analyze();
    expect(
      result.violations.filter(({ impact }) => impact === "serious" || impact === "critical"),
      route
    ).toEqual([]);
  }
});
