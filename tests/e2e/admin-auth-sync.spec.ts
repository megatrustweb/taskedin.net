import { expect } from "@playwright/test";
import { test } from "./helpers/admin-test";

import { adminBaseUrl, loginAsSeededAdmin, submitSeededAdminLogin } from "./helpers/admin-auth";
import { expectAdminDocument } from "./helpers/admin-localization";

test("logout and login synchronize while each Admin tab restores its own route", async ({
  page
}) => {
  test.setTimeout(90_000);
  await loginAsSeededAdmin(page);
  const secondTab = await page.context().newPage();

  await page.goto(`${adminBaseUrl()}/pages?status=DRAFT`);
  await secondTab.goto(`${adminBaseUrl()}/pages/blocks?view=grid`);
  await expectAdminDocument(page, "en");
  await expectAdminDocument(secondTab, "en");
  await expect(page.getByRole("heading", { name: "All Pages" })).toBeVisible();
  await expect(secondTab.getByRole("heading", { name: "Blocks Library" })).toBeVisible();

  await page.getByRole("button", { name: "Open staff menu" }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login\?/);
  await expect(secondTab).toHaveURL(/\/login\?/);

  for (const [tab, next] of [
    [page, "/pages?status=DRAFT"],
    [secondTab, "/pages/blocks?view=grid"]
  ] as const) {
    const url = new URL(tab.url());
    expect(url.searchParams.get("reason")).toBe("signed-out");
    expect(url.searchParams.get("next")).toBe(next);
    await expect(tab.getByText("Signed out", { exact: true })).toBeVisible();
  }

  await submitSeededAdminLogin(page);
  await expect(page).toHaveURL(
    (url) => url.pathname === "/pages" && url.searchParams.get("status") === "DRAFT"
  );
  await expect(secondTab).toHaveURL(
    (url) => url.pathname === "/pages/blocks" && url.searchParams.get("view") === "grid"
  );
  await expect(secondTab.getByText("Signed in in another tab", { exact: true })).toBeVisible();
  await secondTab.close();
});
