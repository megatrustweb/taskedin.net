import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import {
  expect,
  request as playwrightRequest,
  type APIRequestContext,
  type Page
} from "@playwright/test";
import { test } from "./helpers/admin-test";
import { adminLabel } from "./helpers/admin-localization";
import { PrismaClient } from "../../packages/database/generated/prisma-client/index.js";

import { adminBaseUrl, loginAsSeededAdmin, usePlaywrightPublicSite } from "./helpers/admin-auth";
import {
  createPopupCampaignFixture,
  deletePopupCampaign,
  popupApi,
  type PopupCampaignFixture
} from "./helpers/popup-campaign";
import {
  createPopupLeadFixture,
  type PopupLeadFixture,
  type PopupLeadRecord
} from "./helpers/popup-lead";

if (!process.env.DATABASE_URL) process.loadEnvFile(".env");
const prisma = new PrismaClient();
const requireDatabaseDependency = createRequire(`${process.cwd()}/packages/database/package.json`);
const argon2 = requireDatabaseDependency("argon2") as { hash(value: string): Promise<string> };
const readOnlyPassword = "PopupLeadsE2E!2026";
const runKey = randomUUID();
const readOnlyEmail = `popup-leads-read-${runKey}@example.test`;
let readOnlyStaffId = "";
let readOnlyRoleId = "";
let apiRequest: APIRequestContext;
let campaign: PopupCampaignFixture;
let snapshotCampaign: PopupCampaignFixture;
let leads: PopupLeadFixture;
let snapshotLeads: PopupLeadFixture;
let lead: PopupLeadRecord;
let snapshotLead: PopupLeadRecord;
let snapshotCampaignName = "";

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  apiRequest = await playwrightRequest.newContext();
  campaign = await createPopupCampaignFixture(apiRequest, {
    delayMs: 0,
    kind: "CONTACT_FORM",
    label: "admin-lead-workflow",
    targetPurpose: "FAQ"
  });
  leads = createPopupLeadFixture(campaign.campaign.id);
  lead = await leads.submit(
    apiRequest,
    leadInput(campaign, {
      firstName: "Admin",
      lastName: "Workflow",
      email: "popup-lead-admin@example.test"
    })
  );

  snapshotCampaign = await createPopupCampaignFixture(apiRequest, {
    delayMs: 0,
    kind: "CONTACT_FORM",
    label: "admin-lead-snapshot",
    targetPurpose: "BLOG_INDEX"
  });
  snapshotCampaignName = snapshotCampaign.campaign.nameEn;
  snapshotLeads = createPopupLeadFixture(snapshotCampaign.campaign.id);
  snapshotLead = await snapshotLeads.submit(
    apiRequest,
    leadInput(snapshotCampaign, {
      firstName: "Deleted",
      lastName: "Source",
      email: "popup-lead-snapshot@example.test"
    })
  );
  await deletePopupCampaign(apiRequest, snapshotCampaign.campaign.id);

  const popupLeadsRead = await prisma.permission.findUniqueOrThrow({
    where: { key: "popup_leads.read" }
  });
  const role = await prisma.role.create({
    data: {
      key: `e2e_popup_leads_read_${runKey}`,
      nameAr: "قارئ عملاء اختبار",
      nameEn: "Popup Leads E2E Reader",
      permissions: { create: { permissionId: popupLeadsRead.id } }
    }
  });
  readOnlyRoleId = role.id;
  const staff = await prisma.staffUser.create({
    data: {
      displayName: "Popup Leads E2E Reader",
      email: readOnlyEmail,
      passwordHash: await argon2.hash(readOnlyPassword),
      role: { connect: { id: role.id } },
      status: "ACTIVE"
    }
  });
  readOnlyStaffId = staff.id;
});

test.afterAll(async () => {
  try {
    await snapshotLeads?.cleanup();
    await leads?.cleanup();
    await snapshotCampaign?.cleanup();
    await campaign?.cleanup();
  } finally {
    if (readOnlyStaffId) {
      await prisma.auditLog.deleteMany({ where: { actorId: readOnlyStaffId } });
      await prisma.staffUser.delete({ where: { id: readOnlyStaffId } }).catch(() => null);
    }
    if (readOnlyRoleId)
      await prisma.role.delete({ where: { id: readOnlyRoleId } }).catch(() => null);
    await prisma.$disconnect();
    await apiRequest?.dispose();
  }
});

