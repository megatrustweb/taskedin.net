import { BadRequestException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import sharp from "sharp";
import { MediaService } from "./media.service.js";

const previousUploadDirectory = process.env.MEDIA_LOCAL_UPLOAD_DIR;
const previousUploadTempDirectory = process.env.MEDIA_UPLOAD_TEMP_DIR;

afterEach(() => {
  if (previousUploadDirectory === undefined) delete process.env.MEDIA_LOCAL_UPLOAD_DIR;
  else process.env.MEDIA_LOCAL_UPLOAD_DIR = previousUploadDirectory;
  if (previousUploadTempDirectory === undefined) delete process.env.MEDIA_UPLOAD_TEMP_DIR;
  else process.env.MEDIA_UPLOAD_TEMP_DIR = previousUploadTempDirectory;
});

function createService(overrides: Record<string, unknown> = {}) {
  const prisma = {
    mediaFile: {
      count: vi.fn().mockResolvedValue(0),
      create: vi.fn(),
      delete: vi.fn(),
      deleteMany: vi.fn(),
      findFirst: vi.fn(),
      findMany: vi.fn().mockResolvedValue([]),
      findUnique: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn().mockResolvedValue({ count: 0 })
    },
    mediaFolder: {
      create: vi.fn(),
      delete: vi.fn(),
      deleteMany: vi.fn(),
      findFirst: vi.fn().mockResolvedValue(null),
      findMany: vi.fn().mockResolvedValue([]),
      findUnique: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn()
    },
    brandingSettings: { findMany: vi.fn().mockResolvedValue([]) },
    blogPost: { findMany: vi.fn().mockResolvedValue([]) },
    pricingModule: { findMany: vi.fn().mockResolvedValue([]) },
    pricingPlan: { findMany: vi.fn().mockResolvedValue([]) },
    featureCategory: { findMany: vi.fn().mockResolvedValue([]) },
    featureCardPresentation: { findMany: vi.fn().mockResolvedValue([]) },
    onboardingVideo: { findMany: vi.fn().mockResolvedValue([]) },
    page: { findMany: vi.fn().mockResolvedValue([]) },
    pageWidget: { findMany: vi.fn().mockResolvedValue([]) },
    footerSection: { findMany: vi.fn().mockResolvedValue([]) },
    siteSettings: { findMany: vi.fn().mockResolvedValue([]) },
    navigationItem: { findMany: vi.fn().mockResolvedValue([]) },
    externalLink: { findMany: vi.fn().mockResolvedValue([]) },
    formSubmission: { findMany: vi.fn().mockResolvedValue([]) },
    template: { findMany: vi.fn().mockResolvedValue([]) },
    templateSection: { findMany: vi.fn().mockResolvedValue([]) },
    blockDefinition: { findMany: vi.fn().mockResolvedValue([]) },
    popupCampaign: { findMany: vi.fn().mockResolvedValue([]) },
    popupTypeDefaults: { findMany: vi.fn().mockResolvedValue([]) },
    $queryRaw: vi.fn(),
    $transaction: vi.fn(),
    ...overrides
  };
  prisma.$transaction.mockImplementation((input) =>
    typeof input === "function" ? input(prisma) : Promise.all(input)
  );
  const audit = { write: vi.fn().mockResolvedValue(undefined) };
  const storage = {
    delete: vi.fn().mockResolvedValue(undefined),
    put: vi
      .fn()
      .mockImplementation(
        async ({ storageKey, stream }: { storageKey: string; stream?: AsyncIterable<unknown> }) => {
          if (stream) {
            for await (const chunk of stream) {
              // Consume the same stream contract as the real storage adapters.
              void chunk;
            }
          }
          return {
            bucket: null,
            publicUrl: `/uploads/${storageKey}`,
            storageKey,
            storageProvider: "LOCAL_PLACEHOLDER"
          };
        }
      ),
    read: vi.fn()
  };
  return {
    audit,
    prisma,
    service: new MediaService(prisma as never, audit as never, storage as never),
    storage
  };
}

async function tempUpload(
  directory: string,
  originalname: string,
  mimetype: string,
  bytes: Buffer
) {
  process.env.MEDIA_UPLOAD_TEMP_DIR = directory;
  const path = join(directory, `taskedin-upload-${randomUUID()}.tmp`);
  await writeFile(path, bytes);
  return { originalname, mimetype, path, size: bytes.byteLength };
}

describe("MediaService library queries", () => {
  it("builds a paginated MIME-based image query", async () => {
    const { prisma, service } = createService();
    prisma.mediaFile.count.mockResolvedValue(21);
    await service.list({
      fileType: "IMAGE",
      folder: "root",
      page: 2,
      pageSize: 20,
      sort: "updated-desc"
    });

    expect(prisma.mediaFile.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 20,
        take: 20,
        where: expect.objectContaining({
          deletedAt: null,
          folderId: null,
          mimeType: { startsWith: "image/" }
        })
      })
    );
  });

  it("locates a media item on its server-sorted pagination page", async () => {
    const { prisma, service } = createService();
    prisma.mediaFile.findMany.mockResolvedValue(
      Array.from({ length: 28 }, (_, index) => ({ id: `media-${index + 1}` }))
    );

    await expect(
      service.location("media-24", {
        folder: "all",
        page: 1,
        pageSize: 20,
        sort: "updated-desc"
      })
    ).resolves.toEqual({ found: true, page: 2, index: 3 });
  });
});

