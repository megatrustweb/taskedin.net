import { expect, type Page } from "@playwright/test";
import { adminBaseUrl, loginAsSeededAdmin } from "./helpers/admin-auth";
import {
  expectNoDocumentOverflow,
  firstRouteHref,
  setAdminLocale
} from "./helpers/admin-localization";
import { test } from "./helpers/admin-test";

async function exerciseTabs(page: Page, kind: string) {
  const tabs = page.locator('[role="tablist"] [id^="popup-tab-"]');
  const count = await tabs.count();
  expect([3, 4]).toContain(count);
  const panel = page.locator('[role="tabpanel"][id^="popup-panel-"]');
  for (const tab of await tabs.all()) {
    await tab.click();
    await expect(tab).toHaveAttribute("aria-selected", "true");
    await expect(panel).toHaveId((await tab.getAttribute("aria-controls"))!);
    await expectNoDocumentOverflow(page);
    expect(await panel.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  }
  await tabs.last().press("ArrowLeft");
  await expect(tabs.first()).toBeFocused();
  await expect(tabs.first()).toHaveAttribute("aria-selected", "true");
  await tabs.first().evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  await page.screenshot({
    path: test.info().outputPath("tabs-" + kind + ".png"),
    animations: "disabled"
  });
}

test("Arabic mobile popup editor adapts global fields and tabs to each campaign type", async ({
  page
}) => {
  test.setTimeout(120000);
  await loginAsSeededAdmin(page);
  await setAdminLocale(page, "ar");
  const existing = await firstRouteHref(page, "/popups", /^\/popups\/[0-9a-f-]{20,}$/i, 10000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const path of ["/popups/new", ...(existing ? [existing] : [])]) {
    const creating = path.endsWith("/new");
    const kind = creating ? "offer" : "edit";
    await page.goto(adminBaseUrl() + path);
    const global = page.locator("#popup-global-settings");
    await expect(global).toBeVisible({ timeout: 25000 });
    const toggle = global.locator(":scope > summary");
    if (!(await global.evaluate((node) => node.hasAttribute("open")))) await toggle.press("Enter");
    const columns = global.locator("fieldset").first().locator(":scope > div");
    await expect(columns).toHaveCount(2);
    for (const width of [1440, 720, 390]) {
      await page.setViewportSize({ width, height: 915 });
      await expectNoDocumentOverflow(page);
      const first = (await columns.first().boundingBox())!;
      const second = (await columns.last().boundingBox())!;
      if (width === 1440) {
        expect(first.x).toBeGreaterThan(second.x);
        expect(first.y).toBeCloseTo(second.y, 0);
      }
      if (width === 390) {
        expect(first.y + first.height).toBeLessThanOrEqual(second.y + 1);
        await page.evaluate(() => scrollTo(0, 0));
        await page.screenshot({
          path: test.info().outputPath("global-" + kind + ".png"),
          animations: "disabled"
        });
      }
    }
    await toggle.press("Space");
    await expect(global).toHaveJSProperty("open", false);
    await exerciseTabs(page, kind);
    if (creating) {
      await toggle.press("Enter");
      await page.locator("select#popup-type").selectOption("CONTACT_FORM");
      await toggle.press("Space");
      await expect(page.locator("#popup-tab-lead-form")).toBeVisible();
      await exerciseTabs(page, "contact");
    }
  }
});
