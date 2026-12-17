import { describe, expect, it, vi } from "vitest";

import { canonicalStringify, semanticFingerprint, sha256Hex } from "./canonical.js";
import type { ContentPackageV1, SyncPlanOperationV1, SyncPlanV1 } from "./contracts.js";
import { applyContentSyncPlan } from "./apply-plan.js";
import type { StagedMediaSet } from "./media-stage.js";
import type { ContentSyncSnapshot } from "./prisma-snapshot.js";

const packageHash = "a".repeat(64);
const migration = "migration";

const emptySnapshot = (): ContentSyncSnapshot => ({
  widgetDefinitions: [],
  blockDefinitions: [],
  templates: [],
  templateSections: [],
  pages: [],
  pageWidgets: [],
  popupCampaigns: [],
  mediaFiles: [],
  externalLinks: [],
  faqCategories: [],
  faqItems: [],
  onboardingCategories: [],
  onboardingVideos: [],
  features: [],
  featureCategories: [],
  blogCategories: [],
  blogTags: [],
  blogPosts: [],
  pricingPlans: [],
  pricingModules: [],
  pricingRows: []
});

const pkg = (): ContentPackageV1 => ({
  manifest: {
    formatVersion: 1,
    sourceMigrationFingerprint: migration,
    sourceCommit: "commit",
    createdAt: "2026-10-01T00:00:00.000Z",
    selectedNaturalKeys: [],
    exclusions: [],
    counts: {},
    memberSha256: {}
  },
  records: {},
  references: [],
  media: new Map(),
  archiveSha256: packageHash
});

const buildPlan = (
  operations: SyncPlanOperationV1[] = [],
  mediaActions: SyncPlanOperationV1[] = []
): SyncPlanV1 => {
  const value = {
    formatVersion: 1 as const,
    packageSha256: packageHash,
    targetMigrationFingerprint: migration,
    operations,
    mediaActions,
    deletes: [] as never[]
  };
  return { ...value, planSha256: sha256Hex(canonicalStringify(value)) };
};

const staged = (): StagedMediaSet => ({
  entries: [],
  promote: vi.fn(async () => undefined),
  rollbackPromotion: vi.fn(async () => undefined),
  cleanupAfterCommit: vi.fn(async () => undefined)
});

const transaction = () => {
  const delegate = () => ({
    create: vi.fn(async (args: unknown) => {
      void args;
      return {};
    }),
    update: vi.fn(async (args: unknown) => {
      void args;
      return {};
    })
  });
  return {
    widgetDefinition: delegate(),
    blockDefinition: delegate(),
    template: delegate(),
    templateSection: delegate(),
    page: delegate(),
    mediaFile: delegate(),
    pageWidget: delegate(),
    popupCampaign: delegate()
  };
};

const prisma = (tx: ReturnType<typeof transaction>) => ({
  $transaction: vi.fn(async (callback: (value: typeof tx) => Promise<void>) => callback(tx))
});

