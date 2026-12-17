import { expect, type Page } from "@playwright/test";
import { adminBaseUrl, submitSeededAdminLogin } from "./helpers/admin-auth";
import { test } from "./helpers/admin-test";

async function openHomeEditor(page: Page) {
  // Exercise real site settings. The canonical URL need not be the frame origin.
  const session = page.waitForResponse((r) => r.url().endsWith("/api/v1/auth/session"));
  await page.goto(`${adminBaseUrl()}/login`);
  await session;
  await submitSeededAdminLogin(page);
  await page.waitForURL(/\/dashboard(?:\?.*)?$/);
  const pages = await page.request.get(`${adminBaseUrl()}/api/v1/cms/pages/options`);
  expect(pages.ok()).toBe(true);
  const options = (await pages.json()) as { id: string; purpose: string }[];
  const home = options.find((option) => option.purpose === "HOME");
  if (!home) throw new Error("Missing Home page fixture");
  await page.goto(`${adminBaseUrl()}/pages/${home.id}`);
  return page.frameLocator(".visual-preview-frame");
}

test.use({ viewport: { width: 1600, height: 960 }, reducedMotion: "reduce" });

test("Visual editor paints the hover outline over successive sections in both directions", async ({
  page
}) => {
  test.setTimeout(75000);
  const preview = await openHomeEditor(page);
  const sections = preview.locator("[data-page-widget-id]");
  await expect(sections.nth(2)).toBeVisible({ timeout: 25000 });
  await expect(page.locator(".visual-preview-loading")).toHaveCount(0);
  for (const lang of ["en", "ar"]) {
    if (lang === "ar") await page.getByRole("button", { name: "Preview in Arabic" }).click();
    await expect(preview.locator(".admin-live-preview")).toHaveAttribute("lang", lang);
    const direction = lang === "ar" ? "rtl" : "ltr";
    await expect(preview.locator("html")).toHaveAttribute("lang", lang);
    await expect(preview.locator("html")).toHaveAttribute("dir", direction);
    for (const selector of [".home-capability-columns", ".home-solution-panel__copy"]) {
      await expect(preview.locator(selector).first()).toHaveCSS("direction", direction);
    }
    for (const index of [0, 1, 2, 1]) {
      const section = sections.nth(index);
      await section.hover();
      await expect
        .poll(() =>
          section.evaluate((element) => {
            const outline = getComputedStyle(element, "::after");
            const rect = element.getBoundingClientRect();
            const actions = element.querySelector('[role="toolbar"]')?.getBoundingClientRect();
            return (
              element.matches(":hover") &&
              outline.pointerEvents === "none" &&
              parseFloat(outline.borderTopWidth) >= 3 &&
              !!actions &&
              actions.width > 0 &&
              Math.abs((actions.left + actions.right - rect.left - rect.right) / 2) <= 1
            );
          })
        )
        .toBe(true);
    }
  }
  // Keep the action above the pointer and below the sticky editor toolbar.
  // Hovering a tall section alone can leave its top outside the canvas viewport.
  const section = sections.nth(1);
  const bounds = await section.boundingBox();
  if (!bounds) throw new Error("Preview section has no layout");
  await page.evaluate((top) => window.scrollBy({ top: top - 300, behavior: "instant" }), bounds.y);
  await page.mouse.move(bounds.x + bounds.width / 2, 355);
  await section.locator('[data-preview-action="edit"]').click();
  await expect(sections.nth(1)).toHaveClass(/is-selected/);
});

test("Visual editor recovers from an unresponsive renderer without discarding the draft", async ({
  page
}) => {
  test.setTimeout(75000);
  await page.route(
    "**/admin-preview?*",
    (route) =>
      route.fulfill({
        status: 200,
        contentType: "text/html",
        body: "<!doctype html><title>Silent frame</title>"
      }),
    { times: 1 }
  );
  const preview = await openHomeEditor(page);
  const title = page.locator("#page-title-en");
  const draft = (await title.inputValue()) + " QA";
  await title.fill(draft);
  const retry = page.getByRole("button", { name: "Retry preview" });
  await expect(retry).toBeVisible({ timeout: 24000 });
  await retry.click();
  await expect(preview.locator("[data-page-widget-id]").first()).toBeVisible({ timeout: 25000 });
  await expect(page.locator(".visual-preview-loading")).toHaveCount(0);
  await expect(title).toHaveValue(draft);
});