describe("MediaService uploads", () => {
  it("validates a bounded disk prefix, streams the exact file length, and removes the temp file", async () => {
    const uploadRoot = await mkdtemp(join(tmpdir(), "taskedin-media-stream-"));
    process.env.MEDIA_UPLOAD_TEMP_DIR = uploadRoot;
    const path = join(uploadRoot, "taskedin-upload-11111111-1111-4111-8111-111111111111.tmp");
    await writeFile(path, Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    const { prisma, service, storage } = createService();
    prisma.mediaFile.create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({ id: "media-stream", ...data })
    );

    await service.upload(
      {
        originalname: "team-photo.png",
        mimetype: "image/png",
        path,
        size: 8
      } as never,
      {}
    );

    expect(storage.put).toHaveBeenCalledWith({
      contentLength: 8,
      contentType: "image/png",
      storageKey: expect.stringMatching(/^media\/.+\.png$/),
      stream: expect.objectContaining({ pipe: expect.any(Function) })
    });
    await expect(stat(path)).rejects.toMatchObject({ code: "ENOENT" });
    await rm(uploadRoot, { recursive: true, force: true });
  });

  it("removes the temp file when content validation fails before storage", async () => {
    const uploadRoot = await mkdtemp(join(tmpdir(), "taskedin-media-invalid-stream-"));
    process.env.MEDIA_UPLOAD_TEMP_DIR = uploadRoot;
    const path = join(uploadRoot, "taskedin-upload-22222222-2222-4222-8222-222222222222.tmp");
    await writeFile(path, "not-a-png");
    const { service, storage } = createService();

    await expect(
      service.upload({ originalname: "bad.png", mimetype: "image/png", path, size: 9 } as never, {})
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(storage.put).not.toHaveBeenCalled();
    await expect(stat(path)).rejects.toMatchObject({ code: "ENOENT" });
    await rm(uploadRoot, { recursive: true, force: true });
  });

  it("removes the temp file when permanent storage rejects the upload", async () => {
    const uploadRoot = await mkdtemp(join(tmpdir(), "taskedin-media-storage-failure-"));
    const { prisma, service, storage } = createService();
    storage.put.mockRejectedValue(new Error("storage unavailable"));

    try {
      const file = await tempUpload(
        uploadRoot,
        "photo.png",
        "image/png",
        Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
      );

      await expect(service.upload(file, {})).rejects.toThrow("storage unavailable");
      expect(prisma.mediaFile.create).not.toHaveBeenCalled();
      await expect(stat(file.path)).rejects.toMatchObject({ code: "ENOENT" });
    } finally {
      await rm(uploadRoot, { recursive: true, force: true });
    }
  });

  it("detects file type and persists dimensions plus bilingual metadata", async () => {
    const uploadRoot = await mkdtemp(join(tmpdir(), "taskedin-media-"));
    process.env.MEDIA_LOCAL_UPLOAD_DIR = uploadRoot;
    const { prisma, service } = createService();
    prisma.mediaFile.create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({
        id: "media-1",
        ...data
      })
    );

    try {
      const file = await tempUpload(
        uploadRoot,
        "team-photo.png",
        "image/png",
        Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
      );
      const result = await service.upload(
        file,
        { titleEn: "Team photo", width: 1200, height: 800 },
        "staff-1"
      );

      expect(prisma.mediaFile.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          category: "IMAGE",
          fileName: "team-photo.png",
          titleEn: "Team photo",
          width: 1200,
          height: 800
        })
      });
      expect(result).toMatchObject({ id: "media-1" });
    } finally {
      await rm(uploadRoot, { recursive: true, force: true });
    }
  });

  it("rejects active content in SVG uploads", async () => {
    const uploadRoot = await mkdtemp(join(tmpdir(), "taskedin-media-svg-"));
    const { service } = createService();
    try {
      const file = await tempUpload(
        uploadRoot,
        "unsafe.svg",
        "image/svg+xml",
        Buffer.from('<svg><script>alert("x")</script></svg>')
      );
      await expect(service.upload(file, {})).rejects.toBeInstanceOf(BadRequestException);
    } finally {
      await rm(uploadRoot, { recursive: true, force: true });
    }
  });

  it("persists storage metadata returned by the configured provider", async () => {
    const uploadRoot = await mkdtemp(join(tmpdir(), "taskedin-media-provider-"));
    process.env.MEDIA_LOCAL_UPLOAD_DIR = uploadRoot;
    const { prisma, service, storage } = createService();
    storage.put.mockResolvedValue({
      bucket: "taskedin-staging-media",
      publicUrl: "https://taskedin-staging-media.fra1.digitaloceanspaces.com/media/photo.png",
      storageKey: "media/photo.png",
      storageProvider: "S3"
    });
    prisma.mediaFile.create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({ id: "media-1", ...data })
    );

    try {
      const file = await tempUpload(
        uploadRoot,
        "photo.png",
        "image/png",
        Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
      );
      await service.upload(file, {});

      expect(prisma.mediaFile.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          bucket: "taskedin-staging-media",
          publicUrl: "https://taskedin-staging-media.fra1.digitaloceanspaces.com/media/photo.png",
          storageKey: "media/photo.png",
          storageProvider: "S3"
        })
      });
    } finally {
      await rm(uploadRoot, { recursive: true, force: true });
    }
  });

  it("deletes a stored upload when database creation fails", async () => {
    const uploadRoot = await mkdtemp(join(tmpdir(), "taskedin-media-cleanup-"));
    process.env.MEDIA_LOCAL_UPLOAD_DIR = uploadRoot;
    const { prisma, service, storage } = createService();
    storage.put.mockResolvedValue({
      bucket: "taskedin-staging-media",
      publicUrl: "https://taskedin-staging-media.fra1.digitaloceanspaces.com/media/photo.png",
      storageKey: "media/photo.png",
      storageProvider: "S3"
    });
    prisma.mediaFile.create.mockRejectedValue(new Error("database unavailable"));

    try {
      const file = await tempUpload(
        uploadRoot,
        "photo.png",
        "image/png",
        Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
      );
      await expect(service.upload(file, {})).rejects.toThrow("database unavailable");
      expect(storage.delete).toHaveBeenCalledWith("media/photo.png");
      await expect(stat(file.path)).rejects.toMatchObject({ code: "ENOENT" });
    } finally {
      await rm(uploadRoot, { recursive: true, force: true });
    }
  });
});

