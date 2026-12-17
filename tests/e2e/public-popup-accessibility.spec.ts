import AxeBuilder from "@axe-core/playwright";
import {
  expect,
  request as playwrightRequest,
  test,
  type APIRequestContext,
  type Page
} from "@playwright/test";

import { publicBlockingAxeViolations } from "../../apps/public-website/src/testing/public-accessibility-policy";

import { createPopupCampaignFixture, type PopupCampaignFixture } from "./helpers/popup-campaign";

const widths = [390, 600, 768, 840, 1024, 1200, 1440, 1600, 1728] as const;
const languages = ["ar", "en"] as const;
let fixture: PopupCampaignFixture;
let contactFixture: PopupCampaignFixture;
let apiRequest: APIRequestContext;

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  apiRequest = await playwrightRequest.newContext();
  fixture = await createPopupCampaignFixture(apiRequest, {
    delayMs: 0,
    label: "public-accessibility",
    priority: 600,
    targetPurpose: "ABOUT"
  });
  contactFixture = await createPopupCampaignFixture(apiRequest, {
    delayMs: 0,
    kind: "CONTACT_FORM",
    label: "public-contact-accessibility",
    targetPurpose: "CONTACT"
  });
});

test.afterAll(async () => {
  await contactFixture?.cleanup();
  await fixture?.cleanup();
  await apiRequest?.dispose();
});

for (const language of languages) {
  for (const width of widths) {
    test(`${language} popup at ${width}px stays viewport-safe with the approved logical layout`, async ({
      page
    }) => {
      await page.setViewportSize({ width, height: 1000 });
      await openPopup(page, language);
      const portal = page.locator(".promotional-popup");
      const dialog = page.getByRole("dialog");
      await expect(portal).toHaveAttribute("lang", language);
      await expect(portal).toHaveAttribute("dir", language === "ar" ? "rtl" : "ltr");
      const layout = await page.evaluate(() => {
        const dialog = document.querySelector<HTMLElement>(".promotional-popup__dialog")!;
        const content = document.querySelector<HTMLElement>(".promotional-popup__content")!;
        const media = document.querySelector<HTMLElement>(".promotional-popup__media")!;
        return {
          content: content.getBoundingClientRect().toJSON(),
          dialog: dialog.getBoundingClientRect().toJSON(),
          media: media.getBoundingClientRect().toJSON(),
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
        };
      });
      expect(layout.overflow).toBeLessThanOrEqual(1);
      expect(layout.dialog.left).toBeGreaterThanOrEqual(0);
      expect(layout.dialog.right).toBeLessThanOrEqual(width + 1);
      if (width < 840) {
        expect(layout.media.bottom).toBeLessThanOrEqual(layout.content.top + 1);
      } else if (language === "ar") {
        expect(layout.content.left).toBeGreaterThan(layout.media.left);
      } else {
        expect(layout.content.left).toBeLessThan(layout.media.left);
      }
      await expect(dialog.getByRole("button", { name: closeLabel(language) })).toBeVisible();
    });
  }
}

test("keyboard focus, Escape, backdrop behavior, inertness, and names are accessible", async ({
  page
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openPopup(page, "en");
  const dialog = page.getByRole("dialog");
  const close = dialog.getByRole("button", { name: "Close popup" });
  const choice = dialog.getByRole("checkbox", { name: "Don't show again" });
  await expect(close).toBeFocused();
  await expect(dialog).toHaveAttribute("aria-labelledby", /popup-.+-title/);
  await expect(dialog).toHaveAttribute("aria-describedby", /popup-.+-description/);
  await expect(page.locator(".site-shell")).toHaveAttribute("aria-hidden", "true");
  expect(
    await page.locator(".site-shell").evaluate((element) => (element as HTMLElement).inert)
  ).toBe(true);
  expect(await page.evaluate(() => document.body.style.overflow)).toBe("hidden");

  await page.keyboard.press("Shift+Tab");
  await expect(choice).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(close).toBeFocused();
  expect(await close.evaluate((element) => getComputedStyle(element).outlineStyle)).not.toBe(
    "none"
  );

  await dialog.getByRole("heading").click();
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  expect(
    await page.locator(".site-shell").evaluate((element) => (element as HTMLElement).inert)
  ).toBe(false);
  await expect(page.locator(".site-shell")).not.toHaveAttribute("aria-hidden", "true");
  expect(await page.evaluate(() => document.body.style.overflow)).toBe("");

  await clearDismissalAndReload(page);
  await expect(page.getByRole("dialog")).toBeVisible();
  // Wait until the freshly mounted backdrop can receive the pointer, including
  // after reloads where the public page loader is still leaving.
  await page.locator(".promotional-popup__backdrop").click({ position: { x: 3, y: 3 } });
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("the open modal is axe-clean and reduced motion removes entry animation", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1024, height: 900 });
  await openPopup(page, "ar");
  await expect(page.locator(".promotional-popup__dialog")).toHaveCSS("animation-name", "none");
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(publicBlockingAxeViolations(result.violations)).toEqual([]);
});

