import { ForbiddenException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";

import { PERMISSIONS_KEY } from "../../common/decorators/permissions.decorator.js";
import type { PrismaService } from "../../database/prisma.service.js";
import { PreviewMediaService } from "../shared/preview-media.service.js";
import { previewPageData } from "./page-preview.js";
import { PagesController } from "./pages.controller.js";
import { PagesService } from "./pages.service.js";

const page = { id: "page", purpose: "BLOG_POST", sections: [] };
const permissions = ["pages.read", "blog.read"];
const cover = "11111111-1111-4111-8111-111111111111";
const inline = "22222222-2222-4222-8222-222222222222";
const post = {
  titleEn: "Draft title",
  category: { nameAr: "إدارة" },
  tags: [{ tag: { nameEn: "Teams" } }],
  coverMediaId: cover
};

function harness() {
  const findUnique = vi.fn().mockResolvedValue(post);
  const findMany = vi.fn().mockResolvedValue(
    [cover, inline].map((id) => ({
      id,
      publicUrl: `/uploads/${id}.png`,
      mimeType: "image/png",
      storageKey: "internal"
    }))
  );
  const prisma = {
    page: { findUnique: vi.fn().mockResolvedValue(page) },
    blogPost: { findUnique },
    mediaFile: { findMany }
  } as unknown as PrismaService;
  const media = new PreviewMediaService(prisma);
  return { prisma, media, findMany, findUnique };
}

describe("article preview", () => {
  it("passes only the current staff permissions from the guarded preview route", async () => {
    const { prisma, media, findUnique } = harness();
    const service = new PagesService(
      prisma,
      {} as never,
      {} as never,
      media,
      {} as never,
      {} as never
    );
    const controller = new PagesController(service, {} as never);
    const actor = {
      id: "staff",
      displayName: "Editor",
      email: "editor@example.test",
      status: "ACTIVE",
      role: null,
      roles: [],
      version: 1,
      permissions: ["pages.read"]
    };
    expect(Reflect.getMetadata(PERMISSIONS_KEY, PagesController.prototype.previewData)).toEqual([
      "pages.read"
    ]);
    await expect(controller.previewData({ id: page.id }, actor)).rejects.toBeInstanceOf(
      ForbiddenException
    );
    await expect(controller.previewData({ id: page.id })).rejects.toBeInstanceOf(
      ForbiddenException
    );
    expect(findUnique).not.toHaveBeenCalled();
    await expect(
      controller.previewData({ id: page.id }, { ...actor, permissions })
    ).resolves.toMatchObject({
      page: { blogPost: post }
    });
  });
  it.each([[], ["pages.read"], ["blog.read"], ["pages.read", "blog.write"]])(
    "requires both read permissions before querying article metadata or media, case %#",
    async (...granted) => {
      const { prisma, media, findMany, findUnique } = harness();
      const article = { ...page, sections: [{ contentAr: { figures: [{ mediaId: inline }] } }] };
      await expect(previewPageData(prisma, media, article, granted)).rejects.toBeInstanceOf(
        ForbiddenException
      );
      expect(findUnique).not.toHaveBeenCalled();
      expect(findMany).not.toHaveBeenCalled();
    }
  );
  it("loads scoped post metadata and deduplicates the cover and inline media in both languages", async () => {
    const { prisma, media, findMany, findUnique } = harness();
    const article = {
      ...page,
      sections: [
        { key: "body", contentAr: { figures: [{ mediaId: inline }] } },
        { key: "body", contentEn: { figures: [{ mediaId: cover }] } }
      ]
    };
    const preview = await previewPageData(prisma, media, article, permissions);
    expect(preview.page).toEqual({ ...article, blogPost: post });
    expect(findUnique).toHaveBeenCalledWith({
      where: { pageId: page.id },
      select: expect.objectContaining({
        category: { select: expect.objectContaining({ nameAr: true }) },
        tags: { select: { tag: { select: expect.objectContaining({ nameEn: true }) } } },
        coverMediaId: true
      })
    });
    expect(findUnique.mock.calls[0][0].select).not.toHaveProperty("createdById");
    expect(findMany).toHaveBeenCalledTimes(1);
    expect(preview.media.map((item) => item.id)).toEqual([inline, cover]);
    expect(preview.media[0]).not.toHaveProperty("storageKey");
  });

  it("includes a linked cover even if none of the sections reference it", async () => {
    const { prisma, media } = harness();
    const preview = await previewPageData(prisma, media, page, permissions);
    expect(preview.media.map((item) => item.id)).toEqual([cover]);
  });

  it("leaves other page purposes and unlinked articles unchanged", async () => {
    const { prisma, media, findUnique, findMany } = harness();
    const home = { ...page, purpose: "HOME" };
    expect(await previewPageData(prisma, media, home, ["pages.read"])).toEqual({
      page: home,
      media: []
    });
    expect(findUnique).not.toHaveBeenCalled();
    findUnique.mockResolvedValueOnce(null);
    expect(await previewPageData(prisma, media, page, permissions)).toEqual({ page, media: [] });
    expect(findMany).not.toHaveBeenCalled();
  });
});
