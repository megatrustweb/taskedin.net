import { describe, expect, it, vi } from "vitest";

import type { MediaStorage } from "@taskedin/media";

import { sha256Hex } from "./canonical.js";
import type { ContentPackageV1, ContentSyncRecordsV1 } from "./contracts.js";
import { createDryRunPlan } from "./dry-run.js";
import type { ContentSyncSnapshot } from "./prisma-snapshot.js";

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

const packageWith = (records: ContentSyncRecordsV1): ContentPackageV1 => ({
  manifest: {
    formatVersion: 1,
    sourceMigrationFingerprint: "same-migration",
    sourceCommit: "commit",
    createdAt: "2026-10-01T00:00:00.000Z",
    selectedNaturalKeys: Object.values(records).flatMap(
      (rows) => rows?.map(({ naturalKey }) => naturalKey) ?? []
    ),
    exclusions: [],
    counts: {},
    memberSha256: {}
  },
  records,
  references: [],
  media: new Map(),
  archiveSha256: "a".repeat(64)
});

describe("write-free CMS content dry-run", () => {
  it("fails on migration mismatch before planning", async () => {
    await expect(
      createDryRunPlan({
        package: packageWith({}),
        targetSnapshot: emptySnapshot(),
        targetMigrationFingerprint: "different-migration"
      })
    ).rejects.toThrow(/migration fingerprint/u);
  });

  it("classifies inserts, updates, no-ops, and preserves target-only records", async () => {
    const target = emptySnapshot();
    target.widgetDefinitions.push(
      { id: "target-a", key: "a", nameEn: "Old" },
      { id: "target-b", key: "b", nameEn: "Same" },
      { id: "target-only", key: "qa-only", nameEn: "QA" }
    );
    const packageValue = packageWith({
      widget: [
        { naturalKey: "widget:a", sourceId: "source-a", data: { key: "a", nameEn: "New" } },
        { naturalKey: "widget:b", sourceId: "source-b", data: { key: "b", nameEn: "Same" } },
        { naturalKey: "widget:c", sourceId: "source-c", data: { key: "c", nameEn: "Insert" } }
      ]
    });
    const plan = await createDryRunPlan({
      package: packageValue,
      targetSnapshot: target,
      targetMigrationFingerprint: "same-migration"
    });

    expect(plan.operations.map(({ naturalKey, action }) => [naturalKey, action])).toEqual([
      ["widget:a", "update"],
      ["widget:b", "noop"],
      ["widget:c", "insert"],
      ["widget:qa-only", "preserve"]
    ]);
    expect(plan.deletes).toEqual([]);
    expect(plan.planSha256).toMatch(/^[a-f0-9]{64}$/u);
  });

  it("rejects ambiguous target keys and never calls a write capability", async () => {
    const target = emptySnapshot();
    target.widgetDefinitions.push({ id: "one", key: "duplicate" }, { id: "two", key: "duplicate" });
    const write = vi.fn();
    await expect(
      createDryRunPlan({
        package: packageWith({}),
        targetSnapshot: target,
        targetMigrationFingerprint: "same-migration",
        writeCapability: write
      })
    ).rejects.toThrow(/ambiguous natural key/iu);
    expect(write).not.toHaveBeenCalled();
  });

  it("preserves equal existing media and rejects byte drift", async () => {
    const bytes = new TextEncoder().encode("logo");
    const target = emptySnapshot();
    target.mediaFiles.push({
      id: "target-media",
      storageKey: "brand/logo.svg",
      fileSize: bytes.byteLength,
      folderId: "target-owned-folder"
    });
    const packageValue = packageWith({
      media: [
        {
          naturalKey: "media:brand/logo.svg",
          sourceId: "source-media",
          data: {
            storageKey: "brand/logo.svg",
            fileSize: bytes.byteLength,
            folderId: null,
            sha256: sha256Hex(bytes)
          }
        }
      ]
    });
    packageValue.media = new Map([["media/brand/logo.svg", bytes]]);
    const equalStorage = { read: vi.fn(async () => bytes) } as unknown as MediaStorage;
    const plan = await createDryRunPlan({
      package: packageValue,
      targetSnapshot: target,
      targetMigrationFingerprint: "same-migration",
      targetMediaStorage: equalStorage
    });
    expect(plan.mediaActions[0]?.action).toBe("noop");

    const driftedStorage = {
      read: vi.fn(async () => new TextEncoder().encode("different"))
    } as unknown as MediaStorage;
    await expect(
      createDryRunPlan({
        package: packageValue,
        targetSnapshot: target,
        targetMigrationFingerprint: "same-migration",
        targetMediaStorage: driftedStorage
      })
    ).rejects.toThrow(/existing media bytes/iu);
  });

  it("rejects unresolved lookup references", async () => {
    const packageValue = packageWith({
      widget: [
        {
          naturalKey: "widget:hero",
          sourceId: "source-widget",
          data: { key: "hero", destinationPageId: "__TASKEDIN_REF_V1__:page:GENERIC:missing" }
        }
      ]
    });
    await expect(
      createDryRunPlan({
        package: packageValue,
        targetSnapshot: emptySnapshot(),
        targetMigrationFingerprint: "same-migration"
      })
    ).rejects.toThrow(/unresolved target reference/iu);
  });

  it("plans popup campaigns while preserving target-only campaigns", async () => {
    const target = emptySnapshot();
    const sourceId = "11111111-1111-4111-8111-111111111111";
    const targetOnlyId = "22222222-2222-4222-8222-222222222222";
    target.popupCampaigns.push({ id: targetOnlyId, targetPageIds: [], nameEn: "QA only" });
    const packageValue = packageWith({
      popup: [
        {
          naturalKey: `popup:${sourceId}`,
          sourceId,
          data: { nameEn: "Offer", targetPageIds: [] }
        }
      ]
    });

    const plan = await createDryRunPlan({
      package: packageValue,
      targetSnapshot: target,
      targetMigrationFingerprint: "same-migration"
    });

    expect(plan.operations.map(({ naturalKey, action }) => [naturalKey, action])).toEqual([
      [`popup:${sourceId}`, "insert"],
      [`popup:${targetOnlyId}`, "preserve"]
    ]);
  });

  it("preserves the source Popup Campaign UUID as its stable cross-environment identity", async () => {
    const sourceId = "11111111-1111-4111-8111-111111111111";
    const packageValue = packageWith({
      popup: [
        {
          naturalKey: `popup:${sourceId}`,
          sourceId,
          data: { nameEn: "Offer", targetPageIds: [] }
        }
      ]
    });

    const plan = await createDryRunPlan({
      package: packageValue,
      targetSnapshot: emptySnapshot(),
      targetMigrationFingerprint: "same-migration"
    });

    expect(plan.operations).toMatchObject([
      { kind: "popup", naturalKey: `popup:${sourceId}`, action: "insert", targetId: sourceId }
    ]);
  });

  it("treats Popup target Pages as an unordered set after target-ID remapping", async () => {
    const popupId = "11111111-1111-4111-8111-111111111111";
    const target = emptySnapshot();
    target.pages.push(
      {
        id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        purpose: "HOME",
        slugEn: "home",
        parentId: null,
        sourceTemplateId: "template"
      },
      {
        id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
        purpose: "PRICING",
        slugEn: "pricing",
        parentId: null,
        sourceTemplateId: "template"
      }
    );
    target.popupCampaigns.push({
      id: popupId,
      nameEn: "Offer",
      targetPageIds: [
        "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
      ]
    });
    const packageValue = packageWith({
      popup: [
        {
          naturalKey: `popup:${popupId}`,
          sourceId: popupId,
          data: {
            nameEn: "Offer",
            targetPageIds: [
              "__TASKEDIN_REF_V1__:page:PRICING:pricing",
              "__TASKEDIN_REF_V1__:page:HOME:home"
            ]
          }
        }
      ]
    });

    const plan = await createDryRunPlan({
      package: packageValue,
      targetSnapshot: target,
      targetMigrationFingerprint: "same-migration"
    });

    expect(plan.operations.filter(({ kind }) => kind === "popup")).toMatchObject([
      { kind: "popup", action: "noop" }
    ]);
  });
});
