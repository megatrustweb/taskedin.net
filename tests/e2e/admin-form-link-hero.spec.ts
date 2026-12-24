import { expect } from "@playwright/test";
import { adminBaseUrl, loginAsSeededAdmin } from "./helpers/admin-auth";
import { adminLabel } from "./helpers/admin-localization";
import { test } from "./helpers/admin-test";

test("Form Link Hero shares floating icons across languages without writing Block defaults", async ({
  page
}) => {
  test.setTimeout(100_000);
  page.setDefaultTimeout(15000);
  await page.setViewportSize({ width: 1660, height: 1000 });
  await loginAsSeededAdmin(page);
  await page.goto(adminBaseUrl() + "/pages/blocks");
  const search = page.getByPlaceholder(adminLabel("pageBuilder.blocks.filters.search", "en"));
  await search.fill("Form Link Hero");
  await page.getByRole("link", { name: "Edit Form Link Hero", exact: true }).click();
  const preview = page.frameLocator("iframe.visual-preview-frame");
  const symbols = preview.locator(".contact-hero__media .hero-accents__icon");
  const group = page.getByRole("region", { name: "Floating icons (up to 5)" });
  await expect(group).toBeVisible();
  await expect(symbols).toHaveCount(2, { timeout: 30000 });
  const writes: string[] = [];
  page.on("request", (request) => {
    if (request.method() !== "GET" && request.url().includes("/api/v1/cms/blocks/"))
      writes.push(request.method());
  });
  await group.getByRole("checkbox", { name: "Show icon background" }).first().uncheck();
  await expect(symbols.first()).toHaveAttribute("data-transparent", "true");
  await group
    .getByRole("button", { name: /Benefit icon.*Choose icon/ })
    .first()
    .click();
  const gallery = page.getByRole("dialog");
  await gallery.getByRole("searchbox").fill("headset");
  await gallery.getByRole("button", { name: "headset", exact: true }).click();
  await expect(group.getByRole("button", { name: /Benefit icon.*headset/ })).toHaveCount(1);
  const add = group.getByRole("button", { name: "Add icon", exact: true });
  for (const count of [3, 4, 5]) {
    await add.click();
    await expect(symbols).toHaveCount(count);
  }
  await expect(add).toBeDisabled();
  await group.getByRole("button", { name: "Move Icon 1 down" }).click();
  await expect(symbols.nth(1)).toHaveAttribute("data-transparent", "true");
  await page.getByRole("button", { name: "Preview in Arabic" }).click();
  await expect(preview.locator(".contact-hero h1")).toHaveText(/[\u0600-\u06ff]/);
  await expect(symbols.nth(1)).toHaveAttribute("data-transparent", "true");
  await group.getByRole("button", { name: "Delete Icon 5" }).click();
  await expect(symbols).toHaveCount(4);
  await expect(add).toBeEnabled();
  expect(writes).toEqual([]);
});
