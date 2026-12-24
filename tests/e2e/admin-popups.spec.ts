import {
  expect,
  request as playwrightRequest,
  type APIRequestContext,
  type Page
} from "@playwright/test";
import { test } from "./helpers/admin-test";

import { adminBaseUrl, loginAsSeededAdmin } from "./helpers/admin-auth";
import { expectAdminDocument } from "./helpers/admin-localization";
import {
  createPopupCampaignFixture,
  deletePopupCampaign,
  type PopupCampaignFixture
} from "./helpers/popup-campaign";

let fixture: PopupCampaignFixture;
let contactFixture: PopupCampaignFixture;
let duplicateId = "";
let apiRequest: APIRequestContext;

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  apiRequest = await playwrightRequest.newContext();
  fixture = await createPopupCampaignFixture(apiRequest, {
    activate: false,
    delayMs: 3_000,
    label: "admin-workflow",
    priority: 250,
    targetPurpose: "ABOUT"
  });
  contactFixture = await createPopupCampaignFixture(apiRequest, {
    activate: false,
    delayMs: 3_000,
    kind: "CONTACT_FORM",
    label: "admin-contact-preview",
    targetPurpose: "ABOUT"
  });
});

test.afterAll(async () => {
  if (duplicateId) await deletePopupCampaign(apiRequest, duplicateId);
  await contactFixture?.cleanup();
  await fixture?.cleanup();
  await apiRequest?.dispose();
});

