import { afterAll, expect, type Locator, type Page } from "@playwright/test";
import { test } from "./helpers/admin-test";
import { PrismaClient } from "../../packages/database/generated/prisma-client/index.js";

import { adminBaseUrl, loginAsSeededAdmin } from "./helpers/admin-auth";
import { expectAdminDocument } from "./helpers/admin-localization";

const prisma = new PrismaClient();

afterAll(async () => {
  await prisma.$disconnect();
});

test.describe.configure({ mode: "serial" });

test("Add Page reveals hidden localized errors and guards links, reload, and discard", async ({
  page
}) => {
  test.setTimeout(120_000);
  await loginAsSeededAdmin(page);
  await page.goto(`${adminBaseUrl()}/pages/new`);
  await expectAdminDocument(page, "en");

  const englishTitle = page.getByRole("textbox", { name: "Title in English", exact: true });
  await englishTitle.fill(`Editor safety ${Date.now()}`);
  await page.getByRole("button", { name: "Save as draft" }).click();
  const summary = page.getByRole("alert").filter({ hasText: "Page was not created" });
  await expect(summary).toContainText("Review the highlighted Page fields");
  await summary.locator("button[data-editor-issue-id]").first().click();
  const arabicTitle = page.getByRole("textbox", { name: "Title in Arabic", exact: true });
  await expect(arabicTitle).toBeFocused();
  await expect(arabicTitle).toHaveAttribute("data-editor-error-highlight", "true");

  await page.getByRole("link", { name: "Back to pages" }).click();
  let dialog = page.getByRole("alertdialog", { name: "Leave with unsaved changes?" });
  await expect(dialog.getByRole("button", { name: "Keep editing", exact: true })).toBeFocused();
  await dialog.getByRole("button", { name: "Keep editing", exact: true }).click();
  await expect(page).toHaveURL(/\/pages\/new$/);
  await page.getByRole("button", { name: "Switch Title to English" }).click();
  await expect(
    page.getByRole("textbox", { name: "Title in English", exact: true })
  ).not.toHaveValue("");

  const nativeDialog = page.waitForEvent("dialog");
  const reload = page.reload({ waitUntil: "domcontentloaded" });
  const beforeUnload = await nativeDialog;
  expect(beforeUnload.type()).toBe("beforeunload");
  await beforeUnload.accept();
  await reload;

  const reloadedTitle = page.getByRole("textbox", { name: "Title in English", exact: true });
  await reloadedTitle.fill(`Discarded safety ${Date.now()}`);
  await page.getByRole("link", { name: "Back to pages" }).click();
  dialog = page.getByRole("alertdialog", { name: "Leave with unsaved changes?" });
  await dialog.getByRole("button", { name: "Discard changes & leave" }).click();
  await expect(page).toHaveURL(/\/pages$/);
});

