import {
  expect,
  request as playwrightRequest,
  test,
  type APIRequestContext,
  type Page
} from "@playwright/test";

import {
  authenticatePopupApi,
  createPopupCampaignFixture,
  popupApi,
  type PopupCampaignFixture,
  type PopupCampaignRecord
} from "./helpers/popup-campaign";
import { createPopupLeadFixture, type PopupLeadFixture } from "./helpers/popup-lead";

let fixture: PopupCampaignFixture;
let contactFixture: PopupCampaignFixture;
let popupLeadFixture: PopupLeadFixture;
let apiRequest: APIRequestContext;

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  apiRequest = await playwrightRequest.newContext();
  fixture = await createPopupCampaignFixture(apiRequest, {
    delayMs: 3000,
    label: "public-runtime",
    priority: 500,
    targetPurpose: "PRICING"
  });
  contactFixture = await createPopupCampaignFixture(apiRequest, {
    delayMs: 0,
    kind: "CONTACT_FORM",
    label: "public-lead-runtime",
    targetPurpose: "CONTACT"
  });
  popupLeadFixture = createPopupLeadFixture(contactFixture.campaign.id);
});

test.afterAll(async () => {
  await popupLeadFixture?.cleanup();
  await contactFixture?.cleanup();
  await fixture?.cleanup();
  await apiRequest?.dispose();
});

test("contact popup submits exactly six bilingual lead fields idempotently and retains failures", async ({
  page
}) => {
  const legacyCounts = await popupLeadFixture.legacyFormCounts();
  const response = await page.goto(contactFixture.targetPath.en, { waitUntil: "load" });
  expect(response?.ok()).toBe(true);
  let dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  let form = dialog.locator("form.promotional-popup__lead-form");
  await expect(form.locator("input")).toHaveCount(6);
  for (const input of await form.locator("input").all()) {
    await expect(input).toHaveAttribute("required", "");
  }
  expect(
    await form
      .locator("input")
      .evaluateAll((inputs) => inputs.map((input) => input.getAttribute("name")))
  ).toEqual(["firstName", "lastName", "phone", "email", "companyName", "role"]);

  const values = {
    firstName: "Eleanor",
    lastName: "Rigby",
    phone: "+20 1012345678",
    email: "popup-lead-public@example.test",
    companyName: "E2E Systems",
    role: "QA Lead"
  };
  for (const [name, value] of Object.entries(values))
    await form.locator(`[name="${name}"]`).fill(value);
  const requestPromise = page.waitForRequest(
    (request) => request.method() === "POST" && request.url().includes("/api/v1/public/popup-leads")
  );
  const responsePromise = page.waitForResponse(
    (reply) =>
      reply.request().method() === "POST" && reply.url().includes("/api/v1/public/popup-leads")
  );
  await form.getByRole("button", { name: "Send details" }).click();
  const submittedRequest = await requestPromise;
  const submittedResponse = await responsePromise;
  expect(submittedResponse.status()).toBe(201);
  const receipt = (await submittedResponse.json()) as {
    id: string;
    status: string;
    createdAt: string;
  };
  expect(Object.keys(receipt).sort()).toEqual(["createdAt", "id", "status"]);
  await popupLeadFixture.track(receipt.id);
  await expect(dialog.getByText("Details sent", { exact: true })).toBeVisible();

  const submission = submittedRequest.postDataJSON();
  const retry = await apiRequest.post(publicPopupLeadUrl(), { data: submission });
  expect(retry.status()).toBe(201);
  expect(await retry.json()).toEqual(receipt);
  expect(await popupLeadFixture.countByIdempotencyKey(String(submission.idempotencyKey))).toBe(1);
  expect(await popupLeadFixture.legacyFormCounts()).toEqual(legacyCounts);

  await page.route("**/api/v1/public/popup-leads", (route) =>
    route.fulfill({
      status: 500,
      contentType: "application/json",
      body: JSON.stringify({ message: "Safe failure" })
    })
  );
  await page.reload({ waitUntil: "load" });
  dialog = page.getByRole("dialog");
  form = dialog.locator("form.promotional-popup__lead-form");
  const retryValues = {
    ...values,
    firstName: "Failure",
    lastName: "Retained",
    email: "popup-lead-failure@example.test"
  };
  for (const [name, value] of Object.entries(retryValues)) {
    await form.locator(`[name="${name}"]`).fill(value);
  }
  await form.getByRole("button", { name: "Send details" }).click();
  await expect(dialog.getByText("We couldn’t send your details", { exact: true })).toBeVisible();
  for (const [name, value] of Object.entries(retryValues)) {
    await expect(form.locator(`[name="${name}"]`)).toHaveValue(value);
  }

  await page.unroute("**/api/v1/public/popup-leads");
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  await page.goto(contactFixture.targetPath.ar, { waitUntil: "load" });
  const arabicDialog = page.getByRole("dialog");
  await expect(arabicDialog).toBeVisible();
  const arabicForm = arabicDialog.locator("form.promotional-popup__lead-form");
  await expect(arabicForm.locator("input")).toHaveCount(6);
  expect(
    await arabicForm
      .locator("input")
      .evaluateAll((inputs) => inputs.map((input) => input.getAttribute("name")))
  ).toEqual(["firstName", "lastName", "phone", "email", "companyName", "role"]);
  for (const label of [
    "الاسم الأول",
    "اسم العائلة",
    "رقم الهاتف",
    "البريد الإلكتروني",
    "اسم الشركة",
    "المسمى الوظيفي"
  ]) {
    await expect(arabicForm.getByLabel(new RegExp(label))).toBeVisible();
  }
});

