import { NotFoundException, ServiceUnavailableException } from "@nestjs/common";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AppDownloadService } from "./app-download.service.js";

const pageWidgetId = "11111111-1111-4111-8111-111111111111";
const pageId = "22222222-2222-4222-8222-222222222222";
const templateSectionId = "33333333-3333-4333-8333-333333333333";
const blockId = "44444444-4444-4444-8444-444444444444";
const iosUrl = "https://apps.apple.com/eg/app/taskedin/id1593347270";
const androidUrl = "https://play.google.com/store/apps/details?id=com.megatrust.taskedinpro";

const routingConfig = {
  presentation: { widgetKey: "app_store_links", preset: "mobileShowcase" },
  appStoreExternalLinkKey: "app_store",
  googlePlayExternalLinkKey: "google_play"
};

function pageWidget(overrides: Record<string, unknown> = {}) {
  return {
    id: pageWidgetId,
    status: "ACTIVE",
    config: routingConfig,
    page: { id: pageId, parentId: null, status: "PUBLISHED" },
    widgetDefinition: { key: "app_store_links", status: "ACTIVE" },
    blockDefinition: { status: "ACTIVE" },
    ...overrides
  };
}

function links(overrides: Record<string, Record<string, unknown>> = {}) {
  return [
    {
      key: "app_store",
      type: "APP_STORE",
      status: "ACTIVE",
      url: iosUrl,
      ...overrides.app_store
    },
    {
      key: "google_play",
      type: "GOOGLE_PLAY",
      status: "ACTIVE",
      url: androidUrl,
      ...overrides.google_play
    }
  ];
}

function createHarness() {
  const prisma = {
    pageWidget: { findUnique: vi.fn().mockResolvedValue(pageWidget()) },
    page: {
      findMany: vi.fn().mockResolvedValue([{ id: pageId, parentId: null }])
    },
    externalLink: { findMany: vi.fn().mockResolvedValue(links()) },
    appDownloadQrMetric: {
      upsert: vi.fn().mockResolvedValue({}),
      findUnique: vi.fn().mockResolvedValue(null)
    },
    templateSection: { findUnique: vi.fn().mockResolvedValue(null) },
    blockDefinition: { findUnique: vi.fn().mockResolvedValue(null) }
  };
  const service = new AppDownloadService(
    prisma as unknown as ConstructorParameters<typeof AppDownloadService>[0]
  );
  return { prisma, service };
}

