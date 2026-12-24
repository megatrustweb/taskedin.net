import { expect } from "@playwright/test";
import { test } from "./helpers/admin-test";
import { PrismaClient } from "../../packages/database/generated/prisma-client/index.js";

import { adminBaseUrl, loginAsSeededAdmin } from "./helpers/admin-auth";
import { adminLabel, expectAdminDocument } from "./helpers/admin-localization";

const prisma = new PrismaClient();

test.afterAll(async () => {
  await prisma.$disconnect();
});

test.describe.configure({ mode: "serial" });

test("authenticated Block editor route resolves before the Admin fallback", async ({ page }) => {
  const block = await prisma.blockDefinition.findUniqueOrThrow({
    where: { key: "home.hero.homeHeroV2" },
    select: { id: true, nameEn: true }
  });
  await loginAsSeededAdmin(page);
  await page.goto(`${adminBaseUrl()}/pages/blocks/${block.id}`);
  await expectAdminDocument(page, "en");
  await expect(page.getByRole("heading", { name: block.nameEn })).toBeVisible();
  const defaultsNotice = page.getByRole("status", { name: "Defaults for future additions" });
  await expect(defaultsNotice).toBeVisible();
  // The notice follows the resizable editor and must stay inside its content area.
  await expect(defaultsNotice).toHaveCSS("position", "static");
  await expect(defaultsNotice).toBeInViewport();
  expect(
    await defaultsNotice.evaluate((notice) => {
      const editor = notice.closest(".page-visual-editor")?.getBoundingClientRect();
      const bounds = notice.getBoundingClientRect();
      return !!editor && bounds.left >= editor.left && bounds.right <= editor.right;
    })
  ).toBe(true);
  await defaultsNotice.getByRole("button", { name: "Dismiss notice" }).click();
  await expect(defaultsNotice).toHaveCount(0);
  await expect(page.getByRole("heading", { name: /Page Not Found/ })).toHaveCount(0);
  for (const flagPath of ["/flags/egypt.png", "/flags/united-kingdom.png"]) {
    const response = await page.request.get(`${adminBaseUrl()}${flagPath}`);
    expect(response.status(), flagPath).toBe(200);
    expect(response.headers()["content-type"]).toBe("image/png");
  }
});

test("authenticated Template editor route resolves before the Admin fallback", async ({ page }) => {
  const template = await prisma.template.findUniqueOrThrow({
    where: { key: "home_template" },
    select: { id: true, nameEn: true }
  });
  await loginAsSeededAdmin(page);
  await page.goto(`${adminBaseUrl()}/pages/templates/${template.id}`);
  await expect(page.getByRole("heading", { name: template.nameEn })).toBeVisible();
  await expect(page.getByRole("region", { name: "Template composition editor" })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Page Not Found/ })).toHaveCount(0);
});

