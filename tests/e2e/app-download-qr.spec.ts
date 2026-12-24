import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { afterAll, beforeAll, expect, type Locator, type Page } from "@playwright/test";
import { test } from "./helpers/admin-test";
import {
  PrismaClient,
  type AppDownloadQrMetric,
  type Prisma
} from "../../packages/database/generated/prisma-client/index.js";

import { adminBaseUrl, usePlaywrightPublicSite } from "./helpers/admin-auth";

if (!process.env.DATABASE_URL) process.loadEnvFile(".env");

const prisma = new PrismaClient();
const requireDatabaseDependency = createRequire(`${process.cwd()}/packages/database/package.json`);
const argon2 = requireDatabaseDependency("argon2") as {
  hash(value: string): Promise<string>;
};
const mobileShowcaseBlockKey = "home.app_store_links.mobileShowcase";
const iosUserAgent =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148";
const androidUserAgent =
  "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36";
const otherUserAgent = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Safari/537.36";

type TargetSection = {
  config: Prisma.JsonValue;
  id: string;
  pageId: string;
};

let target: TargetSection | undefined;
let originalMetric: AppDownloadQrMetric | null = null;
let iosUrl = "";
let androidUrl = "";
let testAdminId = "";
const testAdminEmail = `app-download-e2e-${randomUUID()}@example.invalid`;
const testAdminPassword = `Qr-e2e-${randomUUID()}`;
const expected = { androidScans: 0, iosScans: 0, otherScans: 0, totalScans: 0 };

function routingConfig(config: Prisma.JsonValue) {
  if (!config || typeof config !== "object" || Array.isArray(config)) {
    throw new Error("The seeded mobile-showcase config is unavailable.");
  }
  const appStoreExternalLinkKey = config.appStoreExternalLinkKey;
  const googlePlayExternalLinkKey = config.googlePlayExternalLinkKey;
  if (
    typeof appStoreExternalLinkKey !== "string" ||
    typeof googlePlayExternalLinkKey !== "string"
  ) {
    throw new Error("The seeded mobile-showcase managed destinations are unavailable.");
  }
  return { appStoreExternalLinkKey, googlePlayExternalLinkKey };
}

async function currentCounts() {
  if (!target) throw new Error("The app-download E2E target was not initialized.");
  return prisma.appDownloadQrMetric.findUniqueOrThrow({
    where: { pageWidgetId: target.id },
    select: { androidScans: true, iosScans: true, otherScans: true, totalScans: true }
  });
}

async function expectCurrentCounts() {
  await expect.poll(currentCounts).toEqual(expected);
}

function metricValue(metrics: Locator, label: string) {
  return metrics
    .locator("dt")
    .filter({ hasText: new RegExp(`^${label}$`) })
    .locator("..")
    .locator("dd");
}

async function loginAsAppDownloadAdmin(page: Page) {
  await usePlaywrightPublicSite(page);
  await page.goto(`${adminBaseUrl()}/login`);
  await page.locator("#login-email").fill(testAdminEmail);
  await page.locator("#login-password").fill(testAdminPassword);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/\/dashboard(?:\?.*)?$/);
}

test.describe.configure({ mode: "serial" });