describe("MediaService permanent deletion", () => {
  const media = {
    id: "media-1",
    deletedAt: null,
    fileName: "photo.png",
    storageKey: "media/photo.png"
  };

  it("soft-deletes active media before deleting storage and the database row", async () => {
    const { prisma, service, storage } = createService();
    prisma.mediaFile.findUnique.mockResolvedValue(media);
    prisma.mediaFile.update.mockResolvedValue({ ...media, deletedAt: new Date() });
    prisma.mediaFile.delete.mockResolvedValue(media);

    await expect(service.removePermanently("media-1", "staff-1")).resolves.toEqual({
      id: "media-1"
    });

    expect(prisma.mediaFile.update).toHaveBeenCalledWith({
      where: { id: "media-1" },
      data: { deletedAt: expect.any(Date), updatedById: "staff-1" }
    });
    expect(storage.delete).toHaveBeenCalledWith("media/photo.png");
    expect(prisma.mediaFile.delete).toHaveBeenCalledWith({ where: { id: "media-1" } });
    expect(prisma.mediaFile.update.mock.invocationCallOrder[0]).toBeLessThan(
      storage.delete.mock.invocationCallOrder[0] as number
    );
    expect(storage.delete.mock.invocationCallOrder[0]).toBeLessThan(
      prisma.mediaFile.delete.mock.invocationCallOrder[0] as number
    );
  });

  it("retains the soft-deleted database row when storage deletion fails", async () => {
    const { prisma, service, storage } = createService();
    prisma.mediaFile.findUnique.mockResolvedValue(media);
    prisma.mediaFile.update.mockResolvedValue({ ...media, deletedAt: new Date() });
    storage.delete.mockRejectedValue(new Error("Spaces unavailable"));

    await expect(service.removePermanently("media-1", "staff-1")).rejects.toThrow(
      "Spaces unavailable"
    );

    expect(prisma.mediaFile.update).toHaveBeenCalledOnce();
    expect(prisma.mediaFile.delete).not.toHaveBeenCalled();
  });

  it("can retry after storage succeeds but database deletion fails", async () => {
    const { prisma, service, storage } = createService();
    const deletedMedia = { ...media, deletedAt: new Date() };
    prisma.mediaFile.findUnique.mockResolvedValueOnce(media).mockResolvedValueOnce(deletedMedia);
    prisma.mediaFile.update.mockResolvedValue(deletedMedia);
    prisma.mediaFile.delete
      .mockRejectedValueOnce(new Error("database unavailable"))
      .mockResolvedValueOnce(deletedMedia);

    await expect(service.removePermanently("media-1", "staff-1")).rejects.toThrow(
      "database unavailable"
    );
    await expect(service.removePermanently("media-1", "staff-1")).resolves.toEqual({
      id: "media-1"
    });

    expect(storage.delete).toHaveBeenCalledTimes(2);
    expect(prisma.mediaFile.update).toHaveBeenCalledTimes(1);
    expect(prisma.mediaFile.delete).toHaveBeenCalledTimes(2);
  });
});

