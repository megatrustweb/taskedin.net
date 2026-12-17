import { afterAll, expect } from "@playwright/test";
import { test } from "./helpers/admin-test";
import { PrismaClient } from "../../packages/database/generated/prisma-client/index.js";

import { adminBaseUrl, loginAsSeededAdmin } from "./helpers/admin-auth";
import { adminLabel, expectAdminDocument } from "./helpers/admin-localization";

const prisma = new PrismaClient();

afterAll(async () => {
  await prisma.$disconnect();
});

test.describe.configure({ mode: "serial" });

test("Pages loading and shared controls retain their route-shaped behavior", async ({ page }) => {
  await loginAsSeededAdmin(page);

  let releasePagesRequest!: () => void;
  const pagesRequestGate = new Promise<void>((resolve) => {
    releasePagesRequest = resolve;
  });
  let markPagesRequestStarted!: () => void;
  const pagesRequestStarted = new Promise<void>((resolve) => {
    markPagesRequestStarted = resolve;
  });
  await page.route("**/api/v1/cms/pages?*", async (route) => {
    markPagesRequestStarted();
    await pagesRequestGate;
    await route.continue();
  });

  await page.goto(`${adminBaseUrl()}/pages`);
  await expectAdminDocument(page, "en");
  await pagesRequestStarted;
  const loading = page.getByRole("status", { name: adminLabel("shell.loading.pages", "en") });
  await expect(loading.locator('[data-skeleton-variant="pages-list"]')).toBeVisible();
  await expect(loading.locator('[data-skeleton-region="pages-filter-bar"]')).toBeVisible();
  await expect(loading.locator('[data-skeleton-region="pages-table"]')).toBeVisible();
  releasePagesRequest();
  await expect(page.getByRole("heading", { name: "All Pages" })).toBeVisible();
  await page.unroute("**/api/v1/cms/pages?*");

  const filterBar = page.locator(".admin-filter-bar");
  const search = page.getByRole("searchbox", { name: "Search" });
  await search.fill("home");
  await expect(page.getByRole("button", { name: "Clear search" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Clear filters" })).toBeVisible();
  expect(
    await filterBar.evaluate((bar) => {
      const clear = bar.querySelector('[data-testid="filter-action-clear"]');
      const trailing = bar.querySelector('[data-testid="filter-action-view"]');
      return (
        trailing === null ||
        Boolean(clear?.compareDocumentPosition(trailing) & Node.DOCUMENT_POSITION_FOLLOWING)
      );
    })
  ).toBe(true);
});

test("Page header actions preserve soft navigation and destination skeletons", async ({ page }) => {
  await loginAsSeededAdmin(page);
  await page.goto(`${adminBaseUrl()}/pages`);
  await expect(page.getByRole("heading", { name: "All Pages" })).toBeVisible();

  const unexpectedRequests: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (request.resourceType() === "document" || url.pathname.endsWith("/api/v1/auth/session")) {
      unexpectedRequests.push(`${request.resourceType()}:${url.pathname}`);
    }
  });

  await page
    .getByRole("main")
    .getByRole("link", { name: "Add New Page" })
    .click({ noWaitAfter: true });
  await expect(page.locator('[data-skeleton-variant="page-form"]')).toBeVisible();
  await expect(page).toHaveURL(/\/pages\/new$/);
  await expect(page.getByRole("heading", { name: "Add New Page" })).toBeVisible();

  await page
    .getByRole("main")
    .getByRole("link", { name: "Back to pages" })
    .click({ noWaitAfter: true });
  await expect(page.locator('[data-skeleton-variant="pages-list"]')).toBeVisible();
  await expect(page).toHaveURL(/\/pages$/);
  await expect(page.getByRole("heading", { name: "All Pages" })).toBeVisible();

  expect(unexpectedRequests).toEqual([]);
});

test("Blocks grid uses one preview list projection per result transition without detail bursts", async ({
  page
}) => {
  await loginAsSeededAdmin(page);
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  await page.goto(`${adminBaseUrl()}/pages/blocks`);

  const previewResponse = page.waitForResponse((response) => {
    const url = new URL(response.url());
    return (
      url.pathname.endsWith("/cms/blocks") && url.searchParams.get("includePreview") === "true"
    );
  });
  await page.getByRole("button", { name: "Grid view" }).click();
  await previewResponse;
  await expect(page.locator('[data-preview-source="projection"]').first()).toBeVisible();

  const projectedLists = () =>
    requests.filter((value) => {
      const url = new URL(value);
      return (
        url.pathname.endsWith("/cms/blocks") && url.searchParams.get("includePreview") === "true"
      );
    });
  const detailRequests = () =>
    requests.filter((value) => /\/cms\/blocks\/[0-9a-f-]+(?:\?|$)/i.test(value));
  expect(projectedLists()).toHaveLength(1);
  expect(detailRequests()).toHaveLength(0);

  const nextResults = page.waitForResponse((response) => {
    const url = new URL(response.url());
    return (
      url.pathname.endsWith("/cms/blocks") &&
      url.searchParams.get("includePreview") === "true" &&
      url.searchParams.get("search") === "home"
    );
  });
  await page.getByRole("searchbox", { name: "Search" }).fill("home");
  await nextResults;
  expect(projectedLists()).toHaveLength(2);
  expect(detailRequests()).toHaveLength(0);

  const filterBar = page.locator(".admin-filter-bar");
  expect(
    await filterBar.evaluate((bar) => {
      const clear = bar.querySelector('[data-testid="filter-action-clear"]');
      const view = bar.querySelector('[data-testid="filter-action-view"]');
      return Boolean(clear?.compareDocumentPosition(view!) & Node.DOCUMENT_POSITION_FOLLOWING);
    })
  ).toBe(true);

  const firstCard = page.locator(".blocks-grid-card").first();
  await firstCard.hover();
  const menuTrigger = firstCard.getByRole("button", { name: /More actions for/ });
  await menuTrigger.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menu")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(menuTrigger).toBeFocused();
});

test("Page authoring headers hand off on scroll and localized controls stay centered", async ({
  page
}) => {
  const homePage = await prisma.page.findFirstOrThrow({
    where: { purpose: "HOME" },
    select: { id: true }
  });
  await loginAsSeededAdmin(page);
  await page.setViewportSize({ width: 1440, height: 900 });

  await page.goto(`${adminBaseUrl()}/pages/new`);
  const createHeader = page.locator(".page-authoring-page > .admin-page-heading");
  await expect(createHeader).toBeVisible();
  await expect
    .poll(() => createHeader.evaluate((header) => header.getBoundingClientRect().height))
    .toBe(72);

  const language = page.getByRole("button", { name: "Switch Title to Arabic" });
  const languageGeometry = await language.evaluate((button) => {
    const flag = button.querySelector("img")!.getBoundingClientRect();
    const code = button.querySelector("span")!.getBoundingClientRect();
    const bounds = button.getBoundingClientRect();
    return {
      contentCenter: (Math.min(flag.left, code.left) + Math.max(flag.right, code.right)) / 2,
      controlCenter: bounds.left + bounds.width / 2,
      width: bounds.width
    };
  });
  expect(languageGeometry.width).toBe(84);
  expect(
    Math.abs(languageGeometry.contentCenter - languageGeometry.controlCenter)
  ).toBeLessThanOrEqual(1);
  await language.click();
  await expect(page.getByRole("button", { name: "Switch Title to English" })).toContainText("AR");
  await expect(
    page.getByRole("button", { name: "Switch Title to English" }).locator("img")
  ).toHaveAttribute("src", "/flags/egypt.png");

  await page.goto(`${adminBaseUrl()}/pages/${homePage.id}`);
  const editHeader = page.locator(".page-editor-header");
  await expect(editHeader).toHaveCSS("position", "sticky");
  await expect(page.locator("[data-search-preview]")).toBeVisible();
  for (const panel of ["search", "social"]) {
    await expect(page.locator(`#page-details-form-${panel}-panel`)).toHaveJSProperty("open", false);
  }
  await expect
    .poll(() => editHeader.evaluate((header) => header.getBoundingClientRect().height))
    .toBe(72);
  const slot = page.locator(".page-visual-editor__toolbar-slot");
  await slot.scrollIntoViewIfNeeded();
  await expect(
    page
      .frameLocator("iframe.visual-preview-frame")
      .locator('[data-admin-preview-mode="composition"]')
  ).toHaveCount(1, { timeout: 30_000 });
  await expect
    .poll(() =>
      page
        .locator(".visual-preview-stage")
        .evaluate((stage) => stage.getBoundingClientRect().height)
    )
    .toBeGreaterThan(900);
  const toolbar = page.locator(".page-visual-editor__toolbar");
  await expect(toolbar).toHaveAttribute("data-position-mode", "flow");
  const threshold = await slot.evaluate(
    (element) => window.scrollY + element.getBoundingClientRect().top
  );
  await page.evaluate((top) => window.scrollTo({ behavior: "instant", top: top + 4 }), threshold);
  await expect.poll(() => toolbar.getAttribute("data-position-mode")).toBe("fixed");
  await expect
    .poll(() => editHeader.evaluate((el) => el.getBoundingClientRect().bottom))
    .toBeLessThanOrEqual(72);
  await expect
    .poll(() =>
      toolbar.evaluate((el) => {
        const bar = el.getBoundingClientRect();
        const tabs = el.querySelector(".visual-viewport-switcher")!.getBoundingClientRect();
        return Math.abs(bar.x + bar.width / 2 - tabs.x - tabs.width / 2);
      })
    )
    .toBeLessThan(1);
  await expect
    .poll(() =>
      page.evaluate(() => {
        const adminHeader = document.querySelector<HTMLElement>(".admin-header")!;
        const editorToolbar = document.querySelector<HTMLElement>(".page-visual-editor__toolbar")!;
        const sidebar = document.querySelector<HTMLElement>(".visual-editor-sidebar")!;
        const toolbarTop = editorToolbar.getBoundingClientRect().top;
        return Math.max(
          Math.abs(toolbarTop - adminHeader.getBoundingClientRect().bottom),
          Math.abs(sidebar.getBoundingClientRect().top - toolbarTop)
        );
      })
    )
    .toBeLessThanOrEqual(2);
});