beforeAll(async () => {
  const role = await prisma.role.findUniqueOrThrow({ where: { key: "super_admin" } });
  const testAdmin = await prisma.staffUser.create({
    data: {
      displayName: "App Download E2E Admin",
      email: testAdminEmail,
      passwordHash: await argon2.hash(testAdminPassword),
      roles: { create: { roleId: role.id } },
      status: "ACTIVE"
    }
  });
  testAdminId = testAdmin.id;
  target = await prisma.pageWidget.findFirstOrThrow({
    where: {
      blockDefinition: { key: mobileShowcaseBlockKey },
      page: { purpose: "HOME", status: "PUBLISHED" },
      status: "ACTIVE",
      widgetDefinition: { key: "app_store_links", status: "ACTIVE" }
    },
    select: { config: true, id: true, pageId: true }
  });
  originalMetric = await prisma.appDownloadQrMetric.findUnique({
    where: { pageWidgetId: target.id }
  });
  await prisma.appDownloadQrMetric.upsert({
    where: { pageWidgetId: target.id },
    create: { pageWidgetId: target.id },
    update: {
      androidScans: 0,
      iosScans: 0,
      lastScannedAt: null,
      otherScans: 0,
      totalScans: 0
    }
  });

  const keys = routingConfig(target.config);
  const links = await prisma.externalLink.findMany({
    where: { key: { in: [keys.appStoreExternalLinkKey, keys.googlePlayExternalLinkKey] } },
    select: { key: true, url: true }
  });
  const byKey = new Map(links.map((link) => [link.key, link.url]));
  iosUrl = byKey.get(keys.appStoreExternalLinkKey) ?? "";
  androidUrl = byKey.get(keys.googlePlayExternalLinkKey) ?? "";
  expect(iosUrl).toMatch(/^https?:\/\//);
  expect(androidUrl).toMatch(/^https?:\/\//);
});

afterAll(async () => {
  try {
    if (target) {
      await prisma.pageWidget.update({
        where: { id: target.id },
        data: { config: target.config as Prisma.InputJsonValue }
      });
      if (originalMetric) {
        await prisma.appDownloadQrMetric.upsert({
          where: { pageWidgetId: target.id },
          create: originalMetric,
          update: {
            androidScans: originalMetric.androidScans,
            createdAt: originalMetric.createdAt,
            iosScans: originalMetric.iosScans,
            lastScannedAt: originalMetric.lastScannedAt,
            otherScans: originalMetric.otherScans,
            totalScans: originalMetric.totalScans,
            updatedAt: originalMetric.updatedAt
          }
        });
      } else {
        await prisma.appDownloadQrMetric.deleteMany({ where: { pageWidgetId: target.id } });
      }
    }
  } finally {
    if (testAdminId) {
      await prisma.auditLog.deleteMany({ where: { actorId: testAdminId } });
      await prisma.staffUser.deleteMany({ where: { id: testAdminId } });
    }
    await prisma.$disconnect();
  }
});

test("iOS, Android, and unknown scans redirect once and increment one platform", async ({
  request
}) => {
  for (const scan of [
    { userAgent: iosUserAgent, location: iosUrl, counter: "iosScans" },
    { userAgent: androidUserAgent, location: androidUrl, counter: "androidScans" },
    { userAgent: otherUserAgent, location: "options", counter: "otherScans" }
  ] as const) {
    const response = await request.get(`/app-download/${target!.id}`, {
      headers: { "user-agent": scan.userAgent },
      maxRedirects: 0
    });
    expect(response.status()).toBe(302);
    const location = response.headers().location;
    if (scan.location === "options") {
      expect(location).toBe(`/app-download/${target!.id}/options`);
    } else {
      expect(location).toBe(scan.location);
    }
    expected[scan.counter] += 1;
    expected.totalScans += 1;
    await expectCurrentCounts();
  }
});

test("invalid IDs and invalid managed configuration fail without counting", async ({ request }) => {
  const before = { ...expected };
  const missing = await request.get("/app-download/11111111-1111-4111-8111-111111111111", {
    headers: { "user-agent": iosUserAgent },
    maxRedirects: 0
  });
  expect(missing.status()).toBe(404);
  await expectCurrentCounts();

  const config = routingConfig(target!.config);
  const invalidConfig = { ...(target!.config as Prisma.JsonObject) };
  delete invalidConfig.appStoreExternalLinkKey;
  await prisma.pageWidget.update({
    where: { id: target!.id },
    data: { config: invalidConfig as Prisma.InputJsonValue }
  });
  try {
    const invalid = await request.get(`/app-download/${target!.id}`, {
      headers: { "user-agent": iosUserAgent },
      maxRedirects: 0
    });
    expect(invalid.status()).toBe(503);
    await expectCurrentCounts();
    expect(expected).toEqual(before);
  } finally {
    await prisma.pageWidget.update({
      where: { id: target!.id },
      data: {
        config: {
          ...(target!.config as Prisma.JsonObject),
          appStoreExternalLinkKey: config.appStoreExternalLinkKey
        } as Prisma.InputJsonValue
      }
    });
  }
});

test("concurrent scans increment atomically", async ({ request }) => {
  const count = 12;
  const responses = await Promise.all(
    Array.from({ length: count }, () =>
      request.get(`/app-download/${target!.id}`, {
        headers: { "user-agent": androidUserAgent },
        maxRedirects: 0
      })
    )
  );
  expect(responses.every((response) => response.status() === 302)).toBe(true);
  expect(responses.every((response) => response.headers().location === androidUrl)).toBe(true);
  expected.androidScans += count;
  expected.totalScans += count;
  await expectCurrentCounts();
});

test("the unknown-device chooser options request does not count a second scan", async ({
  request
}) => {
  const scan = await request.get(`/app-download/${target!.id}`, {
    headers: { "user-agent": otherUserAgent },
    maxRedirects: 0
  });
  expect(scan.status()).toBe(302);
  expected.otherScans += 1;
  expected.totalScans += 1;
  await expectCurrentCounts();

  const options = await request.get(scan.headers().location);
  expect(options.status()).toBe(200);
  await expectCurrentCounts();
});

test("the no-JavaScript chooser stays bilingual, focusable, and overflow-free", async ({
  baseURL,
  browser
}) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
  const page = await context.newPage();
  try {
    for (const width of [360, 720, 1024, 1440, 1728]) {
      await page.setViewportSize({ width, height: 900 });
      const response = await page.goto(`/app-download/${target!.id}/options?lang=en`, {
        waitUntil: "domcontentloaded"
      });
      expect(response?.status()).toBe(200);
      await expect(page.getByRole("heading", { name: "Choose your store" })).toBeVisible();
      await expect(page.getByText("اختر متجر التطبيقات", { exact: true })).toHaveCount(0);
      const iosLink = page.getByRole("link", { name: "Download Taskedin on the App Store" });
      const androidLink = page.getByRole("link", { name: "Get Taskedin on Google Play" });
      await expect(iosLink).toHaveAttribute("href", iosUrl);
      await expect(androidLink).toHaveAttribute("href", androidUrl);
      await expect(iosLink.locator("img")).toBeVisible();
      await expect(androidLink.locator("img")).toBeVisible();
      const boxes = await Promise.all([iosLink.boundingBox(), androidLink.boundingBox()]);
      expect(boxes[0]?.width).toBe(boxes[1]?.width);
      expect(boxes[0]?.height).toBe(boxes[1]?.height);
      await iosLink.focus();
      await expect(iosLink).toBeFocused();
      expect(
        await iosLink.evaluate((link) => Number.parseFloat(getComputedStyle(link).outlineWidth))
      ).toBeGreaterThan(0);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
      ).toBe(true);
    }
  } finally {
    await context.close();
  }
  await expectCurrentCounts();
});