describe("MediaService folders", () => {
  it("returns folder items with unfiled and total media counts", async () => {
    const { prisma, service } = createService();
    prisma.mediaFile.count.mockResolvedValueOnce(4).mockResolvedValueOnce(12);

    await expect(service.folders()).resolves.toEqual({
      items: [],
      totalCount: 12,
      unfiledCount: 4
    });
    expect(prisma.mediaFile.count).toHaveBeenNthCalledWith(1, {
      where: { deletedAt: null, folderId: null }
    });
  });

  it("prevents moving a folder into one of its descendants", async () => {
    const { prisma, service } = createService();
    prisma.mediaFolder.findUnique.mockImplementation(
      async ({ where }: { where: { id: string } }) =>
        where.id === "11111111-1111-4111-8111-111111111111"
          ? { id: where.id, name: "Parent", parentId: null }
          : { id: where.id, parentId: "11111111-1111-4111-8111-111111111111" }
    );

    await expect(
      service.updateFolder("11111111-1111-4111-8111-111111111111", {
        parentId: "22222222-2222-4222-8222-222222222222"
      })
    ).rejects.toThrow(/descendants/i);
    expect(prisma.mediaFolder.update).not.toHaveBeenCalled();
  });

  it("moves direct files and child folders before deleting a folder", async () => {
    const { audit, prisma, service } = createService();
    prisma.mediaFolder.findUnique.mockResolvedValue({
      id: "11111111-1111-4111-8111-111111111111",
      name: "Campaigns",
      parentId: null
    });

    await expect(
      service.deleteFolder("11111111-1111-4111-8111-111111111111", {
        mode: "MOVE_CONTENTS",
        destinationFolderId: null
      })
    ).resolves.toEqual({ id: "11111111-1111-4111-8111-111111111111" });

    expect(prisma.mediaFile.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ folderId: null }) })
    );
    expect(prisma.mediaFolder.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ parentId: null }) })
    );
    expect(prisma.$transaction).toHaveBeenCalledOnce();
    expect(audit.write).toHaveBeenCalledWith(
      expect.objectContaining({ action: "media_folder.delete" })
    );
  });

  it("renames a promoted child when its destination already has a sibling with that name", async () => {
    const { prisma, service } = createService();
    const deletedFolderId = "11111111-1111-4111-8111-111111111111";
    const childFolderId = "22222222-2222-4222-8222-222222222222";
    prisma.mediaFolder.findUnique.mockResolvedValue({
      id: deletedFolderId,
      name: "Campaigns",
      parentId: null
    });
    prisma.mediaFolder.findMany
      .mockResolvedValueOnce([{ id: childFolderId, name: "Launch" }])
      .mockResolvedValueOnce([{ id: "existing-launch", name: "Launch" }]);

    await service.deleteFolder(deletedFolderId, {
      mode: "MOVE_CONTENTS",
      destinationFolderId: null
    });

    expect(prisma.mediaFolder.update).toHaveBeenCalledWith({
      where: { id: childFolderId },
      data: expect.objectContaining({ name: "Launch (2)", parentId: null })
    });
  });

  it("recursively deletes folder files and descendants", async () => {
    const { audit, prisma, service, storage } = createService();
    prisma.mediaFolder.findUnique.mockResolvedValue({
      id: "11111111-1111-4111-8111-111111111111",
      name: "Campaigns",
      parentId: null
    });
    prisma.mediaFolder.findMany.mockResolvedValue([
      { id: "11111111-1111-4111-8111-111111111111", parentId: null },
      {
        id: "22222222-2222-4222-8222-222222222222",
        parentId: "11111111-1111-4111-8111-111111111111"
      }
    ]);
    prisma.mediaFile.findMany.mockResolvedValue([{ id: "media-1", storageKey: "s3/campaign.png" }]);

    await expect(
      service.deleteFolder("11111111-1111-4111-8111-111111111111", {
        mode: "DELETE_CONTENTS"
      })
    ).resolves.toEqual({
      id: "11111111-1111-4111-8111-111111111111",
      deletedFileCount: 1,
      deletedFolderCount: 2
    });

    expect(prisma.mediaFile.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: ["media-1"] } }
    });
    expect(prisma.mediaFolder.deleteMany).toHaveBeenCalledWith({
      where: {
        id: {
          in: ["11111111-1111-4111-8111-111111111111", "22222222-2222-4222-8222-222222222222"]
        }
      }
    });
    expect(storage.delete).toHaveBeenCalledWith("s3/campaign.png");
    expect(audit.write).toHaveBeenCalledWith(
      expect.objectContaining({ action: "media_folder.delete_with_contents" })
    );
  });

  it("keeps folder database records when deleting a contained object fails", async () => {
    const { prisma, service, storage } = createService();
    prisma.mediaFolder.findUnique.mockResolvedValue({
      id: "11111111-1111-4111-8111-111111111111",
      name: "Campaigns",
      parentId: null
    });
    prisma.mediaFolder.findMany.mockResolvedValue([
      { id: "11111111-1111-4111-8111-111111111111", parentId: null }
    ]);
    prisma.mediaFile.findMany.mockResolvedValue([
      { id: "media-1", storageKey: "media/campaign.png" }
    ]);
    storage.delete.mockRejectedValue(new Error("Spaces unavailable"));

    await expect(
      service.deleteFolder("11111111-1111-4111-8111-111111111111", {
        mode: "DELETE_CONTENTS"
      })
    ).rejects.toThrow("Spaces unavailable");

    expect(prisma.mediaFile.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ["media-1"] } },
      data: { deletedAt: expect.any(Date) }
    });
    expect(prisma.$transaction).toHaveBeenCalledOnce();
    expect(prisma.mediaFile.deleteMany).not.toHaveBeenCalled();
    expect(prisma.mediaFolder.deleteMany).not.toHaveBeenCalled();
  });
});