test("opens three seconds after full load, not merely after hydration starts", async ({ page }) => {
  try {
    const response = await page.goto(fixture.targetPath.en, { waitUntil: "load" });
    expect(response?.ok()).toBe(true);
    const loadedAt = Date.now();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toHaveCount(0);
    await expect(dialog).toBeVisible({ timeout: 6500 });
    expect(Date.now() - loadedAt).toBeGreaterThanOrEqual(2750);
    await expect(dialog.getByRole("heading")).toContainText(publicHeadline("en"));
  } finally {
    await fixture.update({ delayMs: 0 });
  }
});

test("session dismissal survives navigation but remains scoped to the current revision", async ({
  page
}) => {
  await openTarget(page, "en");
  await page.getByRole("button", { name: "Close popup" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.goto(fixture.ctaPath.en);
  await page.goto(fixture.targetPath.en);
  await expect(page.getByRole("dialog")).toHaveCount(0);

  const revisionBefore = fixture.campaign.publicRevision;
  await fixture.resetDismissal();
  expect(fixture.campaign.publicRevision).toBe(revisionBefore + 1);
  await page.reload({ waitUntil: "load" });
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("persistent dismissal suppresses later Pages until an audited revision reset", async ({
  page
}) => {
  await clearPopupStorage(page);
  await openTarget(page, "ar");
  await page.getByRole("checkbox", { name: "عدم الإظهار مرة أخرى" }).check();
  await page.getByRole("button", { name: "إغلاق النافذة" }).click();
  await page.reload({ waitUntil: "load" });
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await fixture.resetDismissal();
  await page.reload({ waitUntil: "load" });
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("selected targeting keeps non-target Pages free of popup markup", async ({ page }) => {
  await clearPopupStorage(page);
  await page.goto(fixture.ctaPath.en, { waitUntil: "load" });
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator("main.site-main")).toBeVisible();
});

test("overlapping activations are advisory and the later deadline replaces the dialog", async ({
  page
}) => {
  await fixture.update({ delayMs: 3000 });
  const disjoint = await createPopupCampaignFixture(apiRequest, {
    delayMs: 0,
    label: "public-disjoint-about",
    targetPurpose: "ABOUT"
  });
  const overlap = await createPopupCampaignFixture(apiRequest, {
    activate: false,
    delayMs: 0,
    label: "public-overlap",
    targetPurpose: "PRICING"
  });
  const allPages = await createPopupCampaignFixture(apiRequest, {
    activate: false,
    delayMs: 0,
    label: "public-all-pages",
    targetMode: "ALL_PAGES",
    targetPurpose: "HOME"
  });
  try {
    await clearPopupStorage(page);
    await openTarget(page, "en");
    await expect(page.getByRole("dialog")).toContainText(publicHeadline("en"));
    await page.goto(disjoint.targetPath.en, { waitUntil: "load" });
    await expect(page.getByRole("dialog")).toContainText(
      disjoint.headline.en.replace(/<\/?highlight>/g, "")
    );

    for (const candidate of [overlap, allPages]) {
      const before = await candidate.refresh();
      const warning = await popupApi<{ conflicts: { campaignId: string }[] }>(
        apiRequest,
        "POST",
        "/cms/popups/check-target-conflicts",
        {
          campaignId: before.id,
          targetMode: before.targetMode,
          targetPageIds: before.targetPageIds
        }
      );
      expect(warning.conflicts.some((item) => item.campaignId === fixture.campaign.id)).toBe(true);
      const response = await activationRequest(apiRequest, before);
      expect(response.status()).toBe(201);
      expect((await candidate.refresh()).status).toBe("ACTIVE");
      expect((await fixture.refresh()).status).toBe("ACTIVE");
      expect((await disjoint.refresh()).status).toBe("ACTIVE");
    }
    await allPages.update({ delayMs: 5000 });
    await page.goto(fixture.targetPath.ar, { waitUntil: "load" });
    const dialog = page.locator(".promotional-popup__dialog");
    for (const current of [overlap, fixture, allPages]) {
      await expect(dialog).toContainText(current.headline.ar.replace(/<\/?highlight>/g, ""));
      await expect(dialog).toHaveCount(1);
    }
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(page.locator("body")).not.toHaveCSS("overflow", "hidden");
  } finally {
    await allPages.cleanup();
    await overlap.cleanup();
    await disjoint.cleanup();
    await fixture.update({ delayMs: 0 });
  }
});

test("concurrent activation of two different campaigns can share one Page", async () => {
  const first = await createPopupCampaignFixture(apiRequest, {
    delayMs: 0,
    label: "public-concurrent-first",
    targetPurpose: "FAQ"
  });
  first.campaign = await popupApi<PopupCampaignRecord>(
    apiRequest,
    "POST",
    `/cms/popups/${first.campaign.id}/deactivate`,
    { expectedVersion: first.campaign.version }
  );
  const second = await createPopupCampaignFixture(apiRequest, {
    activate: false,
    delayMs: 0,
    label: "public-concurrent-second",
    targetPageIds: [first.targetPage.id],
    targetPurpose: "FAQ"
  });
  const otherContext = await playwrightRequest.newContext();
  await authenticatePopupApi(otherContext);
  try {
    const [firstResponse, secondResponse] = await Promise.all([
      activationRequest(apiRequest, first.campaign),
      activationRequest(otherContext, second.campaign)
    ]);
    expect([firstResponse.status(), secondResponse.status()]).toEqual([201, 201]);
    const records = await Promise.all([first.refresh(), second.refresh()]);
    expect(records.filter(({ status }) => status === "ACTIVE")).toHaveLength(2);
  } finally {
    await second.cleanup();
    await first.cleanup();
    await otherContext.dispose();
  }
});

test("stale cleanup preserves similarly prefixed campaigns outside the exact namespace", async () => {
  const lookalike = await createPopupCampaignFixture(apiRequest, {
    activate: false,
    label: "namespace-checker",
    targetPurpose: "HOME"
  });
  const stale = await createPopupCampaignFixture(apiRequest, {
    activate: false,
    label: "namespace-check",
    targetPurpose: "HOME"
  });
  let replacement: PopupCampaignFixture | null = null;
  try {
    replacement = await createPopupCampaignFixture(apiRequest, {
      activate: false,
      label: "namespace-check",
      targetPurpose: "HOME"
    });
    await expect(lookalike.refresh()).resolves.toMatchObject({ id: lookalike.campaign.id });
    await expect(stale.refresh()).rejects.toThrow();
  } finally {
    await replacement?.cleanup();
    await lookalike.cleanup();
  }
});

test("CTA navigation uses the resolved managed Page destination", async ({ page }) => {
  await clearPopupStorage(page);
  await openTarget(page, "en");
  await page.getByRole("link", { name: "View page" }).click();
  await expect(page).toHaveURL(new RegExp(`${escapeRegExp(fixture.ctaPath.en)}(?:[?#]|$)`));
});

test("the complete public Page remains usable without JavaScript and no popup is rendered", async ({
  baseURL,
  browser
}) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
  const page = await context.newPage();
  try {
    const response = await page.goto(fixture.targetPath.en, { waitUntil: "domcontentloaded" });
    expect(response?.ok()).toBe(true);
    await expect(page.locator("main.site-main")).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.locator("footer.shell-footer")).toBeVisible();
  } finally {
    await context.close();
  }
});

async function openTarget(page: Page, language: "ar" | "en") {
  const response = await page.goto(fixture.targetPath[language], { waitUntil: "load" });
  expect(response?.ok()).toBe(true);
  await expect(page.getByRole("dialog")).toBeVisible();
}

async function clearPopupStorage(page: Page) {
  await page.goto(fixture.targetPath.en, { waitUntil: "domcontentloaded" });
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
}

function publicHeadline(language: "ar" | "en") {
  return fixture.headline[language].replace(/<\/?highlight>/g, "");
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function activationRequest(request: APIRequestContext, campaign: PopupCampaignRecord) {
  const backendPort = Number(process.env.PLAYWRIGHT_BACKEND_PORT ?? 4100);
  return request.post(`http://localhost:${backendPort}/api/v1/cms/popups/${campaign.id}/activate`, {
    data: { expectedVersion: campaign.version }
  });
}

function publicPopupLeadUrl() {
  const backendPort = Number(process.env.PLAYWRIGHT_BACKEND_PORT ?? 4100);
  return `http://localhost:${backendPort}/api/v1/public/popup-leads`;
}
