import { expect, type Locator, type Page, type Response } from "@playwright/test";
import { test } from "./helpers/admin-test";
import { PrismaClient } from "../../packages/database/generated/prisma-client/index.js";

import { adminBaseUrl, loginAsSeededAdmin } from "./helpers/admin-auth";
import { expectAdminDocument } from "./helpers/admin-localization";

const prisma = new PrismaClient();
const runKey = `e2e-composition-${Date.now()}`;
const normalizedTemplateKey = runKey.replaceAll("-", "_");
const templateName = `E2E Composition ${Date.now()}`;
const pageName = `E2E Composition Page ${Date.now()}`;

test.afterAll(async () => {
  const pages = await prisma.page.findMany({
    where: { slugEn: { startsWith: runKey } },
    select: { id: true }
  });
  if (pages.length) {
    await prisma.page.deleteMany({ where: { id: { in: pages.map((page) => page.id) } } });
  }

  const templates = await prisma.template.findMany({
    where: { key: { startsWith: normalizedTemplateKey } },
    select: { id: true }
  });
  if (templates.length) {
    await prisma.template.deleteMany({
      where: { id: { in: templates.map((template) => template.id) } }
    });
  }
  await prisma.$disconnect();
});

test.describe.configure({ mode: "serial" });

test("Admin manages Block defaults, Template presets, and copied Page compositions", async ({
  page
}) => {
  test.setTimeout(180_000);
  await loginAsSeededAdmin(page);

  await page.goto(`${adminBaseUrl()}/pages/widgets`);
  await expect(page).toHaveURL(/\/pages\/widgets$/);
  await expect(page.getByRole("heading", { name: /Page Not Found/ })).toBeVisible();

  await page.goto(`${adminBaseUrl()}/pages/blocks`);
  await expectAdminDocument(page, "en");
  await expect(page.getByRole("heading", { name: "Blocks Library" })).toBeVisible();
  await expect(page.getByRole("link", { name: /^Edit / }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: /Add Block|Delete Block/ })).toHaveCount(0);

  await page.getByPlaceholder("Search Block name, key, or style").fill("Home Hero");
  const heroEdit = page.getByRole("link", { name: "Edit Device Hero" });
  await expect(heroEdit).toBeVisible();
  await heroEdit.click();
  await expect(page.getByText(/Defaults for future additions/)).toBeVisible();

  const heroEyebrow = page.getByLabel("Eyebrow in English");
  await expect(heroEyebrow).toBeVisible();
  const originalEyebrow = await heroEyebrow.inputValue();
  let savedDefaults = false;
  let originalFailure: unknown;
  try {
    await heroEyebrow.fill(`${originalEyebrow} E2E`.trim());
    const response = await saveBlockDefaults(page);
    savedDefaults = response.ok();
    await expectBlockDefaultsSaved(page, response);
  } catch (error) {
    originalFailure = error;
  } finally {
    if (savedDefaults) {
      try {
        await page.getByRole("tab", { name: "Content", exact: true }).click();
        await heroEyebrow.fill(originalEyebrow);
        await expectBlockDefaultsSaved(page, await saveBlockDefaults(page));
      } catch (cleanupError) {
        if (originalFailure === undefined) {
          originalFailure = cleanupError;
        } else {
          test.info().annotations.push({
            type: "Block defaults cleanup failed",
            description: String(cleanupError)
          });
        }
      }
    }
  }
  if (originalFailure !== undefined) throw originalFailure;

  await page.goto(`${adminBaseUrl()}/pages/templates/new`);
  await page.getByLabel("Name in English").fill(templateName);
  await page.getByRole("button", { name: "Switch Name to Arabic" }).click();
  await page.getByLabel("Name in Arabic").fill(`قالب ${runKey}`);
  await page.locator('.template-metadata-form input[pattern="[A-Za-z0-9_-]+"]').fill(runKey);
  await page.locator(".template-metadata-form select").last().selectOption("ABOUT");
  await page.getByRole("button", { name: "Save as draft" }).click();
  await page.waitForURL(/\/pages\/templates\/[0-9a-f-]+$/);
  await expect(page.getByRole("heading", { name: templateName })).toBeVisible();

  const projections: string[] = [];
  const trackPicker = (request: { url(): string }) => {
    const url = new URL(request.url());
    if (url.pathname.endsWith("/cms/blocks") && url.searchParams.get("includePreview") === "true") {
      projections.push(url.searchParams.get("page") ?? "");
    }
  };
  page.on("request", trackPicker);
  await page.getByRole("button", { name: "Open Blocks Library" }).click();
  const blockPicker = page.getByRole("dialog", { name: "Blocks Library" });
  await expect(blockPicker).toBeVisible();
  await expect(blockPicker.locator(".block-preview-thumbnail iframe").first()).toBeVisible();
  page.off("request", trackPicker);
  expect(projections).toEqual(["1"]);
  const blockCards = blockPicker.locator(".block-picker-card");
  await expect(blockCards.first().locator("strong")).toBeInViewport();
  await expect(blockCards.first().locator('bdi[lang="ar"]')).not.toBeEmpty();
  expect(await page.evaluate(() => document.body.style.overflow)).toBe("hidden");
  const results = blockPicker.getByRole("region", { name: "Blocks Library results" });
  const pageScrollBeforeWheel = await page.evaluate(() => window.scrollY);
  await results.hover();
  await page.mouse.wheel(0, 700);
  await expect.poll(() => results.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  expect(await page.evaluate(() => window.scrollY)).toBe(pageScrollBeforeWheel);
  await results.evaluate((element) => element.scrollTo({ top: 0 }));
  const blockSearch = blockPicker.getByRole("searchbox");
  await blockSearch.fill("Home Hero");
  await expect(blockPicker.getByRole("link", { name: "Preview Device Hero" })).toBeVisible();
  await blockSearch.clear();
  expect(await blockCards.count()).toBeGreaterThanOrEqual(2);
  const blockOptions = await blockCards
    .locator("strong")
    .evaluateAll((names) => names.slice(0, 2).map((name) => name.textContent?.trim() ?? ""));
  expect(blockOptions).toHaveLength(2);
  await blockCards.nth(0).click();
  await blockCards.nth(1).locator(".block-picker-card__select").click();
  await blockPicker.getByRole("checkbox", { name: "Show selected only" }).check();
  await expect(blockCards.locator("strong")).toHaveText(blockOptions);
  await expect(blockCards.locator('button[aria-pressed="true"]')).toHaveCount(2);
  const addSelectedSections = page.getByRole("button", {
    name: "Add selected Sections (2)"
  });
  await expect(addSelectedSections).toBeVisible();
  await addSelectedSections.click();
  await expect(blockPicker).toHaveCount(0);

  const templateRows = page.locator(".visual-section-row");
  await expect(templateRows).toHaveCount(2);
  await expect(page.getByTitle(/public Page preview/)).toBeVisible();
  await templateRows.first().locator(".visual-section-row__main").click();
  const templateField = editableContentField(page);
  const templateContent = `${templateName} section content`;
  await templateField.fill(templateContent);
  await expect(page.getByText("Unsaved", { exact: true })).toBeVisible();
  await page
    .locator(".template-metadata-actions")
    .getByRole("button", { name: "Save as draft" })
    .click();
  await expect(page.getByText("Unsaved", { exact: true })).toHaveCount(0);
  await expect(templateRows).toHaveCount(2);

  const firstBlockName = blockOptions[0]!;
  await page.getByRole("button", { name: `Hide ${firstBlockName}` }).click();
  await expect(page.getByRole("button", { name: `Show ${firstBlockName}` })).toBeVisible();
  await page.getByRole("button", { name: `Show ${firstBlockName}` }).click();
  await expect(page.getByRole("button", { name: `Hide ${firstBlockName}` })).toBeVisible();
  await keyboardReorder(page.getByRole("button", { name: `Drag ${firstBlockName}` }), "ArrowDown");
  await page
    .locator(".template-metadata-actions")
    .getByRole("button", { name: "Save as draft" })
    .click();
  await expect(page.getByText("Unsaved", { exact: true })).toHaveCount(0);

  await page.goto(`${adminBaseUrl()}/pages/templates`);
  await searchTemplates(page, runKey);
  await expect(page.getByText(templateName, { exact: true })).toBeVisible();
  const activationRow = page.getByRole("row").filter({ hasText: templateName });
  await activationRow.getByRole("button", { name: `More actions for ${templateName}` }).click();
  await page.getByRole("menuitem", { name: `Activate ${templateName}` }).click();
  await expect(
    page.getByRole("row").filter({ hasText: templateName }).getByText("Active", { exact: true })
  ).toBeVisible();

  await page.goto(`${adminBaseUrl()}/pages/new`);
  await fillLocalized(page, "Title", pageName, `صفحة ${runKey}`);
  await fillLocalized(page, "Slug", runKey, runKey);
  const templateSelect = page.locator(".page-form-grid--settings select").first();
  await selectOptionStartingWith(templateSelect, templateName);
  await page.getByRole("button", { name: "Save as draft" }).click();
  await page.waitForURL(/\/pages\/[0-9a-f-]+$/);
  await expect(page.getByRole("heading", { name: pageName })).toBeVisible();
  const pageEditorUrl = page.url();
  const sourceTemplate = page.locator("#page-template");
  await expect(sourceTemplate).toBeVisible();
  await expect(sourceTemplate).toHaveText(templateName);

  const pageRows = page.locator(".visual-section-row");
  await expect(pageRows).toHaveCount(2);
  await pageRows.filter({ hasText: firstBlockName }).locator(".visual-section-row__main").click();
  await expect(editableContentField(page)).toHaveValue(templateContent);
  await editableContentField(page).fill(`${templateContent} on Page`);
  await expect(page.getByText("Unsaved", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Save Section" })).toHaveCount(0);
  await page
    .locator(".page-visual-editor__workspace")
    .evaluate((workspace) => workspace.scrollIntoView({ block: "start", behavior: "instant" }));
  const sidebarSave = page
    .locator(".page-save-footer")
    .getByRole("button", { name: "Save as draft" });
  await expect(sidebarSave).toBeInViewport();
  await sidebarSave.click();
  await expect(page.getByText("Unsaved", { exact: true })).toHaveCount(0);
  await expect(page.getByText(`Custom — based on ${templateName}`, { exact: true })).toHaveCount(0);
  await expect(pageRows).toHaveCount(2);

  await page.getByRole("button", { name: `Hide ${firstBlockName}` }).click();
  await expect(page.getByRole("button", { name: `Show ${firstBlockName}` })).toBeVisible();
  // Page visibility is a draft until Save Page commits the structural change.
  await expect(sourceTemplate).toHaveText(templateName);
  // Hiding the selected section closes the inspector. Save from the persistent header.
  const headerDraft = page.locator(".page-editor-header [value=draft]");
  await expect(headerDraft).toBeVisible();
  await expect(headerDraft).toBeEnabled();
  await headerDraft.click();
  await expect(sourceTemplate).toContainText(`Custom — based on ${templateName}`);
  const picker = page.getByRole("dialog", { name: "Source template" });
  const confirm = page.getByRole("alertdialog");
  async function chooseTemplate(action: "Append sections from" | "Replace sections with") {
    await sourceTemplate.click();
    await picker.getByRole("searchbox").fill(templateName);
    await picker.getByRole("button", { name: `${action} ${templateName}` }).click();
    await expect(confirm).toContainText(templateName);
  }
  await chooseTemplate("Replace sections with");
  await page.keyboard.press("Escape");
  await expect(confirm).toHaveCount(0);
  await expect(pageRows).toHaveCount(2);
  await chooseTemplate("Append sections from");
  await confirm.getByRole("button", { name: "Append Sections" }).click();
  await expect(pageRows).toHaveCount(4);
  await headerDraft.click();
  await expect(page.getByText("Unsaved", { exact: true })).toHaveCount(0);
  await expect(sourceTemplate).toContainText(`Custom — based on ${templateName}`);
  await chooseTemplate("Replace sections with");
  await confirm.getByRole("button", { name: "Replace all Sections" }).click();
  await expect(pageRows).toHaveCount(2);
  await headerDraft.click();
  await expect(page.getByText("Unsaved", { exact: true })).toHaveCount(0);
  await expect(sourceTemplate).toBeVisible();
  await expect(sourceTemplate).toHaveText(templateName);
  await expect(page.getByText(`Custom — based on ${templateName}`, { exact: true })).toHaveCount(0);

  await page.goto(`${adminBaseUrl()}/pages/templates`);
  await searchTemplates(page, runKey);
  await expect(page.getByText(templateName, { exact: true })).toBeVisible();
  const templateRow = page.getByRole("row").filter({ hasText: templateName });
  await expect(templateRow.getByText("1 Page", { exact: true })).toBeVisible();
  await templateRow.getByRole("checkbox").check();
  const bulkActions = page.getByRole("toolbar", { name: "Bulk actions" });
  await expect(bulkActions).toBeVisible();
  await expect(bulkActions.getByRole("button", { name: "Delete", exact: true })).toHaveCount(0);
  await bulkActions.getByRole("button", { name: "Archive", exact: true }).click();
  await expect(page.getByText("1 Template archived", { exact: true })).toBeVisible();
  await expect(templateRow.getByText("Archived", { exact: true })).toBeVisible();

  // Archiving preserves the linked Page and its independent section snapshots.
  await page.goto(pageEditorUrl);
  await expect(page.getByRole("heading", { name: pageName })).toBeVisible();
  await expect(sourceTemplate).toHaveText(templateName);
  await expect(pageRows).toHaveCount(2);
  await pageRows.filter({ hasText: firstBlockName }).locator(".visual-section-row__main").click();
  await expect(editableContentField(page)).toHaveValue(templateContent);
});

test("Pages, Blocks, and Templates remain usable across the Admin window classes", async ({
  page
}) => {
  test.setTimeout(120_000);
  await loginAsSeededAdmin(page);

  const routes = [
    { path: "/pages", heading: "All Pages" },
    { path: "/pages/blocks", heading: "Blocks Library" },
    { path: "/pages/templates", heading: "Templates" }
  ] as const;

  for (const width of [390, 720, 1024, 1440, 1728] as const) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of routes) {
      await page.goto(`${adminBaseUrl()}${route.path}`);
      await expect(page.getByRole("heading", { name: route.heading })).toBeVisible();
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
  }
});

function editableContentField(page: Page): Locator {
  return page
    .locator(
      '.visual-section-inspector__body input:not([type="checkbox"]):not([type="radio"]), .visual-section-inspector__body textarea'
    )
    .first();
}

async function saveBlockDefaults(page: Page): Promise<Response> {
  const response = page.waitForResponse(
    (candidate) =>
      candidate.request().method() === "PATCH" &&
      /\/api\/v1\/cms\/blocks\/[^/]+$/.test(new URL(candidate.url()).pathname)
  );
  await page.getByRole("button", { name: "Save Section" }).click();
  return response;
}

async function expectBlockDefaultsSaved(page: Page, response: Response): Promise<void> {
  const problem = response.ok() ? "" : await response.text();
  expect(response.ok(), `Block defaults PATCH failed (${response.status()}): ${problem}`).toBe(
    true
  );
  await expect(page.getByText("Block defaults saved")).toBeVisible();
  await dismissNotification(page);
}

async function fillLocalized(page: Page, label: string, english: string, arabic: string) {
  await page.getByLabel(`${label} in English`, { exact: true }).fill(english);
  await page.getByRole("button", { name: `Switch ${label} to Arabic` }).click();
  await page.getByLabel(`${label} in Arabic`, { exact: true }).fill(arabic);
}

async function selectOptionStartingWith(select: Locator, prefix: string): Promise<void> {
  const value = await select.locator("option").evaluateAll((options, expectedPrefix) => {
    const match = options.find((option) => option.textContent?.trim().startsWith(expectedPrefix));
    return match ? (match as HTMLOptionElement).value : "";
  }, prefix);
  expect(value, `Expected an option starting with ${prefix}`).not.toBe("");
  await select.selectOption(value);
}

async function searchTemplates(page: Page, search: string): Promise<void> {
  const response = page.waitForResponse((candidate) => {
    const url = new URL(candidate.url());
    return (
      url.pathname.endsWith("/api/v1/cms/templates") &&
      url.searchParams.get("search") === search &&
      candidate.ok()
    );
  });
  await page.getByPlaceholder("Search Template name or key").fill(search);
  await response;
}

async function keyboardReorder(handle: Locator, direction: "ArrowDown" | "ArrowUp") {
  await handle.focus();
  await handle.press("Space");
  await handle.press(direction);
  await handle.press("Space");
}

async function dismissNotification(page: Page): Promise<void> {
  const close = page.getByRole("button", { name: "Close notification" }).last();
  await close.click();
  await expect(close).toBeHidden();
}