describe("MediaService usages", () => {
  it.each(["imageMediaId", "iconMediaId"])(
    "protects category %s in all deletion workflows",
    async (field) => {
      const { prisma, service, storage } = createService();
      const file = {
        id: "image",
        deletedAt: null,
        mimeType: "image/png",
        storageKey: "media/test.png"
      };
      const category = { id: "category", nameAr: "التخطيط", nameEn: "Planning", [field]: file.id };
      prisma.mediaFile.findFirst.mockResolvedValue(file);
      prisma.mediaFile.findUnique.mockResolvedValue(file);
      prisma.mediaFile.findMany.mockResolvedValue([file]);
      prisma.mediaFolder.findUnique.mockResolvedValue({ id: "folder" });
      prisma.featureCategory.findMany.mockResolvedValue([category]);
      expect((await service.usages(file.id)).items).toContainEqual({
        type: "Feature category",
        label: "Planning",
        id: category.id,
        href: "/features/categories"
      });
      expect(prisma.featureCategory.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { OR: [{ imageMediaId: { in: [file.id] } }, { iconMediaId: { in: [file.id] } }] }
        })
      );
      for (const operation of [
        () => service.remove(file.id),
        () => service.removePermanently(file.id),
        () => service.bulkAction({ ids: ["unrelated", file.id], action: "DELETE_PERMANENT" }),
        () => service.deleteFolder("folder", { mode: "DELETE_CONTENTS" })
      ]) {
        await expect(operation()).rejects.toMatchObject({
          status: 409,
          response: { code: "FEATURE_CATEGORY_IMAGE_IN_USE", categories: [category] }
        });
      }
      prisma.mediaFile.findUnique.mockResolvedValue({ ...file, deletedAt: new Date() });
      await expect(service.removePermanently(file.id)).rejects.toMatchObject({ status: 409 });
      expect(prisma.mediaFile.update).not.toHaveBeenCalled();
      expect(prisma.mediaFile.updateMany).not.toHaveBeenCalled();
      expect(storage.delete).not.toHaveBeenCalled();
    }
  );

  it("reports feature icons and prevents deleting a referenced image in a batch", async () => {
    const { prisma, service, storage } = createService();
    const file = {
      id: "icon",
      mimeType: "image/png",
      deletedAt: null,
      storageKey: "media/icon.png"
    };
    const plan = { id: "starter", nameAr: "بداية", nameEn: "Starter" };
    prisma.mediaFile.findFirst.mockResolvedValue(file);
    prisma.mediaFile.findMany.mockResolvedValue([file]);
    prisma.pricingPlan.findMany.mockResolvedValue([plan]);
    expect((await service.usages(file.id)).items).toContainEqual({
      type: "Pricing plan",
      id: "starter",
      label: "Starter",
      href: "/pricing/plans/starter"
    });
    await expect(
      service.bulkAction({ ids: ["icon", "unrelated"], action: "DELETE_PERMANENT" })
    ).rejects.toMatchObject({
      status: 409,
      response: { code: "PRICING_IMAGE_IN_USE", plans: [plan] }
    });
    expect(prisma.pricingPlan.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: {
          OR: ["icon", "unrelated"].map((iconMediaId) => ({
            featuresJson: { path: ["features"], array_contains: [{ iconMediaId }] }
          }))
        }
      })
    );
    expect(storage.delete).not.toHaveBeenCalled();
  });

  it("links back to the pricing module and blocks single, batch and folder image deletion", async () => {
    const { prisma, service, storage } = createService();
    const file = {
      id: "media-1",
      mimeType: "image/png",
      deletedAt: null,
      storageKey: "media/test.png"
    };
    const module = { id: "module", nameAr: "المهام", nameEn: "Tasks", iconMediaId: file.id };
    prisma.mediaFile.findFirst.mockResolvedValue(file);
    prisma.mediaFile.findUnique.mockResolvedValue(file);
    prisma.mediaFile.findMany.mockResolvedValue([file]);
    prisma.mediaFolder.findUnique.mockResolvedValue({ id: "folder" });
    prisma.pricingModule.findMany.mockResolvedValue([module]);
    expect((await service.usages(file.id)).items).toContainEqual({
      type: "Pricing module",
      label: "Tasks",
      id: module.id,
      href: "/pricing/modules?edit=module"
    });
    for (const operation of [
      () => service.remove(file.id),
      () => service.removePermanently(file.id),
      () => service.bulkAction({ ids: ["another-image", file.id], action: "DELETE_PERMANENT" }),
      () => service.deleteFolder("folder", { mode: "DELETE_CONTENTS" })
    ]) {
      await expect(operation()).rejects.toMatchObject({
        status: 409,
        response: { code: "PRICING_IMAGE_IN_USE", modules: [module] }
      });
    }
    expect(prisma.mediaFile.update).not.toHaveBeenCalled();
    expect(prisma.mediaFile.updateMany).not.toHaveBeenCalled();
    expect(storage.delete).not.toHaveBeenCalled();
  });

  it("finds Page Sections, Template Sections, and Block default destinations", async () => {
    const { prisma, service } = createService();
    prisma.mediaFile.findFirst.mockResolvedValue({
      id: "media-1",
      mimeType: "image/png",
      deletedAt: null
    });
    prisma.blogPost.findMany.mockResolvedValue([
      { id: "post-1", titleEn: "Launch", titleAr: "", coverMediaId: "media-1" }
    ]);
    prisma.featureCardPresentation.findMany.mockResolvedValue([
      {
        id: "presentation-1",
        feature: { pageId: "feature-1", page: { titleEn: "Reports", titleAr: "" } }
      }
    ]);
    prisma.pageWidget.findMany.mockResolvedValue([
      {
        id: "widget-1",
        pageId: "page-1",
        contentAr: {},
        contentEn: { image: { mediaId: "media-1" } },
        config: null,
        page: { titleEn: "Home", titleAr: "" }
      }
    ]);
    prisma.templateSection.findMany.mockResolvedValue([
      {
        id: "template-section-1",
        templateId: "template-1",
        contentAr: {},
        contentEn: { imageMediaId: "media-1" },
        config: null,
        template: { id: "template-1", nameEn: "Campaign", nameAr: "" }
      }
    ]);
    prisma.blockDefinition.findMany.mockResolvedValue([
      {
        id: "block-1",
        nameEn: "Hero V2",
        nameAr: "",
        defaultContentAr: {},
        defaultContentEn: {},
        defaultConfig: { imageMediaId: "media-1" }
      }
    ]);

    const result = await service.usages("media-1");

    expect(result.totalItems).toBe(5);
    expect(result.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ href: "/content/blog/posts/post-1", type: "Blog post" }),
        expect.objectContaining({ href: "/features/feature-1", type: "Feature card" }),
        expect.objectContaining({ href: "/pages/page-1", type: "Page Section" }),
        expect.objectContaining({ href: "/pages/templates/template-1", type: "Template Section" }),
        expect.objectContaining({ href: "/pages/blocks/block-1", type: "Block defaults" })
      ])
    );
  });

  it("reports shared and locale popup image references once per campaign", async () => {
    const { prisma, service } = createService();
    prisma.mediaFile.findFirst.mockResolvedValue({
      id: "media-1",
      mimeType: "image/png",
      deletedAt: null
    });
    prisma.popupTypeDefaults.findMany.mockResolvedValue([{ kind: "OFFER" }]);
    prisma.popupCampaign.findMany.mockResolvedValue([
      {
        id: "popup-1",
        nameAr: "حملة الإطلاق",
        nameEn: "Launch campaign",
        sharedMediaId: "media-1",
        mediaIdAr: "media-1",
        mediaIdEn: "media-1"
      }
    ]);

    const result = await service.usages("media-1");

    expect(result.items).toContainEqual({
      type: "Popup type",
      id: "OFFER",
      label: "Offer",
      href: "/popups/types/OFFER"
    });
    expect(prisma.popupCampaign.findMany).toHaveBeenCalledWith({
      where: {
        OR: [
          { sharedMediaId: "media-1" },
          { mediaIdAr: "media-1" },
          { mediaIdEn: "media-1" },
          { contentAr: { path: ["benefits"], array_contains: [{ iconMediaId: "media-1" }] } },
          { contentEn: { path: ["benefits"], array_contains: [{ iconMediaId: "media-1" }] } }
        ]
      },
      select: { id: true, nameAr: true, nameEn: true }
    });
    expect(result.items.filter((item) => item.type === "Popup campaign")).toEqual([
      {
        type: "Popup campaign",
        id: "popup-1",
        label: "Launch campaign",
        href: "/popups/popup-1"
      }
    ]);
  });
});

