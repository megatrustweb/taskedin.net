import { expect } from "@playwright/test";
import { adminBaseUrl, loginAsSeededAdmin } from "./helpers/admin-auth";
import { adminLabel } from "./helpers/admin-localization";
import { test } from "./helpers/admin-test";

test("Code Embed renders its isolated example immediately in a new unsaved page section", async ({
  page
}) => {
  test.setTimeout(150_000);
  page.setDefaultTimeout(12_000);
  await page.setViewportSize({ width: 1660, height: 1000 });
  await loginAsSeededAdmin(page);
  // Let the embedded document inherit its host's actual preview preference.
  await page.emulateMedia({ colorScheme: null });
  await page.goto(adminBaseUrl() + "/pages/blocks");
  await page
    .getByPlaceholder(adminLabel("pageBuilder.blocks.filters.search", "en"))
    .fill("Code Embed");
  await page.getByRole("link", { name: "Edit Code Embed", exact: true }).click();
  const preview = page.frameLocator("iframe.visual-preview-frame");
  async function waitForHostPreview() {
    // A cold dev server can miss the host handshake. Retry only before any draft exists.
    const stage = page.locator(".visual-preview-stage");
    await expect(stage).toBeVisible();
    await expect(stage.locator('[role="status"]')).toBeHidden({ timeout: 20000 });
    const retry = stage.getByRole("button", { name: "Retry preview" });
    if (await retry.isVisible()) {
      test.info().annotations.push({ type: "retry", description: "Preview host handshake" });
      await retry.click();
    }
    await expect(preview.locator('[data-admin-preview-mode="composition"]')).toBeVisible({
      timeout: 30000
    });
  }
  await waitForHostPreview();
  const host = preview.locator("[data-custom-code-section]");
  const frame = host.locator("iframe");
  const example = frame.contentFrame().locator("main");
  await expect(example.locator("section")).toHaveCount(7, { timeout: 30000 });
  const response = await page.request.get(adminBaseUrl() + "/api/v1/cms/pages/options");
  expect(response.ok()).toBe(true);
  const pages = (await response.json()) as { id: string; purpose: string }[];
  const home = pages.find((row) => row.purpose === "HOME");
  if (!home) throw Error("A Home page is required");
  const changes: string[] = [];
  page.on("request", (req) => {
    if (req.method() !== "GET" && req.url().includes("/api/v1/cms/pages/"))
      changes.push(req.method());
  });
  await page.goto(adminBaseUrl() + "/pages/" + home.id);
  await waitForHostPreview();
  await page.getByRole("button", { name: "Open Blocks Library" }).first().click();
  const grid = page.locator(".block-picker-grid");
  await page.getByRole("dialog").getByRole("searchbox").fill("Code Embed");
  await grid
    .locator(".block-picker-card")
    .filter({ hasText: "Code Embed" })
    .locator(".block-picker-card__select")
    .click();
  await page.getByRole("button", { name: "Add selected Sections (1)" }).click();
  await expect(grid).toHaveCount(0);
  await expect(preview.getByText("Custom content is unavailable", { exact: true })).toHaveCount(0);
  await expect(frame).toHaveAttribute("sandbox", "allow-scripts", { timeout: 10000 });
  await expect(example.locator("section")).toHaveCount(7);
  for (const selector of [".intro", ".closing"]) {
    const action = example.locator(selector + " details");
    const summary = action.locator("summary");
    await summary.click();
    await expect(action.locator("p")).toBeVisible();
    await summary.press("Enter");
    await expect(action.locator("p")).toBeHidden();
  }
  const toggle = page.getByRole("tab", { name: "JavaScript", exact: true });
  if (!(await toggle.isVisible())) {
    await page.locator(".visual-section-row").filter({ hasText: "Code Embed" }).last().click();
  }
  await toggle.click();
  const enable = page.getByRole("checkbox", {
    name: "Enable JavaScript for saved/public rendering"
  });
  await expect(enable).not.toBeChecked();
  await enable.check();
  const interactive = example.locator(".handoff li button");
  await expect(interactive).toHaveCount(0);
  await page.getByRole("button", { name: "Run preview" }).click();
  await expect(interactive).toHaveCount(3);
  await interactive.first().click();
  await expect(interactive.first()).toHaveAttribute("aria-pressed", "true");
  await expect(example.locator("output")).toContainText("1 of 3");
  await example.locator(".progress button").click();
  await expect(interactive.first()).toHaveAttribute("aria-pressed", "false");
  for (const mode of ["Dark", "Light"]) {
    await page.getByRole("button", { name: /Current preview appearance/ }).click();
    await page.getByRole("menuitemradio", { name: mode }).click();
    await expect
      .poll(() => example.evaluate((element) => getComputedStyle(element).colorScheme === "dark"))
      .toBe(mode === "Dark");
  }
  await page.getByRole("button", { name: "Stop", exact: true }).click();
  await expect(example.locator("section")).toHaveCount(7);
  await expect(interactive).toHaveCount(0);
  await page.getByRole("button", { name: "Preview in Arabic" }).click();
  await expect(example.locator("h1")).toHaveText(/[\u0600-\u06ff]/);
  expect(changes).toHaveLength(0);
});
