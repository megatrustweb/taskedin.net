import { expect, type Page } from "@playwright/test";
import { adminBaseUrl, loginAsSeededAdmin } from "./helpers/admin-auth";
import { test } from "./helpers/admin-test";

async function openEditor(page: Page) {
  await loginAsSeededAdmin(page);
  const response = await page.request.get(adminBaseUrl() + "/api/v1/cms/pages/options");
  expect(response.ok()).toBe(true);
  const pages = (await response.json()) as { id: string; purpose: string }[];
  const home = pages.find((item) => item.purpose === "HOME");
  if (!home) throw new Error("Home page fixture is required");
  await page.goto(adminBaseUrl() + "/pages/" + home.id);
}

test("Source template explains both actions on hover and keyboard focus", async ({ page }) => {
  test.setTimeout(90_000);
  await openEditor(page);
  const title = page.locator("#page-title-en");
  const original = await title.inputValue();
  await title.fill(original + " — draft");
  await page.locator("#page-template").click();
  const picker = page.getByRole("dialog", { name: "Source template" });
  const message = "Save or revert your changes before applying a template.";
  for (const name of [/^Append sections from/, /^Replace sections with/]) {
    const button = picker.getByRole("button", { name }).first();
    await expect(button).toBeDisabled();
    const wrapper = button.locator("..");
    await wrapper.hover();
    await expect(page.getByRole("tooltip")).toHaveText(message);
    await page.mouse.move(1, 1);
    await wrapper.focus();
    await expect(page.getByRole("tooltip")).toHaveText(message);
  }
  await page.keyboard.press("Escape");
  await title.fill(original);
});

test("only the hovered Block plays and scrolling retains the original frame", async ({ page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1600, height: 960 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await openEditor(page);
  await page.getByRole("button", { name: "Open Blocks Library" }).first().click();
  await page.mouse.move(1, 1);
  const grid = page.locator(".block-picker-grid");
  const first = grid.locator(".block-picker-card").first();
  const frame = first.locator("iframe").contentFrame();
  const root = frame.locator("html");
  const mode = "data-thumbnail-motion";
  await expect(root).toHaveAttribute(mode, "paused", { timeout: 60000 });
  await expect(frame.locator("[data-public-page-loader]")).toHaveCount(0);
  const heading = frame.locator("h1,h2,h3").first();
  const visibleInk = () =>
    heading.evaluate((node) => {
      let opacity = 1;
      for (let element: Element | null = node; element; element = element.parentElement)
        opacity *= Number(getComputedStyle(element).opacity);
      return opacity;
    });
  await expect.poll(visibleInk).toBeGreaterThan(0.8);
  const documentNode = await root.elementHandle();
  await first.hover();
  await expect(root).toHaveAttribute(mode, "playing", { timeout: 15000 });
  await expect
    .poll(() =>
      root.evaluate((el) =>
        el.getAnimations({ subtree: true }).some((anim) => anim.playState === "running")
      )
    )
    .toBe(true);
  await expect
    .poll(() => frame.locator(".admin-live-preview").evaluate((el) => getComputedStyle(el).scale))
    .toBe("1.015");
  await page.mouse.move(1, 1);
  await expect(root).toHaveAttribute(mode, "paused");
  await expect
    .poll(() =>
      root.evaluate(
        (el) =>
          el.getAnimations({ subtree: true }).filter((anim) => anim.playState === "running").length
      )
    )
    .toBe(0);
  await grid.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  const last = grid.locator(".block-picker-card").last().locator("iframe").contentFrame();
  await expect(last.locator("html")).toHaveAttribute(mode, "paused", { timeout: 65000 });
  await grid.evaluate((el) => {
    el.scrollTop = 0;
  });
  await expect(first).toBeInViewport();
  await expect.poll(visibleInk).toBeGreaterThan(0.8);
  expect(
    await documentNode.evaluate((el) => el.isConnected && el === document.documentElement)
  ).toBe(true);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await first.hover();
  await expect(root).toHaveAttribute(mode, "paused");
});