describe("MediaService image editing", () => {
  it("persists a cropped and resized local image replacement", async () => {
    const uploadRoot = await mkdtemp(join(tmpdir(), "taskedin-media-edit-"));
    process.env.MEDIA_LOCAL_UPLOAD_DIR = uploadRoot;
    const { prisma, service, storage } = createService();
    const source = await sharp({
      create: { width: 80, height: 60, channels: 4, background: "#71509c" }
    })
      .png()
      .toBuffer();
    await writeFile(join(uploadRoot, "source.png"), source);
    const media = {
      id: "media-1",
      storageProvider: "LOCAL_PLACEHOLDER",
      storageKey: "local/source.png",
      fileName: "source.png",
      publicUrl: "/uploads/source.png",
      mimeType: "image/png",
      fileSize: source.byteLength,
      width: 80,
      height: 60,
      category: "IMAGE",
      folderId: null,
      folder: null,
      deletedAt: null
    };
    storage.read.mockResolvedValue(new Uint8Array(source));
    prisma.mediaFile.findFirst.mockResolvedValue(media);
    prisma.mediaFile.update.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({ ...media, ...data })
    );

    try {
      const result = await service.editImage(
        "media-1",
        {
          saveMode: "REPLACE",
          rotation: 0,
          flipHorizontal: false,
          flipVertical: false,
          cropX: 10,
          cropY: 10,
          cropWidth: 40,
          cropHeight: 30,
          resizeWidth: 20,
          resizeHeight: 10
        },
        "staff-1"
      );

      expect(result).toMatchObject({ width: 20, height: 10, fileType: "IMAGE" });
      expect(prisma.mediaFile.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ width: 20, height: 10, updatedById: "staff-1" })
        })
      );
    } finally {
      await rm(uploadRoot, { recursive: true, force: true });
    }
  });

  it("applies image operations in sequence to the previous operation output", async () => {
    const uploadRoot = await mkdtemp(join(tmpdir(), "taskedin-media-steps-"));
    process.env.MEDIA_LOCAL_UPLOAD_DIR = uploadRoot;
    const { prisma, service, storage } = createService();
    const source = await sharp({
      create: { width: 100, height: 80, channels: 4, background: "#71509c" }
    })
      .png()
      .toBuffer();
    await writeFile(join(uploadRoot, "steps.png"), source);
    const media = {
      id: "media-steps",
      storageProvider: "LOCAL_PLACEHOLDER",
      storageKey: "local/steps.png",
      fileName: "steps.png",
      publicUrl: "/uploads/steps.png",
      mimeType: "image/png",
      fileSize: source.byteLength,
      width: 100,
      height: 80,
      category: "IMAGE",
      folderId: null,
      folder: null,
      deletedAt: null
    };
    storage.read.mockResolvedValue(new Uint8Array(source));
    prisma.mediaFile.findFirst.mockResolvedValue(media);
    prisma.mediaFile.update.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({ ...media, ...data })
    );

    try {
      const result = await service.editImage("media-steps", {
        saveMode: "REPLACE",
        rotation: 0,
        flipHorizontal: false,
        flipVertical: false,
        operations: [
          {
            rotation: 0,
            flipHorizontal: false,
            flipVertical: false,
            cropX: 10,
            cropY: 10,
            cropWidth: 60,
            cropHeight: 40
          },
          {
            rotation: 90,
            flipHorizontal: false,
            flipVertical: false,
            cropX: 0,
            cropY: 0,
            cropWidth: 40,
            cropHeight: 60,
            resizeWidth: 30,
            resizeHeight: 20
          }
        ]
      });

      expect(result).toMatchObject({ width: 30, height: 20 });
    } finally {
      await rm(uploadRoot, { recursive: true, force: true });
    }
  });
});