test("Popups has its own navigation between Blogs and Pricing and its global table is URL-owned", async ({
  page
}) => {
  await loginAsSeededAdmin(page);
  const popups = page.getByRole("button", { name: "Popups", exact: true });
  await expect(popups).toBeVisible();
  if ((await popups.getAttribute("aria-expanded")) !== "true") await popups.click();
  const items = page.locator("nav").getByRole("link");
  for (const label of ["All Popups", "Add New Popup", "Popup Types", "Popup Leads"]) {
    await expect(items.and(page.getByRole("link", { name: label, exact: true }))).toBeVisible();
  }
  const labels = await page
    .locator("nav button")
    .evaluateAll((nodes) => nodes.map((n) => n.textContent?.trim()));
  expect(labels.indexOf("Blogs")).toBeGreaterThanOrEqual(0);
  expect(labels.indexOf("Popups")).toBeGreaterThan(labels.indexOf("Blogs"));
  expect(labels.indexOf("Pricing")).toBeGreaterThan(labels.indexOf("Popups"));
  await page.goto(`${adminBaseUrl()}/pages/popups`);
  await expect(page).toHaveURL(`${adminBaseUrl()}/popups`);
  await expectAdminDocument(page, "en");
  await expect(page.getByRole("heading", { name: "Popups" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Add popup" })).toBeVisible();
  const search = page.getByRole("searchbox", { name: "Search" });
  await search.fill(fixture.campaign.nameEn);
  await search.press("Enter");
  await expect(page).toHaveURL((url) => url.searchParams.get("q") === fixture.campaign.nameEn);
  const row = page.getByRole("row").filter({ hasText: fixture.campaign.nameEn });
  await expect(row).toBeVisible();
  await expect(row).toContainText("Draft");
  await expect(row).toContainText("3 seconds");
  await row.getByRole("button", { name: `More actions for ${fixture.campaign.nameEn}` }).click();
  await expect(
    page.getByRole("menuitem", { name: `Preview ${fixture.campaign.nameEn}` })
  ).toHaveAttribute("target", "_blank");
});

test("editor preserves local conflict values, saves both locales, and previews unsaved content", async ({
  page
}) => {
  await loginAsSeededAdmin(page);
  await page.goto(`${adminBaseUrl()}/popups/${fixture.campaign.id}`);
  await expect(page.getByRole("heading", { name: fixture.campaign.nameEn })).toBeVisible();
  await expect(page.locator("header.page-editor-header")).toBeVisible();
  await expect(page.locator("#popup-global-settings")).not.toHaveAttribute("open", "");
  await expect(page.getByRole("button", { name: "Save popup" })).toHaveCount(1);
  await page.locator("#popup-global-settings summary").click();

  const englishName = page.getByRole("textbox", { name: "Internal name in English" });
  await fixture.update({ priority: fixture.campaign.priority + 1 });
  const conflictedValue = `${fixture.campaign.nameEn} Local value`;
  await englishName.fill(conflictedValue);
  await page.getByRole("button", { name: "Popup actions" }).click();
  await expect(page.getByRole("menuitem", { name: "Duplicate", exact: true })).toBeDisabled();
  await page.getByRole("link", { name: "All Popups", exact: true }).click();
  const unsavedDialog = page.getByRole("alertdialog", { name: "Leave with unsaved changes?" });
  await expect(
    unsavedDialog.getByRole("button", { name: "Keep editing", exact: true })
  ).toBeFocused();
  await unsavedDialog.getByRole("button", { name: "Keep editing", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/popups/${fixture.campaign.id}$`));
  await expect(englishName).toHaveValue(conflictedValue);
  await page.getByRole("button", { name: "Save popup" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Popup was not saved" })).toContainText(
    "The popup changed on the server"
  );
  await expect(englishName).toHaveValue(conflictedValue);

  await page.reload();
  await page.locator("#popup-global-settings summary").click();
  const savedEnglish = `${fixture.campaign.nameEn} Edited`;
  const savedArabic = `${fixture.campaign.nameAr} محرر`;
  await page.getByRole("textbox", { name: "Internal name in English" }).fill(savedEnglish);
  await page.getByRole("button", { name: "Switch Internal name to Arabic" }).click();
  await page.getByRole("textbox", { name: "Internal name in Arabic" }).fill(savedArabic);
  await page.getByRole("button", { name: "Switch Internal name to English" }).click();
  await page.getByRole("button", { name: "Save popup" }).click();
  await expect(page.getByText("Popup saved", { exact: true })).toBeVisible();

  const unsavedHeadline = "Unsaved protected preview headline";
  await page.getByRole("tab", { name: "Content" }).click();
  await page.getByRole("textbox", { name: "Headline in English" }).fill(unsavedHeadline);
  await page.getByRole("button", { name: "Preview", exact: true }).click();
  await page.waitForURL(new RegExp(`/popups/${fixture.campaign.id}/preview$`));
  await expect(page.getByText(/never writes dismissal storage/i)).toBeVisible();
  await ensureEnglishPreview(page);
  const frame = page.frameLocator("iframe.visual-preview-frame");
  await expect(frame.getByRole("dialog")).toBeVisible({ timeout: 15_000 });
  await expect(frame.getByRole("dialog")).toContainText(unsavedHeadline);
  await expect(frame.locator("[data-analytics-event]")).toHaveCount(0);
  await frame.getByRole("button", { name: "Close popup" }).click();
  await expect(frame.getByRole("dialog")).toHaveCount(0);
  const reopen = frame.getByRole("button", { name: "Reopen popup preview" });
  await expect(reopen).toBeFocused();
  await reopen.click();
  await expect(frame.getByRole("dialog")).toBeVisible();
  await fixture.refresh();
});

test("create workflow opens global settings, loads type-specific defaults, and reports readable errors", async ({
  page
}) => {
  await loginAsSeededAdmin(page);
  await page.goto(`${adminBaseUrl()}/popups/new`);
  await expect(page.locator("header.page-editor-header")).toBeVisible();
  await expect(page.locator("#popup-global-settings")).toHaveAttribute("open", "");
  await expect(page.getByRole("button", { name: "Create popup" })).toHaveCount(1);
  const kind = page.getByLabel("Popup type", { exact: true });
  await expect(kind).toHaveValue("OFFER");
  const trigger = page.locator("#popup-trigger");
  await expect(trigger).toHaveValue("DELAY");
  for (const value of ["HALFWAY", "NEAR_END", "CUSTOM"]) {
    await trigger.selectOption(value);
    await expect(trigger).toHaveValue(value);
  }
  await page.locator("#popup-scroll-percent").fill("72");
  await trigger.selectOption("DELAY");
  await expect(page.getByRole("tab")).toHaveText(["Content", "Benefits", "Primary action"]);
  await kind.selectOption("CONTACT_FORM");
  await expect(page.getByRole("tab")).toHaveText(["Content", "Lead form", "Media"]);
  await page.getByRole("tab", { name: "Lead form" }).click();
  const firstNameLabel = page.getByRole("textbox", { name: "First name in English" });
  await firstNameLabel.fill("Custom first name");
  await kind.selectOption("OFFER");
  await kind.selectOption("CONTACT_FORM");
  await page.getByRole("tab", { name: "Lead form" }).click();
  await expect(page.getByRole("textbox", { name: "First name in English" })).toHaveValue(
    "First name"
  );
  await page.getByRole("button", { name: "Create popup" }).click();
  const error = page.getByRole("alert").filter({ hasText: "Popup was not created" });
  await expect(error).toContainText("Popup was not created");
  await expect(error).toContainText("Review the highlighted fields and try again");
  await error.locator("button[data-editor-issue-id]").filter({ hasText: "nameAr" }).click();
  await expect(page.getByRole("textbox", { name: "Internal name in Arabic" })).toBeFocused();
});

test("contact preview validates and succeeds without a popup-lead POST", async ({ page }) => {
  await loginAsSeededAdmin(page);
  let popupLeadPosts = 0;
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().includes("/public/popup-leads")) {
      popupLeadPosts += 1;
    }
  });
  await page.goto(`${adminBaseUrl()}/popups/${contactFixture.campaign.id}`);
  await expect(page.getByText("Contact form campaign", { exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: "Preview", exact: true }).click();
  await page.waitForURL(new RegExp(`/popups/${contactFixture.campaign.id}/preview$`));
  await ensureEnglishPreview(page);
  const frame = page.frameLocator("iframe.visual-preview-frame");
  const dialog = frame.getByRole("dialog");
  await expect(dialog).toBeVisible({ timeout: 15_000 });
  const form = dialog.locator("form.promotional-popup__lead-form");
  expect(
    await form
      .locator("input")
      .evaluateAll((inputs) => inputs.map((input) => input.getAttribute("name")))
  ).toEqual(["firstName", "lastName", "phone", "email", "companyName", "role"]);
  for (const [name, value] of Object.entries({
    firstName: "Preview",
    lastName: "Person",
    phone: "+20 1012345678",
    email: "preview@example.test",
    companyName: "Preview Company",
    role: "Reviewer"
  }))
    await form.locator(`[name="${name}"]`).fill(value);
  await form.getByRole("button", { name: "Send details" }).click();
  await expect(dialog.getByText("Details sent", { exact: true })).toBeVisible();
  expect(popupLeadPosts).toBe(0);
  await page.goBack();
  await expect(page.getByRole("link", { name: "View leads" })).toBeVisible();
  await expect(page.locator("select#popup-type")).toHaveCount(0);
  await expect(page.locator("#popup-type")).toContainText("Contact form campaign");
});

test("accepted internal full-document navigation uses the shared discard dialog", async ({
  page
}) => {
  await loginAsSeededAdmin(page);
  await page.goto(`${adminBaseUrl()}/popups/${fixture.campaign.id}`);
  await page.locator("#popup-global-settings summary").click();
  const name = page.getByRole("textbox", { name: "Internal name in English" });
  await name.fill(`${await name.inputValue()} full-document draft`);
  await page.evaluate((href) => {
    const anchor = document.createElement("a");
    anchor.href = href;
    anchor.id = "full-document-popup-navigation";
    anchor.textContent = "Leave popup editor";
    document.body.append(anchor);
  }, `${adminBaseUrl()}/popups`);

  let nativeDialogs = 0;
  page.on("dialog", async (dialog) => {
    nativeDialogs += 1;
    await dialog.dismiss();
  });
  await page.locator("#full-document-popup-navigation").click();
  await page
    .getByRole("alertdialog", { name: "Leave with unsaved changes?" })
    .getByRole("button", { name: "Discard changes & leave" })
    .click();
  await page.waitForURL(`${adminBaseUrl()}/popups`);
  expect(nativeDialogs).toBe(0);
});

test("browser history keeps Popup drafts after rejected backward and forward traversal", async ({
  page
}) => {
  await loginAsSeededAdmin(page);
  await page.goto(`${adminBaseUrl()}/popups`);
  await page.locator(`a[href="/popups/${fixture.campaign.id}"]`).click();
  await page.locator("#popup-global-settings summary").click();
  let name = page.getByRole("textbox", { name: "Internal name in English" });
  const persistedName = await name.inputValue();
  await page.getByRole("link", { name: "All Popups", exact: true }).click();
  await page.locator(`a[href="/popups/${fixture.campaign.id}"]`).click();
  await page.locator("#popup-global-settings summary").click();
  name = page.getByRole("textbox", { name: "Internal name in English" });
  await name.fill(`${persistedName} editor-B rejected back`);
  await expect(page.locator(".page-editor-unsaved")).toHaveText("Unsaved");
  await page.evaluate(() => window.history.back());
  let historyDialog = page.getByRole("alertdialog", { name: "Leave with unsaved changes?" });
  await expect(historyDialog).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/popups/${fixture.campaign.id}$`));
  await historyDialog.getByRole("button", { name: "Keep editing", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/popups/${fixture.campaign.id}$`));
  await expect(name).toHaveValue(`${persistedName} editor-B rejected back`);

  await name.fill(persistedName);
  await page.evaluate(() => {
    window.history.pushState({}, "", `${window.location.pathname}?history-safety=1`);
  });
  await page.evaluate(() => window.history.back());
  await expect(page).toHaveURL(new RegExp(`/popups/${fixture.campaign.id}$`));
  // A clean history traversal may remount the editor with its settings closed.
  const settings = page.locator("#popup-global-settings");
  await expect(settings.locator("summary")).toBeVisible();
  if ((await settings.getAttribute("open")) === null) await settings.locator("summary").click();
  await expect(name).toHaveValue(persistedName);

  await name.fill(`${persistedName} rejected forward`);
  await page.evaluate(() => window.history.forward());
  historyDialog = page.getByRole("alertdialog", { name: "Leave with unsaved changes?" });
  await expect(historyDialog).toBeVisible();
  await historyDialog.getByRole("button", { name: "Keep editing", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/popups/${fixture.campaign.id}$`));
  await expect(name).toHaveValue(`${persistedName} rejected forward`);
});

test("duplicate, readiness errors, activation, dismissal reset, and archive are managed", async ({
  page
}) => {
  await loginAsSeededAdmin(page);
  await page.goto(`${adminBaseUrl()}/popups/${fixture.campaign.id}`);

  const sourceName = fixture.campaign.nameEn;
  await expect(page.getByRole("heading", { name: sourceName })).toBeVisible();
  await page.getByRole("button", { name: "Popup actions" }).click();
  await page.getByRole("menuitem", { name: "Duplicate", exact: true }).click();
  await page.waitForURL(/\/popups\/[A-Za-z0-9_-]+$/);
  duplicateId = new URL(page.url()).pathname.split("/").at(-1) ?? "";
  expect(duplicateId).not.toBe("");
  await expect(page.getByText("Popup duplicated", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: `${sourceName} Copy` })).toBeVisible();

  await page.goto(`${adminBaseUrl()}/popups/${fixture.campaign.id}`);
  const originalMediaId = fixture.campaign.sharedMediaId;
  await page.getByRole("tab", { name: "Content" }).click();
  await page
    .locator(".media-picker-field")
    .first()
    .getByRole("button", { name: /Remove .* from Shared image/ })
    .click();
  await page.getByRole("button", { name: "Save popup" }).click();
  await expect(page.getByText("Popup saved", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Popup actions" }).click();
  await page.getByRole("menuitem", { name: "Activate", exact: true }).click();
  const readinessError = page.getByRole("alert").filter({ hasText: "Popup was not activated" });
  await expect(readinessError).toContainText("Review the highlighted fields and try again");
  await expect(readinessError).toContainText("Choose a public popup image");

  await fixture.update({ sharedMediaId: originalMediaId });
  await page.reload();
  await page.getByRole("button", { name: "Popup actions" }).click();
  await page.getByRole("menuitem", { name: "Activate", exact: true }).click();
  await expect(page.getByText("Active", { exact: true })).toBeVisible();
  const revisionBefore = (await fixture.refresh()).publicRevision;
  await page.getByRole("button", { name: "Popup actions" }).click();
  await page.getByRole("menuitem", { name: "Reset dismissal", exact: true }).click();
  await expect(page.getByText("Popup dismissal reset", { exact: true })).toBeVisible();
  const resetRecord = await fixture.refresh();
  expect(resetRecord.publicRevision).toBeGreaterThan(revisionBefore);
  await page.getByRole("button", { name: "Popup actions" }).click();
  await page.getByRole("menuitem", { name: "Archive", exact: true }).click();
  await expect(page.getByText("Archived", { exact: true })).toBeVisible();
});

async function ensureEnglishPreview(page: Page) {
  const languageToggle = page.getByRole("button", { name: /Preview in (Arabic|English)/ });
  await languageToggle.waitFor({ state: "visible" });
  if ((await languageToggle.getAttribute("aria-label")) === "Preview in English") {
    await languageToggle.click();
  }
}