test("Preview drag follows the pointer through wheel and edge scrolling and cancels without saving", async ({
  page
}) => {
  test.setTimeout(60000);
  const preview = await openHomeEditor(page);
  const first = preview.locator("[data-page-widget-id]").first();
  await expect(first).toBeVisible({ timeout: 25000 });
  const original = await page
    .locator(".visual-section-row")
    .evaluateAll((rows) => rows.map((row) => row.id));
  expect(original.length).toBeGreaterThan(2);
  const writes: string[] = [];
  await page.route("**/api/v1/cms/**", (route) => {
    if (route.request().method() === "GET") return route.continue();
    writes.push(route.request().method());
    return route.abort();
  });
  const bounds = await first.boundingBox();
  if (!bounds) throw new Error("Missing preview section");
  await page.evaluate((top) => window.scrollBy({ top: top - 270, behavior: "instant" }), bounds.y);
  const x = bounds.x + bounds.width / 2;
  await page.mouse.move(x, 310);
  await first.locator("[data-preview-drag]").hover();
  await page.mouse.down();
  try {
    await expect(first).toHaveClass(/is-dragging-section/);
    const scroll = () => page.evaluate(() => window.scrollY);
    const start = await scroll();
    await page.mouse.move(x, 470, { steps: 6 });
    const top = (await first.boundingBox())!.y;
    await page.mouse.wheel(0, 190);
    await expect.poll(scroll).toBeGreaterThan(start + 100);
    await expect.poll(async () => Math.abs((await first.boundingBox())!.y - top)).toBeLessThan(4);
    const beforeEdge = await scroll();
    await page.mouse.move(x, 950, { steps: 4 });
    await expect.poll(scroll).toBeGreaterThan(beforeEdge + 60);
    await expect
      .poll(() => page.locator(".visual-section-row").first().getAttribute("id"))
      .not.toBe(original[0]);
    const beforeUp = await scroll();
    await page.mouse.move(x, 156, { steps: 4 });
    await expect.poll(scroll).toBeLessThan(beforeUp - 40);
    await page.keyboard.press("Escape");
    await expect(first).not.toHaveClass(/is-dragging-section/);
  } finally {
    await page.mouse.up();
  }
  await expect
    .poll(() =>
      page.locator(".visual-section-row").evaluateAll((rows) => rows.map((row) => row.id))
    )
    .toEqual(original);
  expect(writes).toEqual([]);
});

test("Style previews independent fill and decoration layers without writing the page", async ({
  page
}) => {
  test.setTimeout(70000);
  const frame = await openHomeEditor(page);
  const section = frame.locator("[data-page-widget-id]").first();
  await expect(section).toBeVisible({ timeout: 25000 });
  const writes: string[] = [];
  await page.route("**/api/v1/cms/**", (route) => {
    if (route.request().method() === "GET") return route.continue();
    writes.push(route.request().method());
    return route.abort();
  });
  await page.locator(".visual-section-row__main").first().click();
  await page.getByRole("tab", { name: "Style", exact: true }).click();
  const panel = page.locator("#widget-background-panel");
  const paint = section.locator("[data-section-fill]");
  await panel.locator('[data-fill-mode="solid"]').click();
  await panel.getByLabel("Hex color", { exact: true }).first().fill("#edf1f5");
  await expect(paint).toHaveCSS("background-color", "rgb(237, 241, 245)");
  await panel.locator('[data-fill-mode="linear"]').click();
  await panel.getByRole("button", { name: "Add color stop" }).click();
  await panel.getByRole("spinbutton", { name: /Angle/ }).fill("225");
  await expect(paint).toHaveCSS("background-image", /linear-gradient\(225deg/);
  const clear = panel.getByRole("button", { name: "Clear all", exact: true });
  if (await clear.isVisible()) await clear.click();
  await panel.locator("[data-decoration-picker]").click();
  const picker = page.getByRole("dialog", { name: "Choose decorations" });
  await picker.locator('[data-decoration-kind="gridDots"]').click();
  await picker.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(paint.locator("[data-layer]")).toHaveCount(0);
  await panel.locator("[data-decoration-picker]").click();
  await picker.locator('[data-decoration-kind="gridDots"]').click();
  await picker.locator('[data-decoration-kind="rings"]').click();
  await picker.getByRole("button", { name: "Apply selection" }).click();
  await expect(paint.locator("[data-layer]")).toHaveCount(2);
  await panel.locator('[data-fill-mode="radial"]').click();
  await panel.getByRole("spinbutton", { name: /Center X/ }).fill("35");
  await panel.getByRole("spinbutton", { name: /Center Y/ }).fill("65");
  await expect(paint).toHaveCSS("background-image", /radial-gradient\(circle at 35% 65%/);
  await expect(paint.locator("[data-layer]")).toHaveCount(2);
  await clear.click();
  await expect(paint).toHaveAttribute("data-section-decorations", "none");
  await panel.locator('[data-background-action="reset-decorations"]').click();
  await expect(paint).not.toHaveAttribute("data-section-decorations", /.+/);
  await expect(paint).toHaveAttribute("data-section-fill", "radial");
  await panel.locator('[data-background-action="reset-fill"]').click();
  await expect(paint).toHaveCount(0);
  expect(writes).toEqual([]);
});