test("Edit Page retains metadata and Section drafts after a structured save failure", async ({
  page
}) => {
  test.setTimeout(120_000);
  const cmsPage = await prisma.page.findFirstOrThrow({
    where: { purpose: "HOME", widgets: { some: {} } },
    select: { id: true }
  });
  await loginAsSeededAdmin(page);
  await page.goto(`${adminBaseUrl()}/pages/${cmsPage.id}`);

  const title = page.locator("#page-title-en");
  const metadataDraft = `${await title.inputValue()} safety draft`;
  await title.fill(metadataDraft);
  await page.locator("#page-details-form-search-panel > summary").click();
  await page
    .getByRole("textbox", { name: "Canonical URL in English", exact: true })
    .fill("/editor-safety");
  const pagePattern = `**/api/v1/cms/pages/${cmsPage.id}/editorial`;
  await page.route(pagePattern, async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    await route.fulfill({
      contentType: "application/json",
      json: {
        code: "VALIDATION_FAILED",
        issues: [{ code: "REQUIRED", path: "titleEn" }]
      },
      status: 400
    });
  });
  await page
    .locator(".page-editor-header")
    .getByRole("button", { name: "Save as draft", exact: true })
    .click();
  const metadataFailure = page.getByRole("alert").filter({ hasText: "Page could not be saved" });
  await expect(metadataFailure).toBeVisible();
  await metadataFailure.locator("button[data-editor-issue-id]").click();
  await expect(title).toHaveAttribute("data-editor-error-highlight", "true");
  await expect(title).toBeFocused();
  await expect(title).toHaveValue(metadataDraft);
  await page.unroute(pagePattern);

  const firstSection = page.locator(".visual-section-row").first();
  await expect(firstSection).toBeVisible({ timeout: 30_000 });
  await firstSection.locator(".visual-section-row__main").click();
  const sectionField = editableSectionField(page);
  const sectionDraft = `${await sectionField.inputValue()} safety`.trim();
  await sectionField.fill(sectionDraft);
  await page.getByRole("link", { name: "Back to Pages" }).click();
  const dialog = page.getByRole("alertdialog", { name: "Leave with unsaved changes?" });
  await expect(dialog.getByText("Page details", { exact: true })).toBeVisible();
  expect(await dialog.locator("li").count()).toBeGreaterThanOrEqual(2);
  await dialog.getByRole("button", { name: "Keep editing", exact: true }).click();
  await expect(title).toHaveValue(metadataDraft);
  await expect(sectionField).toHaveValue(sectionDraft);
  await page.getByRole("link", { name: "Back to Pages" }).click();
  await page
    .getByRole("alertdialog", { name: "Leave with unsaved changes?" })
    .getByRole("button", { name: "Discard changes & leave" })
    .click();
  await expect(page).toHaveURL(/\/pages$/);
});

test("Template create, duplicate, and Section failures keep actionable drafts", async ({
  page
}) => {
  test.setTimeout(120_000);
  const heroSection = await prisma.templateSection.findFirstOrThrow({
    where: { blockDefinition: { key: "home.hero.homeHeroV2" } },
    select: { id: true, templateId: true }
  });
  await loginAsSeededAdmin(page);

  await page.goto(`${adminBaseUrl()}/pages/templates/new`);
  await page.getByLabel("Name in English").fill("Safety Template");
  await page.getByRole("button", { name: "Switch Name to Arabic" }).click();
  await page.getByLabel("Name in Arabic").fill("قالب الأمان");
  await page.locator("#template-key").fill(`safety_${Date.now()}`);
  const createPattern = "**/api/v1/cms/templates";
  await page.route(createPattern, async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    await route.fulfill({
      contentType: "application/json",
      json: { code: "TEMPLATE_KEY_EXISTS", fields: { key: true } },
      status: 409
    });
  });
  const create = page.getByRole("button", { name: "Save as draft" });
  await expect(create).toBeEnabled();
  await create.click();
  const createFailure = page.getByRole("alert").filter({ hasText: "Template could not be saved" });
  await expect(createFailure).toContainText("This stable key is already in use");
  await createFailure.locator("button[data-editor-issue-id]").click();
  await expect(page.locator("#template-key")).toBeFocused();
  await page.unroute(createPattern);
  await discardThrough(page.getByRole("link", { name: "Back to Templates" }), page);

  await page.goto(
    `${adminBaseUrl()}/pages/templates/new?duplicate=${encodeURIComponent(heroSection.templateId)}`
  );
  const duplicateName = page.getByLabel("Name in English");
  const duplicateDraft = `${await duplicateName.inputValue()} safety draft`;
  await duplicateName.fill(duplicateDraft);
  await page.getByRole("link", { name: "Back to Templates" }).click();
  const dialog = page.getByRole("alertdialog", { name: "Leave with unsaved changes?" });
  await dialog.getByRole("button", { name: "Keep editing", exact: true }).click();
  await expect(duplicateName).toHaveValue(duplicateDraft);
  await discardThrough(page.getByRole("link", { name: "Back to Templates" }), page);

  await page.goto(`${adminBaseUrl()}/pages/templates/${heroSection.templateId}`);
  const heroRow = page.locator(`#composition-section-${heroSection.id}`);
  await expect(heroRow).toBeVisible({ timeout: 30_000 });
  await heroRow.locator(".visual-section-row__main").click();
  const eyebrow = page.getByLabel("Eyebrow in English");
  const sectionDraft = `${await eyebrow.inputValue()} safety`.trim();
  await eyebrow.fill(sectionDraft);
  const sectionPattern = `**/api/v1/cms/templates/${heroSection.templateId}/editorial`;
  await page.route(sectionPattern, async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    await route.fulfill({
      contentType: "application/json",
      json: {
        code: "SECTION_VALIDATION_FAILED",
        issues: [
          {
            code: "REQUIRED",
            path: "contentEn.eyebrow",
            sectionId: heroSection.id
          }
        ]
      },
      status: 400
    });
  });
  await page
    .locator(".template-metadata-actions")
    .getByRole("button", { name: "Save as draft" })
    .click();
  const sectionFailure = page.getByRole("alert").filter({ hasText: "Section could not be saved" });
  await expect(sectionFailure).toBeVisible();
  await sectionFailure.locator("button[data-editor-issue-id]").click();
  await expect(eyebrow).toBeFocused();
  await expect(eyebrow).toHaveAttribute("aria-invalid", "true");
  await expect(eyebrow).toHaveValue(sectionDraft);
  await page.unroute(sectionPattern);
  await discardThrough(page.getByRole("link", { name: "Back to Templates" }), page);
});