for (const route of ["/pages", "/pages/templates", "/pages/blocks"] as const) {
  test(`Pages list ${route} preserves full-width filters and searchable global table actions`, async ({
    page
  }) => {
    await loginAsSeededAdmin(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${adminBaseUrl()}${route}`);
    const filterBar = page.locator(".admin-filter-bar");
    await expect(filterBar).toBeVisible();
    const filterWidths = await filterBar.evaluate((bar) => ({
      bar: bar.getBoundingClientRect().width,
      parent: bar.parentElement?.getBoundingClientRect().width ?? 0
    }));
    expect(Math.abs(filterWidths.parent - filterWidths.bar)).toBeLessThanOrEqual(1);
    const search = page.getByRole("searchbox", { name: "Search" });
    await expect(page.getByText("Search", { exact: true })).toHaveClass("sr-only");
    await search.fill("a");
    await expect(page.getByRole("button", { name: "Clear search" })).toHaveCount(1);
    await page.getByRole("button", { name: "Clear search" }).click();
    await expect(page.getByRole("button", { name: "Clear search" })).toHaveCount(0);
    await expect(page.getByRole("columnheader", { name: "Actions" })).toBeVisible();
  });
}

test("Pages list exposes the canonical Slug column", async ({ page }) => {
  await loginAsSeededAdmin(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${adminBaseUrl()}/pages`);
  await expect(page.getByRole("columnheader", { name: "Slug" })).toBeVisible();
});

test("Blocks Grid supports selection and clears bulk actions after filtering", async ({ page }) => {
  await loginAsSeededAdmin(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${adminBaseUrl()}/pages/blocks`);
  await page.getByRole("button", { name: "Grid view" }).click();
  const firstBlockCard = page.locator(".blocks-grid-card").first();
  await expect(firstBlockCard).toBeVisible();
  const firstBlockCheckbox = firstBlockCard.getByRole("checkbox");
  await expect(firstBlockCheckbox).toBeVisible();
  await firstBlockCheckbox.check();
  await expect(page.getByRole("toolbar", { name: "Bulk actions" })).toContainText(
    "1 item selected"
  );
  const status = page.locator(".admin-filter-bar").getByRole("combobox", {
    name: adminLabel("pageBuilder.table.status", "en"),
    exact: true
  });
  await status.selectOption("ACTIVE");
  await expect(status).toHaveValue("ACTIVE");
  await expect(page.getByRole("toolbar", { name: "Bulk actions" })).toHaveCount(0);
});

test("Page Builder menus expose protected previews and published public Pages", async ({
  page
}) => {
  const [block, template, publishedPage] = await Promise.all([
    prisma.blockDefinition.findUniqueOrThrow({
      where: { key: "home.hero.homeHeroV2" },
      select: { id: true, nameEn: true }
    }),
    prisma.template.findUniqueOrThrow({
      where: { key: "home_template" },
      select: { id: true, nameEn: true }
    }),
    prisma.page.findFirstOrThrow({
      where: { status: "PUBLISHED" },
      select: { id: true, sourceTemplateId: true, titleEn: true }
    })
  ]);
  const draftKey = `e2e-protected-preview-${Date.now()}`;
  const draftPage = await prisma.page.create({
    data: {
      purpose: "STANDARD",
      slugAr: draftKey,
      slugEn: draftKey,
      sourceTemplateId: publishedPage.sourceTemplateId,
      status: "DRAFT",
      titleAr: "صفحة معاينة محمية",
      titleEn: `Protected preview ${draftKey}`
    },
    select: { id: true, titleEn: true }
  });

  try {
    await loginAsSeededAdmin(page);

    await page.goto(`${adminBaseUrl()}/pages/blocks`);
    const blocksSearch = page.getByRole("searchbox", { name: "Search" });
    await blocksSearch.fill(block.nameEn);
    await blocksSearch.press("Enter");
    const blockRow = page.getByRole("row").filter({ hasText: block.nameEn });
    await blockRow.getByRole("button", { name: `More actions for ${block.nameEn}` }).click();
    const blockPreview = page.getByRole("menuitem", { name: `Preview ${block.nameEn}` });
    await expect(blockPreview).toHaveAttribute("target", "_blank");
    const blockPreviewHref = await blockPreview.getAttribute("href");
    expect(blockPreviewHref).toBe(`/pages/blocks/${block.id}/preview`);

    await page.goto(`${adminBaseUrl()}${blockPreviewHref}`);
    await expect(
      page.getByText("This protected preview is available only to signed-in Admin users.")
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Desktop public Page preview" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Preview in Arabic" })).toBeVisible();

    await page.goto(`${adminBaseUrl()}/pages/templates`);
    const templatesSearch = page.getByRole("searchbox", { name: "Search" });
    await templatesSearch.fill(template.nameEn);
    await templatesSearch.press("Enter");
    const templateRow = page.getByRole("row").filter({ hasText: template.nameEn });
    await templateRow.getByRole("button", { name: `More actions for ${template.nameEn}` }).click();
    await expect(
      page.getByRole("menuitem", { name: `Preview ${template.nameEn}` })
    ).toHaveAttribute("target", "_blank");

    await page.goto(`${adminBaseUrl()}/pages`);
    for (const record of [
      { ...publishedPage, published: true },
      { ...draftPage, published: false }
    ]) {
      const pagesSearch = page.getByRole("searchbox", { name: "Search" });
      const matchingPagesResponse = page.waitForResponse((response) => {
        const url = new URL(response.url());
        return (
          url.pathname.endsWith("/api/v1/cms/pages") &&
          url.searchParams.get("search") === record.titleEn &&
          response.ok()
        );
      });
      await pagesSearch.fill(record.titleEn);
      await expect(page).toHaveURL(
        (url) => new URL(url).searchParams.get("search") === record.titleEn
      );
      await matchingPagesResponse;
      const pageRow = page.getByRole("row").filter({ hasText: record.titleEn });
      await expect(pageRow).toBeVisible();
      const moreActions = pageRow.getByRole("button", {
        name: `More actions for ${record.titleEn}`
      });
      await moreActions.click();
      await expect(moreActions).toHaveAttribute("aria-expanded", "true");
      await expect(page.getByRole("menuitem", { name: "Preview", exact: true })).toHaveAttribute(
        "target",
        "_blank"
      );
      if (record.published) {
        await expect(
          page.getByRole("menuitem", { name: "Open page", exact: true })
        ).toHaveAttribute("target", "_blank");
      } else {
        await expect(page.getByRole("menuitem", { name: "Open page", exact: true })).toHaveCount(0);
      }
    }
  } finally {
    await prisma.page.deleteMany({ where: { id: draftPage.id } });
  }
});

test("System and custom Templates offer bulk archiving without permanent deletion", async ({
  page
}) => {
  const systemTemplate = await prisma.template.findFirstOrThrow({
    where: { isSystem: true },
    select: { nameEn: true }
  });
  const customTemplate = await prisma.template.create({
    data: {
      key: `e2e-bulk-eligibility-${Date.now()}`,
      nameAr: "قالب اختبار الأرشفة الجماعية",
      nameEn: `E2E bulk eligibility ${Date.now()}`,
      purpose: "STANDARD",
      status: "DRAFT"
    },
    select: { id: true, nameEn: true }
  });

  try {
    await loginAsSeededAdmin(page);
    await page.goto(`${adminBaseUrl()}/pages/templates`);
    const search = page.getByRole("searchbox", { name: "Search" });

    const bulkActions = page.getByRole("toolbar", { name: "Bulk actions" });
    for (const template of [systemTemplate, customTemplate]) {
      await search.fill(template.nameEn);
      await search.press("Enter");
      const row = page.getByRole("row").filter({ hasText: template.nameEn });
      await row.getByRole("checkbox").check();
      await expect(bulkActions.getByRole("button", { name: "Archive", exact: true })).toBeVisible();
      await expect(bulkActions.getByRole("button", { name: "Delete", exact: true })).toHaveCount(0);
      await bulkActions.getByRole("button", { name: "Clear selection" }).click();
      await expect(bulkActions).toHaveCount(0);
    }
  } finally {
    await prisma.template.deleteMany({ where: { id: customTemplate.id } });
  }
});

test("Page editor initial load and manual scrolling remain stable", async ({ page }) => {
  test.setTimeout(90_000);
  const homePage = await prisma.page.findFirstOrThrow({
    where: { purpose: "HOME" },
    select: { id: true }
  });
  await loginAsSeededAdmin(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`${adminBaseUrl()}/pages/${homePage.id}`);

  const previewFrame = page.locator("iframe.visual-preview-frame");
  const previewStage = page.locator(".visual-preview-stage");
  const pageHeader = page.locator(".page-editor-header");
  await expect(previewFrame).toBeVisible();
  await expect(page.locator(".visual-preview-loading")).toHaveCount(0, { timeout: 30_000 });
  await expect(
    page
      .frameLocator("iframe.visual-preview-frame")
      .locator('[data-admin-preview-mode="composition"]')
  ).toHaveCount(1, { timeout: 30_000 });
  await page.waitForFunction(
    () => (document.querySelector<HTMLElement>(".visual-preview-stage")?.clientHeight ?? 0) > 0
  );
  expect(await page.evaluate(() => window.scrollY)).toBeLessThan(24);
  await expect(pageHeader).toHaveCSS("position", "sticky");
  await expect
    .poll(() => pageHeader.evaluate((header) => header.getBoundingClientRect().height))
    .toBe(72);

  await page.evaluate(() => window.scrollTo({ behavior: "instant", top: 500 }));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(450);
  await expect
    .poll(() =>
      pageHeader.evaluate((el) => {
        const header = document.querySelector(".admin-header")!.getBoundingClientRect();
        return Math.abs(el.getBoundingClientRect().top - header.bottom);
      })
    )
    .toBeLessThan(2);
  await page.evaluate(() => window.scrollTo({ behavior: "instant", top: 0 }));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(24);

  const sectionRows = page.locator(".visual-section-row__main");
  expect(await sectionRows.count()).toBeGreaterThan(1);
  await page.locator(".page-visual-editor").scrollIntoViewIfNeeded();
  const scrollBeforeSelection = await page.evaluate(() => window.scrollY);
  await sectionRows.nth(1).click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).not.toBe(scrollBeforeSelection);
  const selectedPreviewSection = page
    .frameLocator("iframe.visual-preview-frame")
    .locator(".admin-preview-widget-boundary.is-selected");
  await expect(selectedPreviewSection).toHaveCount(1);

  // On resize the renderer adjusts the scroll position to keep the selected
  // section below the toolbar, even when the preceding sections change height.
  async function selectedSectionOffset() {
    const top = await selectedPreviewSection.evaluate(
      (section) => section.getBoundingClientRect().top
    );
    return page.evaluate((sectionTop) => {
      const frame = document.querySelector<HTMLIFrameElement>("iframe.visual-preview-frame");
      const toolbar = document.querySelector<HTMLElement>(".page-visual-editor__toolbar");
      if (!frame || !toolbar || !frame.clientWidth) throw new Error("Missing editor geometry");
      const bounds = frame.getBoundingClientRect();
      const visibleTop = bounds.top + (sectionTop * bounds.width) / frame.clientWidth;
      return Math.abs(visibleTop - toolbar.getBoundingClientRect().bottom);
    }, top);
  }
  await expect.poll(selectedSectionOffset).toBeLessThanOrEqual(2);
  const stageWidthBefore = await previewStage.evaluate(
    (stage) => stage.getBoundingClientRect().width
  );

  await page.getByRole("button", { name: "Tablet public Page preview" }).click();
  await expect(page.getByRole("button", { name: "Tablet public Page preview" })).toHaveAttribute(
    "aria-pressed",
    "true"
  );
  await expect
    .poll(() => previewStage.evaluate((stage) => stage.getBoundingClientRect().width))
    .not.toBe(stageWidthBefore);
  await expect.poll(selectedSectionOffset).toBeLessThanOrEqual(2);

  await page.evaluate(() => window.scrollTo({ behavior: "instant", top: 900 }));
  await expect
    .poll(() => pageHeader.evaluate((header) => header.getBoundingClientRect().bottom))
    .toBeLessThan(0);
});

test("visual editor toolbar fixes without layout jump and keeps the sidebar aligned", async ({
  page
}) => {
  test.setTimeout(90_000);
  const homePage = await prisma.page.findFirstOrThrow({
    where: { purpose: "HOME" },
    select: { id: true }
  });
  await loginAsSeededAdmin(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${adminBaseUrl()}/pages/${homePage.id}`);

  const toolbar = page.locator(".page-visual-editor__toolbar");
  const slot = page.locator(".page-visual-editor__toolbar-slot");
  const workspace = page.locator(".visual-canvas-workspace");
  const previewStage = page.locator(".visual-preview-stage");
  await expect(toolbar).toBeVisible();
  await slot.scrollIntoViewIfNeeded();
  const preview = page.frameLocator("iframe.visual-preview-frame");
  await expect(preview.locator('[data-admin-preview-mode="composition"]')).toHaveCount(1, {
    timeout: 30_000
  });
  const slotDocumentTop = await slot.evaluate(
    (element) => window.scrollY + element.getBoundingClientRect().top
  );
  await page.evaluate(
    (top) => window.scrollTo({ behavior: "instant", top }),
    slotDocumentTop - 160
  );
  await expect(toolbar).toHaveAttribute("data-position-mode", "flow");
  const workspaceDocumentTopBefore = await workspace.evaluate(
    (element) => window.scrollY + element.getBoundingClientRect().top
  );

  await page.evaluate((top) => window.scrollTo({ behavior: "instant", top }), slotDocumentTop + 4);
  await expect.poll(() => toolbar.getAttribute("data-position-mode")).toBe("fixed");
  const workspaceDocumentTopAfter = await workspace.evaluate(
    (element) => window.scrollY + element.getBoundingClientRect().top
  );
  expect(Math.abs(workspaceDocumentTopAfter - workspaceDocumentTopBefore)).toBeLessThanOrEqual(1);

  await expect
    .poll(() =>
      page.evaluate(() => {
        const toolbarElement = document.querySelector<HTMLElement>(".page-visual-editor__toolbar")!;
        const sidebarElement = document.querySelector<HTMLElement>(".visual-editor-sidebar")!;
        const toolbarRect = toolbarElement.getBoundingClientRect();
        const sidebarRect = sidebarElement.getBoundingClientRect();
        return Math.max(
          Math.abs(toolbarRect.top - 72),
          Math.abs(sidebarRect.top - toolbarRect.top)
        );
      })
    )
    .toBeLessThanOrEqual(2);

  const featureWheel = preview.locator(".features-wheel-layout--immersive").first();
  await expect(featureWheel).toHaveCount(1);
  await expect(featureWheel).toHaveAttribute("data-feature-wheel-version", "v2");
  await expect(featureWheel.locator(".features-wheel-compact-stack")).toBeHidden();
  await expect(featureWheel.getByRole("tablist")).toBeVisible();
  expect(
    await featureWheel.evaluate((element) => element.getBoundingClientRect().height)
  ).toBeLessThanOrEqual(902);

  await page.getByRole("button", { name: "Tablet public Page preview" }).click();
  await expect(page.getByRole("button", { name: "Tablet public Page preview" })).toHaveAttribute(
    "aria-pressed",
    "true"
  );
  await expect(featureWheel.locator(".features-wheel-compact-stack")).toBeVisible();
  await expect(featureWheel.locator(".features-wheel-compact-stack__item")).toHaveCount(9);
  await expect(featureWheel.getByRole("tablist")).toBeHidden();
  const tabletGeometry = await featureWheel.evaluate((element) => ({
    documentOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    stageOverflow: element.scrollWidth - element.clientWidth,
    stageWidth: element.getBoundingClientRect().width,
    viewportWidth: document.documentElement.clientWidth
  }));
  expect(tabletGeometry.documentOverflow).toBeLessThanOrEqual(1);
  expect(tabletGeometry.stageOverflow).toBeLessThanOrEqual(1);
  expect(tabletGeometry.stageWidth).toBeLessThanOrEqual(tabletGeometry.viewportWidth + 1);
  await expect
    .poll(() => previewStage.evaluate((stage) => stage.scrollWidth - stage.clientWidth))
    .toBeLessThanOrEqual(1);
});

test("new Template keeps the English name and Stable key on one desktop row", async ({ page }) => {
  await loginAsSeededAdmin(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${adminBaseUrl()}/pages/templates/new`);

  const textboxes = page.locator("form.template-metadata-form input");
  await expect(textboxes).toHaveCount(2);

  const nameBox = await textboxes.nth(0).boundingBox();
  const keyBox = await textboxes.nth(1).boundingBox();

  expect(nameBox).not.toBeNull();
  expect(keyBox).not.toBeNull();
  expect(Math.abs((nameBox?.y ?? 0) - (keyBox?.y ?? 0))).toBeLessThan(8);
});

test("new Page keeps SEO title and Focus keyphrase on one desktop row", async ({ page }) => {
  await loginAsSeededAdmin(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${adminBaseUrl()}/pages/new`);

  const seoTitle = page.getByRole("textbox", {
    name: "Search result title in English",
    exact: true
  });
  const focusKeyphrase = page.getByRole("textbox", {
    name: "Focus keyphrase in English",
    exact: true
  });
  const seoTitleBox = await seoTitle.boundingBox();
  const focusKeyphraseBox = await focusKeyphrase.boundingBox();

  expect(seoTitleBox).not.toBeNull();
  expect(focusKeyphraseBox).not.toBeNull();
  expect(Math.abs((seoTitleBox?.y ?? 0) - (focusKeyphraseBox?.y ?? 0))).toBeLessThan(8);
});

test("unknown and retired Admin paths retain the authenticated recovery page", async ({ page }) => {
  await loginAsSeededAdmin(page);

  for (const path of ["/pages/widgets", "/unknown-admin-route"]) {
    await page.goto(`${adminBaseUrl()}${path}`);
    const recovery = page.getByRole("region", { name: "Error Page Not Found" });
    await expect(recovery.getByRole("heading", { name: /Page Not Found/ })).toBeVisible();
    await expect(recovery.getByRole("link", { name: "Dashboard", exact: true })).toBeVisible();
  }
});