describe("AppDownloadService", () => {
  beforeEach(() => vi.useRealTimers());

  it.each([
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)", "ios", iosUrl, "iosScans"],
    ["Mozilla/5.0 (Linux; Android 14; Pixel 8)", "android", androidUrl, "androidScans"],
    ["Mozilla/5.0 (Windows NT 10.0; Win64; x64)", "other", null, "otherScans"]
  ])(
    "resolves %s and atomically increments exactly its aggregate counter",
    async (userAgent, platform, destinationUrl, platformCounter) => {
      const { prisma, service } = createHarness();
      const now = new Date("2026-09-28T12:00:00.000Z");
      vi.useFakeTimers();
      vi.setSystemTime(now);

      await expect(service.scan(pageWidgetId, userAgent)).resolves.toEqual({
        platform,
        destinationUrl,
        iosUrl,
        androidUrl
      });
      expect(prisma.appDownloadQrMetric.upsert).toHaveBeenCalledWith({
        where: { pageWidgetId },
        create: {
          pageWidgetId,
          totalScans: 1,
          iosScans: platform === "ios" ? 1 : 0,
          androidScans: platform === "android" ? 1 : 0,
          otherScans: platform === "other" ? 1 : 0,
          lastScannedAt: now
        },
        update: {
          totalScans: { increment: 1 },
          [platformCounter]: { increment: 1 },
          lastScannedAt: now
        }
      });
    }
  );

  it("returns both current options without counting again", async () => {
    const { prisma, service } = createHarness();

    await expect(service.options(pageWidgetId)).resolves.toEqual({ iosUrl, androidUrl });
    expect(prisma.appDownloadQrMetric.upsert).not.toHaveBeenCalled();
  });

  it("returns zero and populated metrics for page-owned mobile showcases", async () => {
    const { prisma, service } = createHarness();

    await expect(service.metrics(pageWidgetId)).resolves.toEqual({
      available: true,
      totalScans: 0,
      iosScans: 0,
      androidScans: 0,
      otherScans: 0,
      lastScannedAt: null
    });

    prisma.appDownloadQrMetric.findUnique.mockResolvedValue({
      totalScans: 9,
      iosScans: 4,
      androidScans: 3,
      otherScans: 2,
      lastScannedAt: new Date("2026-09-28T10:00:00.000Z")
    });
    await expect(service.metrics(pageWidgetId)).resolves.toEqual({
      available: true,
      totalScans: 9,
      iosScans: 4,
      androidScans: 3,
      otherScans: 2,
      lastScannedAt: "2026-09-28T10:00:00.000Z"
    });
  });

  it("marks matching Template and Block-default contexts as unavailable", async () => {
    const { prisma, service } = createHarness();
    prisma.pageWidget.findUnique.mockResolvedValue(null);
    prisma.templateSection.findUnique.mockResolvedValue({
      id: templateSectionId,
      status: "ACTIVE",
      config: routingConfig,
      blockDefinition: {
        status: "ACTIVE",
        widgetDefinition: { key: "app_store_links", status: "ACTIVE" }
      }
    });

    await expect(service.metrics(templateSectionId)).resolves.toEqual({ available: false });

    prisma.templateSection.findUnique.mockResolvedValue(null);
    prisma.blockDefinition.findUnique.mockResolvedValue({
      id: blockId,
      status: "ACTIVE",
      defaultConfig: routingConfig,
      widgetDefinition: { key: "app_store_links", status: "ACTIVE" }
    });
    await expect(service.metrics(`${blockId}-defaults`)).resolves.toEqual({ available: false });
  });

  it.each([
    ["wrong renderer", { widgetDefinition: { key: "hero", status: "ACTIVE" } }, undefined],
    [
      "wrong preset",
      { config: { ...routingConfig, presentation: { preset: "storeDownload" } } },
      undefined
    ],
    ["hidden Section", { status: "HIDDEN" }, undefined],
    ["draft Page", { page: { id: pageId, parentId: null, status: "DRAFT" } }, undefined],
    ["missing ancestor", { page: { id: pageId, parentId: "missing", status: "PUBLISHED" } }, []],
    [
      "cyclic ancestors",
      { page: { id: pageId, parentId: "parent", status: "PUBLISHED" } },
      [
        { id: pageId, parentId: "parent" },
        { id: "parent", parentId: pageId }
      ]
    ]
  ])("fails closed for a %s", async (_case, sectionOverride, routePages) => {
    const { prisma, service } = createHarness();
    prisma.pageWidget.findUnique.mockResolvedValue(pageWidget(sectionOverride));
    if (routePages !== undefined) prisma.page.findMany.mockResolvedValue(routePages);

    await expect(service.scan(pageWidgetId, "Mozilla/5.0 (iPhone)")).rejects.toBeInstanceOf(
      NotFoundException
    );
    expect(prisma.appDownloadQrMetric.upsert).not.toHaveBeenCalled();
  });

  it.each([
    ["missing", () => links().slice(0, 1)],
    ["archived", () => links({ app_store: { status: "ARCHIVED" } })],
    ["wrong type", () => links({ google_play: { type: "OTHER" } })],
    ["unsafe URL", () => links({ app_store: { url: "javascript:alert(1)" } })]
  ])("rejects a %s store destination without counting", async (_case, destinationFixture) => {
    const { prisma, service } = createHarness();
    prisma.externalLink.findMany.mockResolvedValue(destinationFixture());

    await expect(service.scan(pageWidgetId, "Mozilla/5.0 (iPhone)")).rejects.toBeInstanceOf(
      ServiceUnavailableException
    );
    expect(prisma.appDownloadQrMetric.upsert).not.toHaveBeenCalled();
  });

  it("fails closed when the atomic counter write is rejected", async () => {
    const { prisma, service } = createHarness();
    prisma.appDownloadQrMetric.upsert.mockRejectedValue(new Error("database unavailable"));

    await expect(service.scan(pageWidgetId, "Mozilla/5.0 (iPhone)")).rejects.toBeInstanceOf(
      ServiceUnavailableException
    );
  });

  it("rejects missing and wrong-block metric subjects", async () => {
    const { prisma, service } = createHarness();
    prisma.pageWidget.findUnique.mockResolvedValue(null);

    await expect(service.metrics(templateSectionId)).rejects.toBeInstanceOf(NotFoundException);

    prisma.blockDefinition.findUnique.mockResolvedValue({
      id: blockId,
      status: "ACTIVE",
      defaultConfig: { presentation: { preset: "storeDownload" } },
      widgetDefinition: { key: "app_store_links", status: "ACTIVE" }
    });
    await expect(service.metrics(`${blockId}-defaults`)).rejects.toBeInstanceOf(NotFoundException);
  });
});