describe("guarded CMS content plan apply", () => {
  it("rejects package, plan, migration, and delete drift before a transaction", async () => {
    const tx = transaction();
    const client = prisma(tx);
    const base = buildPlan();
    const common = {
      package: pkg(),
      plan: base,
      prisma: client,
      stagedMedia: staged(),
      loadCurrentSnapshot: async () => emptySnapshot(),
      currentMigrationFingerprint: migration,
      expectedPackageSha256: packageHash,
      expectedPlanSha256: base.planSha256
    };
    await expect(
      applyContentSyncPlan({ ...common, expectedPackageSha256: "b".repeat(64) })
    ).rejects.toThrow(/package hash/u);
    await expect(
      applyContentSyncPlan({ ...common, expectedPlanSha256: "b".repeat(64) })
    ).rejects.toThrow(/plan hash/u);
    await expect(
      applyContentSyncPlan({ ...common, currentMigrationFingerprint: "changed" })
    ).rejects.toThrow(/migration/iu);
    const deleting = { ...base, deletes: ["forbidden"] as never[] };
    await expect(
      applyContentSyncPlan({ ...common, plan: deleting, expectedPlanSha256: deleting.planSha256 })
    ).rejects.toThrow(/delete/u);
    expect(client.$transaction).not.toHaveBeenCalled();
  });

  it("detects target row drift before promotion or write", async () => {
    const targetRow = { id: "target", key: "hero", nameEn: "Changed" };
    const target = emptySnapshot();
    target.widgetDefinitions.push(targetRow);
    const operation: SyncPlanOperationV1 = {
      kind: "widget",
      naturalKey: "widget:hero",
      action: "update",
      targetId: "target",
      data: { key: "hero", nameEn: "New" },
      sourceFingerprint: semanticFingerprint({ key: "hero", nameEn: "New" }),
      targetFingerprint: semanticFingerprint({ key: "hero", nameEn: "Old" })
    };
    const plan = buildPlan([operation]);
    const tx = transaction();
    const media = staged();
    await expect(
      applyContentSyncPlan({
        package: pkg(),
        plan,
        prisma: prisma(tx),
        stagedMedia: media,
        loadCurrentSnapshot: async () => target,
        currentMigrationFingerprint: migration,
        expectedPackageSha256: packageHash,
        expectedPlanSha256: plan.planSha256
      })
    ).rejects.toThrow(/target drift/iu);
    expect(media.promote).not.toHaveBeenCalled();
    expect(tx.widgetDefinition.update).not.toHaveBeenCalled();
  });

  it("writes dependency order in one transaction with target IDs and version increments", async () => {
    const calls: string[] = [];
    const tx = transaction();
    for (const [name, delegate] of Object.entries(tx)) {
      delegate.create.mockImplementation(async () => {
        calls.push(`${name}:create`);
        return {};
      });
      delegate.update.mockImplementation(async () => {
        calls.push(`${name}:update`);
        return {};
      });
    }
    const insert = (
      kind: SyncPlanOperationV1["kind"],
      naturalKey: SyncPlanOperationV1["naturalKey"],
      targetId: string,
      data: Record<string, unknown>
    ): SyncPlanOperationV1 => ({
      kind,
      naturalKey,
      action: "insert",
      targetId,
      data,
      sourceFingerprint: semanticFingerprint(data)
    });
    const operations = [
      insert("page-widget", "page-widget:page:HOME:home:0", "pw", {
        pageId: "child",
        ordering: 0
      }),
      insert("page", "page:GENERIC:home/child", "child", { parentId: "parent" }),
      insert("page", "page:HOME:home", "parent", { parentId: null }),
      insert("template-section", "template-section:home:0", "section", {}),
      insert("template", "template:home", "template", {}),
      insert("block", "block:hero", "block", {}),
      insert("widget", "widget:hero", "widget", {})
    ];
    const mediaAction = insert("media", "media:brand/logo.svg", "media", {
      storageKey: "brand/logo.svg",
      fileName: "logo.svg",
      mimeType: "image/svg+xml",
      fileSize: 4,
      category: "LOGO",
      sha256: sha256Hex("logo")
    });
    const plan = buildPlan(operations, [mediaAction]);
    const client = prisma(tx);
    const result = await applyContentSyncPlan({
      package: pkg(),
      plan,
      prisma: client,
      stagedMedia: staged(),
      loadCurrentSnapshot: async () => emptySnapshot(),
      currentMigrationFingerprint: migration,
      expectedPackageSha256: packageHash,
      expectedPlanSha256: plan.planSha256
    });

    expect(client.$transaction).toHaveBeenCalledTimes(1);
    expect(calls).toEqual([
      "widgetDefinition:create",
      "blockDefinition:create",
      "template:create",
      "templateSection:create",
      "page:create",
      "page:create",
      "mediaFile:create",
      "pageWidget:create"
    ]);
    expect(tx.page.create.mock.calls[0]![0]).toMatchObject({
      data: { id: "parent", parentId: null, createdById: null, updatedById: null }
    });
    expect(tx.mediaFile.create.mock.calls[0]![0]).toMatchObject({
      data: {
        id: "media",
        storageProvider: "LOCAL_PLACEHOLDER",
        bucket: null,
        publicUrl: "/uploads/brand/logo.svg",
        folderId: null
      }
    });
    expect(result.inserted).toBe(8);
  });

  it("increments optimistic versions while preserving target actors and timestamps", async () => {
    const target = emptySnapshot();
    target.blockDefinitions.push({
      id: "block",
      key: "home.hero.v1",
      widgetDefinitionId: "renderer",
      version: 9,
      createdById: "staff-a",
      updatedById: "staff-b",
      createdAt: new Date("2026-01-01T00:00:00Z"),
      updatedAt: new Date("2026-01-02T00:00:00Z")
    });
    const data = { key: "home.hero.v1", widgetDefinitionId: "renderer" };
    const operation: SyncPlanOperationV1 = {
      kind: "block",
      naturalKey: "block:home.hero.v1",
      action: "update",
      targetId: "block",
      data,
      sourceFingerprint: semanticFingerprint(data),
      targetFingerprint: semanticFingerprint(target.blockDefinitions[0])
    };
    const plan = buildPlan([operation]);
    const tx = transaction();
    await applyContentSyncPlan({
      package: pkg(),
      plan,
      prisma: prisma(tx),
      stagedMedia: staged(),
      loadCurrentSnapshot: async () => target,
      currentMigrationFingerprint: migration,
      expectedPackageSha256: packageHash,
      expectedPlanSha256: plan.planSha256
    });
    const update = tx.blockDefinition.update.mock.calls[0]![0] as {
      data: Record<string, unknown>;
    };
    expect(update.data).toMatchObject({ version: { increment: 1 } });
    expect(update.data).not.toHaveProperty("createdById");
    expect(update.data).not.toHaveProperty("updatedById");
    expect(update.data).not.toHaveProperty("createdAt");
    expect(update.data).not.toHaveProperty("updatedAt");
  });

  it("writes popup targets as nested relations after Page and Media dependencies", async () => {
    const calls: string[] = [];
    const tx = transaction();
    for (const [name, delegate] of Object.entries(tx)) {
      delegate.create.mockImplementation(async () => {
        calls.push(`${name}:create`);
        return {};
      });
    }
    const popupData = {
      nameEn: "Offer",
      targetPageIds: ["home-page"],
      sharedMediaId: "popup-media",
      activatedAt: "2026-09-30T12:30:00.000Z"
    };
    const operations: SyncPlanOperationV1[] = [
      {
        kind: "page",
        naturalKey: "page:HOME:home",
        action: "insert",
        targetId: "home-page",
        data: { parentId: null },
        sourceFingerprint: semanticFingerprint({ parentId: null })
      },
      {
        kind: "popup" as SyncPlanOperationV1["kind"],
        naturalKey: "popup:source-popup" as SyncPlanOperationV1["naturalKey"],
        action: "insert",
        targetId: "popup",
        data: popupData,
        sourceFingerprint: semanticFingerprint(popupData)
      }
    ];
    const mediaData = {
      storageKey: "popup/image.webp",
      fileName: "image.webp",
      mimeType: "image/webp",
      fileSize: 4,
      category: "IMAGE",
      sha256: sha256Hex("file")
    };
    const mediaActions: SyncPlanOperationV1[] = [
      {
        kind: "media",
        naturalKey: "media:popup/image.webp",
        action: "insert",
        targetId: "popup-media",
        data: mediaData,
        sourceFingerprint: semanticFingerprint(mediaData)
      }
    ];
    const plan = buildPlan(operations, mediaActions);

    await applyContentSyncPlan({
      package: pkg(),
      plan,
      prisma: prisma(tx),
      stagedMedia: staged(),
      loadCurrentSnapshot: async () => emptySnapshot(),
      currentMigrationFingerprint: migration,
      expectedPackageSha256: packageHash,
      expectedPlanSha256: plan.planSha256
    });

    expect(calls).toEqual(["page:create", "mediaFile:create", "popupCampaign:create"]);
    const popupCreate = tx.popupCampaign.create.mock.calls[0]![0] as {
      data: Record<string, unknown>;
    };
    expect(popupCreate).toMatchObject({
      data: {
        id: "popup",
        nameEn: "Offer",
        sharedMediaId: "popup-media",
        activatedAt: new Date("2026-09-30T12:30:00.000Z"),
        createdById: null,
        updatedById: null,
        targetPages: { create: [{ pageId: "home-page" }] }
      }
    });
    expect(popupCreate.data).not.toHaveProperty("targetPageIds");
  });

  it("replaces popup target relations atomically on campaign updates", async () => {
    const target = emptySnapshot();
    target.popupCampaigns.push({
      id: "target-popup",
      nameEn: "Old offer",
      targetPageIds: ["old-page"],
      activatedAt: new Date("2026-09-29T00:00:00.000Z")
    });
    const data = {
      nameEn: "Updated offer",
      targetPageIds: ["new-page"],
      activatedAt: "2026-09-30T12:30:00.000Z"
    };
    const operation: SyncPlanOperationV1 = {
      kind: "popup" as SyncPlanOperationV1["kind"],
      naturalKey: "popup:target-popup" as SyncPlanOperationV1["naturalKey"],
      action: "update",
      targetId: "target-popup",
      data,
      sourceFingerprint: semanticFingerprint(data),
      targetFingerprint: semanticFingerprint({
        nameEn: "Old offer",
        targetPageIds: ["old-page"],
        activatedAt: new Date("2026-09-29T00:00:00.000Z")
      })
    };
    const plan = buildPlan([operation]);
    const tx = transaction();

    await applyContentSyncPlan({
      package: pkg(),
      plan,
      prisma: prisma(tx),
      stagedMedia: staged(),
      loadCurrentSnapshot: async () => target,
      currentMigrationFingerprint: migration,
      expectedPackageSha256: packageHash,
      expectedPlanSha256: plan.planSha256
    });

    const popupUpdate = tx.popupCampaign.update.mock.calls[0]![0] as {
      data: Record<string, unknown>;
    };
    expect(popupUpdate).toMatchObject({
      where: { id: "target-popup" },
      data: {
        nameEn: "Updated offer",
        activatedAt: new Date("2026-09-30T12:30:00.000Z"),
        version: { increment: 1 },
        targetPages: { deleteMany: {}, create: [{ pageId: "new-page" }] }
      }
    });
    expect(popupUpdate.data).not.toHaveProperty("targetPageIds");
  });

  it("rehydrates retained date fields before Prisma writes", async () => {
    const publishedAt = "2026-09-30T12:30:00.000Z";
    const deletedAt = "2026-09-29T08:15:00.000Z";
    const pageData = { parentId: null, publishedAt, scheduledAt: null };
    const mediaData = {
      storageKey: "documents/archive.pdf",
      fileName: "archive.pdf",
      mimeType: "application/pdf",
      fileSize: 4,
      category: "DOCUMENT",
      deletedAt,
      sha256: sha256Hex("file")
    };
    const operations: SyncPlanOperationV1[] = [
      {
        kind: "page",
        naturalKey: "page:GENERIC:dated-page",
        action: "insert",
        targetId: "dated-page",
        data: pageData,
        sourceFingerprint: semanticFingerprint(pageData)
      }
    ];
    const mediaActions: SyncPlanOperationV1[] = [
      {
        kind: "media",
        naturalKey: "media:documents/archive.pdf",
        action: "insert",
        targetId: "dated-media",
        data: mediaData,
        sourceFingerprint: semanticFingerprint(mediaData)
      }
    ];
    const plan = buildPlan(operations, mediaActions);
    const tx = transaction();

    await applyContentSyncPlan({
      package: pkg(),
      plan,
      prisma: prisma(tx),
      stagedMedia: staged(),
      loadCurrentSnapshot: async () => emptySnapshot(),
      currentMigrationFingerprint: migration,
      expectedPackageSha256: packageHash,
      expectedPlanSha256: plan.planSha256
    });

    expect(tx.page.create.mock.calls[0]![0]).toMatchObject({
      data: { publishedAt: new Date(publishedAt), scheduledAt: null }
    });
    expect(tx.mediaFile.create.mock.calls[0]![0]).toMatchObject({
      data: { deletedAt: new Date(deletedAt) }
    });
  });

  it("rolls back promoted media when a database write fails", async () => {
    const tx = transaction();
    tx.widgetDefinition.create.mockRejectedValueOnce(new Error("database failed"));
    const operation: SyncPlanOperationV1 = {
      kind: "widget",
      naturalKey: "widget:hero",
      action: "insert",
      targetId: "widget",
      data: { key: "hero" },
      sourceFingerprint: semanticFingerprint({ key: "hero" })
    };
    const plan = buildPlan([operation]);
    const media = staged();
    await expect(
      applyContentSyncPlan({
        package: pkg(),
        plan,
        prisma: prisma(tx),
        stagedMedia: media,
        loadCurrentSnapshot: async () => emptySnapshot(),
        currentMigrationFingerprint: migration,
        expectedPackageSha256: packageHash,
        expectedPlanSha256: plan.planSha256
      })
    ).rejects.toThrow("database failed");
    expect(media.promote).toHaveBeenCalledTimes(1);
    expect(media.rollbackPromotion).toHaveBeenCalledTimes(1);
    expect(media.cleanupAfterCommit).not.toHaveBeenCalled();
  });

  it("rolls back a partially failed media promotion before any database write", async () => {
    const tx = transaction();
    const plan = buildPlan();
    const media = staged();
    vi.mocked(media.promote).mockRejectedValueOnce(new Error("promotion failed"));
    await expect(
      applyContentSyncPlan({
        package: pkg(),
        plan,
        prisma: prisma(tx),
        stagedMedia: media,
        loadCurrentSnapshot: async () => emptySnapshot(),
        currentMigrationFingerprint: migration,
        expectedPackageSha256: packageHash,
        expectedPlanSha256: plan.planSha256
      })
    ).rejects.toThrow("promotion failed");
    expect(media.rollbackPromotion).toHaveBeenCalledTimes(1);
    expect(tx.widgetDefinition.create).not.toHaveBeenCalled();
  });
});