test("Popup Leads navigation and list keep PII search out of the URL", async ({ page }) => {
  await loginAsSeededAdmin(page);
  const popups = page.getByRole("button", { name: "Popups", exact: true });
  if ((await popups.getAttribute("aria-expanded")) !== "true") await popups.click();
  const popupLeadsLink = page.getByRole("link", { name: "Popup Leads", exact: true });
  await expect(popupLeadsLink).toHaveAttribute("href", "/popups/leads");
  await popupLeadsLink.click();
  await expect(page.getByRole("heading", { name: "Popup Leads" })).toBeVisible();

  const search = page.getByRole("searchbox", { name: "Search" });
  await search.fill(lead.email);
  await search.press("Enter");
  await expect(page.getByRole("row").filter({ hasText: lead.email })).toBeVisible();
  expect(page.url()).not.toContain(encodeURIComponent(lead.email));
  expect(new URL(page.url()).searchParams.has("q")).toBe(false);

  await page.getByLabel("Status", { exact: true }).selectOption("NEW");
  await expect(page).toHaveURL((url) => url.searchParams.get("status") === "NEW");
  await page.getByLabel("Campaign", { exact: true }).selectOption(campaign.campaign.id);
  await expect(page).toHaveURL(
    (url) => url.searchParams.get("popupCampaignId") === campaign.campaign.id
  );
  await page.getByLabel("Sort", { exact: true }).selectOption("updatedAt");
  await expect(page).toHaveURL((url) => url.searchParams.get("sort") === "updatedAt");
  await page.getByLabel("Direction", { exact: true }).selectOption("asc");
  await expect(page).toHaveURL((url) => url.searchParams.get("direction") === "asc");
  await page.getByLabel("Rows per page", { exact: true }).selectOption("200");
  await expect(page).toHaveURL(
    (url) =>
      url.searchParams.get("status") === "NEW" &&
      url.searchParams.get("popupCampaignId") === campaign.campaign.id &&
      url.searchParams.get("sort") === "updatedAt" &&
      url.searchParams.get("direction") === "asc" &&
      url.searchParams.get("pageSize") === "200"
  );
  await expect(page.getByRole("row").filter({ hasText: lead.email })).toBeVisible();
  await expect(page.getByLabel(/Select row/)).toHaveCount(0);
  // Delivery status is read-only. The list must never offer a bulk export or sync action.
  const main = page.locator("main");
  await expect(main.getByText(/bulk|export/i)).toHaveCount(0);
  await expect(
    main
      .getByRole("row")
      .filter({ hasText: lead.email })
      .locator("small")
      .filter({ hasText: /Odoo/i })
  ).toBeVisible();
  for (const role of ["button", "link", "menuitem", "switch", "combobox"] as const) {
    await expect(main.getByRole(role, { name: /bulk|export|odoo/i })).toHaveCount(0);
  }
});

test("lead detail displays context and recovers from an optimistic status conflict", async ({
  page
}) => {
  await loginAsSeededAdmin(page);
  await page.goto(`${adminBaseUrl()}/popups/leads/${lead.id}`);
  for (const value of [
    lead.firstName,
    lead.lastName,
    lead.phone,
    lead.email,
    lead.companyName,
    lead.role,
    campaign.campaign.nameEn,
    campaign.targetPath.en
  ]) {
    await expect(page.getByText(value, { exact: true }).first()).toBeVisible();
  }
  await popupApi(apiRequest, "PATCH", `/forms/popup-leads/${lead.id}/status`, {
    status: "IN_PROGRESS",
    expectedVersion: lead.version
  });
  await page.getByLabel("Status", { exact: true }).selectOption("RESOLVED");
  await page.getByRole("button", { name: "Update status" }).click();
  await expect(page.getByText(/Reloaded the latest lead/)).toBeVisible();
  await expect(page.getByLabel("Status", { exact: true })).toHaveValue("IN_PROGRESS");
  await page.getByLabel("Status", { exact: true }).selectOption("RESOLVED");
  await page.getByRole("button", { name: "Update status" }).click();
  await expect(page.getByText("Lead status updated", { exact: true })).toBeVisible();
  lead = (await leads.get(lead.id))!;
  expect(lead.status).toBe("RESOLVED");
});

test("deleted popup relations retain their campaign and Page snapshots", async ({ page }) => {
  await loginAsSeededAdmin(page);
  await page.goto(`${adminBaseUrl()}/popups/leads/${snapshotLead.id}`);
  await expect(page.getByText(snapshotCampaignName, { exact: true })).toBeVisible();
  await expect(page.getByText(snapshotLead.pagePath, { exact: true })).toBeVisible();
  await expect(page.locator(`a[href="/popups/${snapshotCampaign.campaign.id}"]`)).toHaveCount(0);
});

test("popup_leads.read staff can inspect leads but cannot change their status", async ({
  page
}) => {
  await loginAsReadOnlyStaff(page);
  await page.goto(`${adminBaseUrl()}/popups/leads/${lead.id}`);
  await expect(page.getByText(lead.email, { exact: true })).toBeVisible();
  await expect(
    page.getByText(adminLabel("popupLeads.detail.statusPermission", "en"), { exact: true })
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Update status" })).toHaveCount(0);
});

function leadInput(
  source: PopupCampaignFixture,
  overrides: Partial<Record<"firstName" | "lastName" | "email", string>>
) {
  return {
    popupCampaignId: source.campaign.id,
    campaignPublicRevision: source.campaign.publicRevision,
    pageId: source.targetPage.id,
    language: "en" as const,
    idempotencyKey: randomUUID(),
    firstName: overrides.firstName ?? "Popup",
    lastName: overrides.lastName ?? "Lead",
    phone: "+20 1098765432",
    email: overrides.email ?? "popup-lead@example.test",
    companyName: "Taskedin E2E",
    role: "Tester"
  };
}

async function loginAsReadOnlyStaff(page: Page) {
  await usePlaywrightPublicSite(page);
  await page.goto(`${adminBaseUrl()}/login`);
  await page.locator("#login-email").fill(readOnlyEmail);
  await page.locator("#login-password").fill(readOnlyPassword);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/\/dashboard(?:\?.*)?$/);
}