test("Admin Advanced settings show the managed destinations and matching read-only totals", async ({
  page
}) => {
  await loginAsAppDownloadAdmin(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${adminBaseUrl()}/pages/${target!.pageId}`);
  await page
    .locator(".visual-section-row")
    .filter({ hasText: "Mobile App Showcase" })
    .locator(".visual-section-row__main")
    .click();
  await page.getByText("Advanced", { exact: true }).click();

  await expect(page.getByRole("heading", { name: "App download routing" })).toBeVisible();
  await expect(page.getByLabel("iOS App Store link")).toHaveValue("app_store");
  await expect(page.getByLabel("Android Google Play link")).toHaveValue("google_play");
  const metrics = page.getByRole("region", { name: "App download scan metrics" });
  await expect(metrics).toBeVisible();
  await expect(metricValue(metrics, "Total scans")).toHaveText(
    new Intl.NumberFormat("en-US").format(expected.totalScans)
  );
  await expect(metricValue(metrics, "iOS")).toHaveText(
    new Intl.NumberFormat("en-US").format(expected.iosScans)
  );
  await expect(metricValue(metrics, "Android")).toHaveText(
    new Intl.NumberFormat("en-US").format(expected.androidScans)
  );
  await expect(metricValue(metrics, "Other")).toHaveText(
    new Intl.NumberFormat("en-US").format(expected.otherScans)
  );
  await expect(metrics.locator("input, select, textarea")).toHaveCount(0);
});
