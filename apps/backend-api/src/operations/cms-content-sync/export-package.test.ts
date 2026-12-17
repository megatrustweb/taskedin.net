import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";

import type { MediaStorage } from "@taskedin/media";

import { exportContentPackage } from "./export-package.js";
import { readContentArchive } from "./package-archive.js";
import type { ContentSyncSnapshot } from "./prisma-snapshot.js";

const mediaId = "22222222-2222-4222-8222-222222222222";

const createSnapshot = (): ContentSyncSnapshot => ({
  widgetDefinitions: [
    {
      id: "widget-id",
      key: "hero",
      nameAr: "واجهة",
      nameEn: "Hero",
      category: "marketing",
      description: null,
      schema: { type: "object" },
      defaultConfig: null,
      status: "ACTIVE",
      createdAt: new Date("2026-01-01T00:00:00Z"),
      updatedAt: new Date("2026-01-01T00:00:00Z")
    }
  ],
  blockDefinitions: [
    {
      id: "block-id",
      key: "home.hero.v1",
      nameAr: "الرئيسية",
      nameEn: "Home hero",
      descriptionAr: null,
      descriptionEn: null,
      category: "hero",
      styleKey: "heroV1",
      widgetDefinitionId: "widget-id",
      defaultContentAr: { imageMediaId: mediaId },
      defaultContentEn: { imageMediaId: mediaId },
      defaultConfig: null,
      status: "ACTIVE",
      catalogRevision: 2,
      schemaVersion: 1,
      version: 7,
      createdById: "private-user",
      updatedById: "private-user",
      createdAt: new Date("2026-01-01T00:00:00Z"),
      updatedAt: new Date("2026-01-01T00:00:00Z")
    }
  ],
  templates: [],
  templateSections: [],
  pages: [],
  pageWidgets: [],
  popupCampaigns: [],
  mediaFiles: [
    {
      id: mediaId,
      storageProvider: "S3",
      bucket: "local-private",
      storageKey: "brand/logo.svg",
      fileName: "logo.svg",
      publicUrl: "http://local-minio/private/logo.svg",
      mimeType: "image/svg+xml",
      fileSize: 4,
      width: null,
      height: null,
      category: "LOGO",
      folderId: "local-folder",
      altTextAr: "شعار",
      altTextEn: "Logo",
      titleAr: null,
      titleEn: null,
      captionAr: null,
      captionEn: null,
      descriptionAr: null,
      descriptionEn: null,
      metadata: null,
      uploadedById: "private-user",
      createdById: "private-user",
      updatedById: "private-user",
      deletedAt: null,
      createdAt: new Date("2026-01-01T00:00:00Z"),
      updatedAt: new Date("2026-01-01T00:00:00Z")
    },
    {
      id: "unrelated-media",
      storageProvider: "S3",
      bucket: "local-private",
      storageKey: "unrelated.png",
      fileName: "unrelated.png",
      publicUrl: "http://local-minio/private/unrelated.png",
      mimeType: "image/png",
      fileSize: 99,
      width: null,
      height: null,
      category: "IMAGE",
      folderId: null,
      altTextAr: null,
      altTextEn: null,
      titleAr: null,
      titleEn: null,
      captionAr: null,
      captionEn: null,
      descriptionAr: null,
      descriptionEn: null,
      metadata: null,
      uploadedById: null,
      createdById: null,
      updatedById: null,
      deletedAt: null,
      createdAt: new Date("2026-01-01T00:00:00Z"),
      updatedAt: new Date("2026-01-01T00:00:00Z")
    }
  ],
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

describe("CMS content package export", () => {
  it("exports selected records and only referenced verified media without environment fields", async () => {
    const read = vi.fn(async (storageKey: string) => {
      if (storageKey !== "brand/logo.svg") throw new Error("unexpected media read");
      return new TextEncoder().encode("logo");
    });
    const storage = { read } as unknown as MediaStorage;
    const outputPath = resolve(mkdtempSync(`${tmpdir()}/taskedin-export-`), "content.tar.gz");

    const summary = await exportContentPackage({
      snapshot: createSnapshot(),
      mediaStorage: storage,
      outputPath,
      sourceCommit: "abc123",
      sourceMigrationFingerprint: "migration-hash",
      createdAt: "2026-10-01T00:00:00.000Z"
    });
    const archive = await readContentArchive(summary.path);
    const serialized = JSON.stringify(archive.records);

    expect(read).toHaveBeenCalledTimes(1);
    expect(read).toHaveBeenCalledWith("brand/logo.svg");
    expect([...archive.media.keys()]).toEqual(["media/brand/logo.svg"]);
    expect(serialized).not.toContain("local-private");
    expect(serialized).not.toContain("local-minio");
    expect(serialized).not.toContain("private-user");
    expect(serialized).not.toContain("unrelated.png");
    expect(archive.manifest.sourceMigrationFingerprint).toBe("migration-hash");
    expect(archive.manifest.counts).toMatchObject({ widget: 1, block: 1, media: 1 });
    expect(archive.references.some(({ naturalKey }) => naturalKey === "media:brand/logo.svg")).toBe(
      true
    );
  });

  it("fails when media bytes disagree with database size", async () => {
    const snapshot = createSnapshot();
    snapshot.mediaFiles[0]!.fileSize = 999;
    const storage = {
      read: vi.fn(async () => new TextEncoder().encode("logo"))
    } as unknown as MediaStorage;
    const outputPath = resolve(mkdtempSync(`${tmpdir()}/taskedin-export-size-`), "content.tar.gz");
    await expect(
      exportContentPackage({
        snapshot,
        mediaStorage: storage,
        outputPath,
        sourceCommit: "abc123",
        sourceMigrationFingerprint: "migration-hash",
        createdAt: "2026-10-01T00:00:00.000Z"
      })
    ).rejects.toThrow(/size mismatch/u);
  });

  it("exports popup authoring state with remapped target-page and media references", async () => {
    const snapshot = createSnapshot();
    snapshot.pages.push({
      id: "home-page",
      titleAr: "الرئيسية",
      titleEn: "Home",
      slugAr: "home",
      slugEn: "home",
      purpose: "HOME",
      sourceTemplateId: "template-home",
      sourceTemplateRevision: 1,
      compositionMode: "CUSTOM",
      version: 1,
      parentId: null,
      status: "PUBLISHED",
      contentFlags: {},
      seoJson: {},
      ogJson: {},
      canonicalUrlAr: null,
      canonicalUrlEn: null,
      indexable: true,
      ordering: 0,
      publishedAt: new Date("2026-01-01T00:00:00Z"),
      scheduledAt: null,
      createdById: null,
      updatedById: null,
      createdAt: new Date("2026-01-01T00:00:00Z"),
      updatedAt: new Date("2026-01-01T00:00:00Z")
    });
    snapshot.popupCampaigns.push({
      id: "popup-source-id",
      nameAr: "عرض",
      nameEn: "Offer",
      kind: "OFFER",
      status: "ACTIVE",
      targetMode: "SELECTED_PAGES",
      priority: 100,
      delayMs: 3000,
      contentAr: {},
      contentEn: {},
      config: { destination: { kind: "page", pageId: "home-page" } },
      sharedMediaId: null,
      mediaIdAr: mediaId,
      mediaIdEn: mediaId,
      targetPageIds: ["home-page"],
      publicRevision: 2,
      version: 4,
      activatedAt: new Date("2026-01-01T00:00:00Z"),
      createdById: "private-user",
      updatedById: "private-user",
      createdAt: new Date("2026-01-01T00:00:00Z"),
      updatedAt: new Date("2026-01-01T00:00:00Z")
    });
    const outputPath = resolve(mkdtempSync(`${tmpdir()}/taskedin-popup-export-`), "content.tar.gz");

    const summary = await exportContentPackage({
      snapshot,
      mediaStorage: {
        read: async () => new TextEncoder().encode("logo")
      } as unknown as MediaStorage,
      outputPath,
      sourceCommit: "abc123",
      sourceMigrationFingerprint: "migration-hash",
      createdAt: "2026-10-01T00:00:00.000Z"
    });
    const archive = await readContentArchive(summary.path);
    const popup = archive.records.popup?.[0];

    expect(popup?.naturalKey).toBe("popup:popup-source-id");
    expect(popup?.data).toMatchObject({
      targetPageIds: ["__TASKEDIN_REF_V1__:page:HOME:home"],
      mediaIdAr: "__TASKEDIN_REF_V1__:media:brand/logo.svg",
      mediaIdEn: "__TASKEDIN_REF_V1__:media:brand/logo.svg"
    });
    expect(archive.manifest.counts).toMatchObject({ popup: 1, media: 1 });
  });

  it("excludes retired and test-only records", async () => {
    const snapshot = createSnapshot();
    snapshot.blockDefinitions.push({
      ...snapshot.blockDefinitions[0]!,
      id: "retired",
      key: "home.cards_grid.featuresWheelV3"
    });
    snapshot.templates.push({
      id: "test-template",
      key: "test_new",
      nameAr: "اختبار",
      nameEn: "Test",
      descriptionAr: null,
      descriptionEn: null,
      purpose: "GENERIC",
      isSystem: false,
      status: "ACTIVE",
      revision: 1,
      version: 1,
      createdById: null,
      updatedById: null,
      createdAt: new Date(),
      updatedAt: new Date()
    });
    const outputPath = resolve(
      mkdtempSync(`${tmpdir()}/taskedin-export-exclude-`),
      "content.tar.gz"
    );
    const summary = await exportContentPackage({
      snapshot,
      mediaStorage: {
        read: async () => new TextEncoder().encode("logo")
      } as unknown as MediaStorage,
      outputPath,
      sourceCommit: "abc123",
      sourceMigrationFingerprint: "migration-hash",
      createdAt: "2026-10-01T00:00:00.000Z"
    });
    const archive = await readContentArchive(summary.path);
    expect(JSON.stringify(archive.records)).not.toContain("featuresWheelV3");
    expect(JSON.stringify(archive.records)).not.toContain("test_new");
  });
});