test("failed popup media switches to a usable content-only dialog", async ({ page }) => {
  await page.route("**/*", (route) =>
    route.request().resourceType() === "image" ? route.abort() : route.continue()
  );
  await openPopup(page, "en");

  const dialog = page.getByRole("dialog");
  await expect(dialog).toHaveClass(/promotional-popup__dialog--content-only/);
  await expect(dialog.locator(".promotional-popup__media")).toHaveCount(0);
  await expect(dialog.getByRole("heading")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Close popup" })).toBeVisible();
});

test("a 200% device-scale viewport keeps the popup free of page-level overflow", async ({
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
    await openPopup(page, "en");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth
      )
    ).toBeLessThanOrEqual(1);
    await expect(page.getByRole("dialog")).toBeVisible();
  } finally {
    await context.close();
  }
});

test("contact popup exposes accessible validation, six-field layout, RTL placement, and scrolling", async ({
  page
}) => {
  await page.setViewportSize({ width: 840, height: 900 });
  const response = await page.goto(contactFixture.targetPath.en, { waitUntil: "load" });
  expect(response?.ok()).toBe(true);
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  const form = dialog.locator("form.promotional-popup__lead-form");
  await expect(form.locator("input")).toHaveCount(6);
  await expect(form.locator('[aria-live="polite"]')).toBeAttached();
  await form.getByRole("button", { name: "Send details" }).click();
  await expect(form.locator('[role="alert"]')).toHaveCount(6);
  await expect(form.locator('[name="firstName"]')).toBeFocused();
  await expect(form.locator('[name="firstName"]')).toHaveAttribute("aria-invalid", "true");

  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  await page.goto(contactFixture.targetPath.ar, { waitUntil: "load" });
  await expect(page.getByRole("dialog")).toBeVisible();
  const rtlLayout = await page.evaluate(() => {
    const content = document.querySelector<HTMLElement>(".promotional-popup__content")!;
    const media = document.querySelector<HTMLElement>(".promotional-popup__media")!;
    return {
      contentLeft: content.getBoundingClientRect().left,
      mediaLeft: media.getBoundingClientRect().left,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
    };
  });
  expect(rtlLayout.contentLeft).toBeGreaterThan(rtlLayout.mediaLeft);
  expect(rtlLayout.overflow).toBeLessThanOrEqual(1);

  await page.setViewportSize({ width: 390, height: 500 });
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  await page.reload({ waitUntil: "load" });
  const compactDialog = page.getByRole("dialog");
  await expect(compactDialog).toBeVisible();
  const scroll = await compactDialog.evaluate((element) => ({
    clientHeight: element.clientHeight,
    scrollHeight: element.scrollHeight
  }));
  expect(scroll.scrollHeight).toBeGreaterThan(scroll.clientHeight);
  await compactDialog.evaluate((element) => element.scrollTo({ top: element.scrollHeight }));
  expect(await compactDialog.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
});

async function openPopup(page: Page, language: "ar" | "en") {
  const response = await page.goto(fixture.targetPath[language], { waitUntil: "load" });
  expect(response?.ok()).toBe(true);
  await expect(page.getByRole("dialog")).toBeVisible();
}

async function clearDismissalAndReload(page: Page) {
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  await page.reload({ waitUntil: "load" });
}

function closeLabel(language: "ar" | "en") {
  return language === "ar" ? "إغلاق النافذة" : "Close popup";
}
