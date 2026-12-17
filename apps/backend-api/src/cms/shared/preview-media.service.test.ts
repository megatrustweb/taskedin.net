import { describe, expect, it, vi } from "vitest";

import { PreviewMediaService } from "./preview-media.service.js";

const firstMediaId = "11111111-1111-4111-8111-111111111111";
const secondMediaId = "22222222-2222-4222-8222-222222222222";

describe("PreviewMediaService", () => {
  it("collects unique UUID-shaped references and returns only safe public media fields", async () => {
    const prisma = {
      mediaFile: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: firstMediaId,
            publicUrl: "https://cdn.example.test/hero.png",
            mimeType: "image/png",
            altTextAr: "واجهة",
            altTextEn: "Hero",
            width: 1200,
            height: 800,
            metadata: { internalNote: "never exposed" },
            storageKey: "private/storage-key",
            deletedAt: null
          },
          {
            id: secondMediaId,
            publicUrl: "https://cdn.example.test/icon.svg",
            mimeType: "image/svg+xml",
            altTextAr: null,
            altTextEn: null,
            metadata: null,
            deletedAt: null
          }
        ])
      }
    };
    const service = new PreviewMediaService(
      prisma as unknown as ConstructorParameters<typeof PreviewMediaService>[0]
    );

    const result = await service.forSection({
      contentAr: { desktopMediaId: firstMediaId, unsafeMediaId: "../../secret" },
      contentEn: { cards: [{ imageMediaId: secondMediaId }, { imageMediaId: firstMediaId }] },
      config: { mobileMediaIds: [secondMediaId, "not-a-uuid"] }
    });

    expect(prisma.mediaFile.findMany).toHaveBeenCalledWith({
      where: { id: { in: [firstMediaId, secondMediaId] }, deletedAt: null }
    });
    expect(result).toEqual([
      expect.objectContaining({ id: firstMediaId, url: "https://cdn.example.test/hero.png" }),
      expect.objectContaining({ id: secondMediaId, url: "https://cdn.example.test/icon.svg" })
    ]);
    expect(result[0]).not.toHaveProperty("storageKey");
  });

  it("skips the database lookup when a section has no valid media UUID", async () => {
    const prisma = { mediaFile: { findMany: vi.fn() } };
    const service = new PreviewMediaService(
      prisma as unknown as ConstructorParameters<typeof PreviewMediaService>[0]
    );

    await expect(
      service.forSection({ contentAr: { mediaId: "legacy_media" }, contentEn: {}, config: null })
    ).resolves.toEqual([]);
    expect(prisma.mediaFile.findMany).not.toHaveBeenCalled();
  });

  it("loads shared media once and preserves each section's own reference order", async () => {
    const deletedMediaId = "33333333-3333-4333-8333-333333333333";
    const prisma = {
      mediaFile: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: firstMediaId,
            publicUrl: "https://cdn.example.test/shared.png",
            mimeType: "image/png",
            altTextAr: "مشترك",
            altTextEn: "Shared",
            deletedAt: null
          },
          {
            id: secondMediaId,
            publicUrl: "https://cdn.example.test/first.png",
            mimeType: "image/png",
            altTextAr: "الأول",
            altTextEn: "First",
            deletedAt: null
          }
        ])
      }
    };
    const service = new PreviewMediaService(
      prisma as unknown as ConstructorParameters<typeof PreviewMediaService>[0]
    );

    const result = await service.forSections([
      {
        key: "hero",
        contentAr: { imageMediaId: firstMediaId },
        contentEn: { imageMediaId: secondMediaId },
        config: { repeatedMediaId: firstMediaId, invalidMediaId: "../../secret" }
      },
      {
        key: "cta",
        contentAr: { imageMediaId: firstMediaId },
        contentEn: { imageMediaId: deletedMediaId }
      }
    ]);

    expect(prisma.mediaFile.findMany).toHaveBeenCalledTimes(1);
    expect(prisma.mediaFile.findMany).toHaveBeenCalledWith({
      where: {
        id: { in: [firstMediaId, secondMediaId, deletedMediaId] },
        deletedAt: null
      }
    });
    expect(result.get("hero")?.map((item) => item.id)).toEqual([firstMediaId, secondMediaId]);
    expect(result.get("cta")?.map((item) => item.id)).toEqual([firstMediaId]);
  });
});