test("Block-default validation focuses the inspector and preserves the failed draft", async ({
  page
}) => {
  test.setTimeout(120_000);
  await loginAsSeededAdmin(page);
  await page.goto(`${adminBaseUrl()}/pages/blocks`);
  await page.getByPlaceholder("Search Block name, key, or style").fill("Home Hero");
  await page.getByRole("link", { name: "Edit Device Hero" }).click();
  const eyebrow = page.getByLabel("Eyebrow in English");
  const original = await eyebrow.inputValue();
  const draft = `${original} safety`.trim();
  await eyebrow.fill(draft);
  const blockPattern = "**/api/v1/cms/blocks/*";
  await page.route(blockPattern, async (route) => {
    if (route.request().method() !== "PATCH") return route.continue();
    await route.fulfill({
      contentType: "application/json",
      json: {
        code: "SECTION_VALIDATION_FAILED",
        issues: [{ code: "REQUIRED", path: "contentEn.eyebrow" }]
      },
      status: 400
    });
  });
  await page.getByRole("button", { name: "Save Section" }).click();
  const blockFailure = page.getByRole("alert").filter({ hasText: "Block defaults were not saved" });
  await expect(blockFailure).toBeVisible();
  await blockFailure.locator("button[data-editor-issue-id]").click();
  await expect(eyebrow).toBeFocused();
  await expect(eyebrow).toHaveAttribute("aria-invalid", "true");
  await expect(eyebrow).toHaveValue(draft);
  await page.unroute(blockPattern);
  await eyebrow.fill(original);
  await page.getByRole("link", { name: "Back to Blocks" }).click();
  await expect(page).toHaveURL(/\/pages\/blocks$/);
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
});

test("session revalidation bypasses the dirty dialog and returns to Login", async ({ page }) => {
  test.setTimeout(120_000);
  await loginAsSeededAdmin(page);
  await page.goto(`${adminBaseUrl()}/pages/new`);
  await page
    .getByRole("textbox", { name: "Title in English", exact: true })
    .fill("Unsaved session");
  await page.route("**/api/v1/auth/session", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      json: { code: "UNAUTHORIZED" },
      status: 401
    });
  });

  const validation = page.waitForResponse("**/api/v1/auth/session");
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await validation;

  await expect(page).toHaveURL(/\/login\?/);
  expect(new URL(page.url()).searchParams.get("reason")).toBe("session-ended");
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
});

function editableSectionField(page: Page) {
  return page
    .locator(
      '.visual-section-inspector__body input:not([type="checkbox"]):not([type="radio"]), .visual-section-inspector__body textarea'
    )
    .first();
}

async function discardThrough(link: Locator, page: Page) {
  await link.click();
  await page
    .getByRole("alertdialog", { name: "Leave with unsaved changes?" })
    .getByRole("button", { name: "Discard changes & leave" })
    .click();
  await expect(page).toHaveURL(/\/pages\/templates$/);
}