describe("MediaService storage-backed image editing", () => {
  async function rasterFixture() {
    const source = await sharp({
      create: { width: 40, height: 30, channels: 4, background: "#71509c" }
    })
      .png()
      .toBuffer();
    return {
      media: {
        id: "media-source",
        storageProvider: "S3",
        bucket: "taskedin-staging-media",
        storageKey: "media/source.png",
        fileName: "source.png",
        publicUrl: "https://taskedin-staging-media.fra1.digitaloceanspaces.com/media/source.png",
        mimeType: "image/png",
        fileSize: source.byteLength,
        width: 40,
        height: 30,
        category: "IMAGE",
        folderId: null,
        folder: null,
        altTextAr: "",
        altTextEn: "Source",
        titleAr: null,
        titleEn: null,
        captionAr: null,
        captionEn: null,
        descriptionAr: null,
        descriptionEn: null,
        metadata: null,
        deletedAt: null
      },
      source
    };
  }

  it("deletes an edited COPY object when database creation fails", async () => {
    const { media, source } = await rasterFixture();
    const { prisma, service, storage } = createService();
    prisma.mediaFile.findFirst.mockResolvedValue(media);
    prisma.mediaFile.create.mockRejectedValue(new Error("database unavailable"));
    storage.read.mockResolvedValue(new Uint8Array(source));
    storage.put.mockResolvedValue({
      bucket: "taskedin-staging-media",
      publicUrl: "https://taskedin-staging-media.fra1.digitaloceanspaces.com/media/edited.png",
      storageKey: "media/edited.png",
      storageProvider: "S3"
    });

    await expect(
      service.editImage("media-source", {
        saveMode: "COPY",
        rotation: 0,
        flipHorizontal: false,
        flipVertical: false,
        resizeWidth: 20,
        resizeHeight: 15
      })
    ).rejects.toThrow("database unavailable");

    expect(storage.delete).toHaveBeenCalledWith("media/edited.png");
  });

  it("restores original bytes when a REPLACE database update fails", async () => {
    const { media, source } = await rasterFixture();
    const { prisma, service, storage } = createService();
    prisma.mediaFile.findFirst.mockResolvedValue(media);
    prisma.mediaFile.update.mockRejectedValue(new Error("database unavailable"));
    storage.read.mockResolvedValue(new Uint8Array(source));
    storage.put.mockResolvedValue({
      bucket: "taskedin-staging-media",
      publicUrl: media.publicUrl,
      storageKey: media.storageKey,
      storageProvider: "S3"
    });

    await expect(
      service.editImage("media-source", {
        saveMode: "REPLACE",
        rotation: 0,
        flipHorizontal: false,
        flipVertical: false,
        resizeWidth: 20,
        resizeHeight: 15
      })
    ).rejects.toThrow("database unavailable");

    expect(storage.put).toHaveBeenCalledTimes(2);
    const restoreInput = storage.put.mock.calls[1]?.[0] as {
      bytes: Uint8Array;
      contentType: string;
      storageKey: string;
    };
    expect(restoreInput.contentType).toBe("image/png");
    expect(restoreInput.storageKey).toBe("media/source.png");
    expect(Buffer.from(restoreInput.bytes)).toEqual(source);
  });
});
