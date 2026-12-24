import { NotFoundException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";

import { PagesService } from "./pages.service.js";
import { PUBLIC_BOOTSTRAP_CACHE_KEY } from "../../common/cache/public-read-cache.service.js";

const pageId = "11111111-1111-4111-8111-111111111111";
const templateId = "22222222-2222-4222-8222-222222222222";
const actorId = "33333333-3333-4333-8333-333333333333";

function createHarness() {
  const template = {
    id: templateId,
    status: "ACTIVE",
    purpose: "HOME",
    revision: 5,
    sections: [
      {
        id: "template_section_1",
        blockDefinitionId: "block_1",
        contentAr: { title: "العنوان" },
        contentEn: { title: "Title" },
        config: null,
        ordering: 0,
        status: "ACTIVE",
        blockDefinition: { widgetDefinitionId: "renderer_1" }
      }
    ]
  };
  const page = {
    id: pageId,
    titleAr: "الرئيسية",
    titleEn: "Home",
    slugAr: "الرئيسية",
    slugEn: "home",
    templateId,
    purpose: "HOME",
    sourceTemplateId: templateId,
    sourceTemplateRevision: 5,
    compositionMode: "TEMPLATE",
    version: 1,
    sections: []
  };
  const transaction = {
    mediaFile: {
      findFirst: vi.fn().mockResolvedValue({ id: "default-logo" }),
      findMany: vi.fn().mockResolvedValue([{ id: "explicit-image" }])
    },
    page: {
      findMany: vi.fn().mockResolvedValue([{ id: "index" }]),
      create: vi.fn().mockResolvedValue(page),
      update: vi.fn().mockResolvedValue(page),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      findUnique: vi.fn().mockResolvedValue(page),
      findUniqueOrThrow: vi.fn().mockResolvedValue(page)
    },
    featureCategory: { findUnique: vi.fn().mockResolvedValue({ id: "category" }) },
    feature: { create: vi.fn() },
    blogPost: { updateMany: vi.fn().mockResolvedValue({ count: 1 }), upsert: vi.fn() },
    pageWidget: { createMany: vi.fn().mockResolvedValue({ count: 1 }) }
  };
  const prisma = {
    template: {
      findUnique: vi.fn().mockResolvedValue(template),
      findMany: vi.fn().mockResolvedValue([])
    },
    page: {
      count: vi.fn().mockResolvedValue(1),
      findMany: vi.fn().mockResolvedValue([page]),
      findFirst: vi.fn().mockResolvedValue(null),
      findUnique: vi.fn().mockResolvedValue(page),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      update: vi.fn().mockResolvedValue(page)
    },
    $transaction: vi.fn(async (callback: (client: typeof transaction) => Promise<unknown>) =>
      callback(transaction)
    )
  };
  const snapshots = {
    fromTemplateSection: vi.fn().mockReturnValue({
      blockDefinitionId: "block_1",
      contentAr: { title: "العنوان" },
      contentEn: { title: "Title" },
      config: null
    })
  };
  const publication = { validateMany: vi.fn().mockResolvedValue(undefined) };
  const previewMedia = { forSection: vi.fn().mockResolvedValue([]) };
  const audit = { write: vi.fn().mockResolvedValue({ id: "audit_1" }) };
  const cache = { invalidate: vi.fn() };
  const service = new PagesService(
    prisma as unknown as ConstructorParameters<typeof PagesService>[0],
    snapshots as unknown as ConstructorParameters<typeof PagesService>[1],
    publication as unknown as ConstructorParameters<typeof PagesService>[2],
    previewMedia as unknown as ConstructorParameters<typeof PagesService>[3],
    audit as unknown as ConstructorParameters<typeof PagesService>[4],
    cache as unknown as ConstructorParameters<typeof PagesService>[5]
  );
  return { audit, cache, page, prisma, publication, service, snapshots, template, transaction };
}

const createDto = {
  titleAr: "  الرئيسية  ",
  titleEn: "  Home  ",
  slugAr: " الرئيسية ",
  slugEn: " home ",
  templateId
};

describe("PagesService", () => {
  it("limits template options to the authorized collection without constraining other choices", async () => {
    const { prisma, service } = createHarness();
    const result = await service.list(
      { scope: "blogs", templateId, tagId: "tag", page: 2, pageSize: 10 },
      ["pages.read", "blog.read"]
    );
    expect(result.sourceTemplates).toEqual([]);
    expect(prisma.template.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        select: { id: true, nameAr: true, nameEn: true },
        where: {
          sourcePages: {
            some: {
              purpose: "BLOG_POST",
              AND: [{ purpose: { notIn: ["FEATURE_DETAIL"] } }],
              blogPost: { is: { tags: { some: { tagId: "tag" } } } }
            }
          }
        }
      })
    );
    expect(prisma.page.count).toHaveBeenCalledWith({
      where: expect.objectContaining({ sourceTemplateId: templateId })
    });
  });
  it("requires template permissions outside the originals, retains the Feature route and copies only active snapshots", async () => {
    const { service, transaction, template } = createHarness();
    const request = { scope: "features" as const, input: { ...createDto, categoryId: "category" } };
    await expect(service.createEditorial(request, actorId)).rejects.toThrow("Forbidden");
    await service.createEditorial({ ...request, canApplyTemplates: true }, actorId);
    expect(transaction.page.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        sourceTemplateId: templateId,
        purpose: "FEATURE_DETAIL",
        parentId: "index"
      })
    });
    expect(transaction.feature.create).toHaveBeenCalledOnce();
    template.status = "ARCHIVED";
    await expect(
      service.createEditorial({ ...request, canApplyTemplates: true }, actorId)
    ).rejects.toThrow("active page template");
    expect(transaction.page.create).toHaveBeenCalledOnce();
  });
  it("writes the listing in the Blog creation transaction and validates cover media", async () => {
    const { service, transaction, template } = createHarness();
    template.purpose = "BLOG_POST";
    const listing = {
      coverMediaId: "cover",
      readingTimeMinutesEn: 3,
      excerptAr: "مقدمة",
      isFeatured: true
    };
    const input = {
      titleAr: "العنوان",
      titleEn: "Title",
      slugAr: "عنوان",
      slugEn: "title",
      ...listing
    };
    await service.createEditorial({ scope: "blogs", input }, actorId);
    expect(transaction.blogPost.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ create: expect.objectContaining(listing) })
    );
    transaction.mediaFile.findFirst.mockResolvedValue(null);
    await expect(service.createEditorial({ scope: "blogs", input }, actorId)).rejects.toThrow(
      "available cover image"
    );
    expect(transaction.blogPost.upsert).toHaveBeenCalledOnce();
  });
  it("filters the general, features and blogs lists before counting and pagination", async () => {
    const { prisma, service } = createHarness();
    const scopes = [
      ["general", { notIn: ["FEATURE_DETAIL", "BLOG_POST"] }],
      ["features", "FEATURE_DETAIL"],
      ["blogs", "BLOG_POST"]
    ] as const;
    for (const [scope, purpose] of scopes) {
      await service.list({ scope, page: 1, pageSize: 20, search: "article" });
      expect(prisma.page.count).toHaveBeenLastCalledWith({
        where: expect.objectContaining({ purpose, OR: expect.any(Array) })
      });
      expect(prisma.page.findMany).toHaveBeenLastCalledWith(
        expect.objectContaining({ where: expect.objectContaining({ purpose }), take: 20 })
      );
    }
  });

  it("applies editorial taxonomy filters to both the count and result rows", async () => {
    const { prisma, service } = createHarness();
    const categoryId = "category-id";
    const tagId = "tag-id";

    await service.list({ scope: "features", categoryId, page: 1, pageSize: 10 });
    const featureWhere = { purpose: "FEATURE_DETAIL", feature: { is: { categoryId } } };
    expect(prisma.page.count).toHaveBeenLastCalledWith({ where: featureWhere });
    expect(prisma.page.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ where: featureWhere, take: 10 })
    );

    await service.list({ scope: "blogs", categoryId, tagId, page: 1, pageSize: 10 });
    const blogWhere = {
      purpose: "BLOG_POST",
      blogPost: { is: { categoryId, tags: { some: { tagId } } } }
    };
    expect(prisma.page.count).toHaveBeenLastCalledWith({ where: blogWhere });
    expect(prisma.page.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ where: blogWhere, take: 10 })
    );
  });

  it("selects only the taxonomy fields used by the current editorial list", async () => {
    const { prisma, service } = createHarness();
    const names = { id: true, nameAr: true, nameEn: true };
    await service.list({ scope: "features", page: 1, pageSize: 20 });
    expect(prisma.page.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        include: expect.objectContaining({
          feature: { select: { category: { select: names } } }
        })
      })
    );
    await service.list({ scope: "blogs", page: 1, pageSize: 20 });
    expect(prisma.page.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        include: expect.objectContaining({
          blogPost: {
            select: {
              category: { select: names },
              tags: expect.objectContaining({ select: { tag: { select: names } } })
            }
          }
        })
      })
    );
    await service.list({ scope: "general", page: 1, pageSize: 20 });
    expect(prisma.page.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        include: { sourceTemplate: true, parent: true }
      })
    );
  });

  it("uses the media logo for missing artwork while preserving explicit social art", async () => {
    const { service, transaction } = createHarness();
    await service.create({ ...createDto, openGraph: { imageMediaId: "explicit-image" } }, actorId);
    expect(transaction.page.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        seoJson: expect.objectContaining({ imageMediaId: "default-logo" }),
        ogJson: expect.objectContaining({ imageMediaId: "explicit-image" })
      })
    });
  });
  it("creates a TEMPLATE page by deriving purpose and copying every template section", async () => {
    const { audit, cache, service, transaction } = createHarness();

    const result = await service.create(createDto, actorId);

    expect(transaction.page.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        purpose: "HOME",
        sourceTemplateId: templateId,
        sourceTemplateRevision: 5,
        compositionMode: "TEMPLATE",
        titleEn: "Home",
        slugEn: "home"
      })
    });
    expect(transaction.pageWidget.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          pageId,
          blockDefinitionId: "block_1",
          widgetDefinitionId: "renderer_1",
          sourceTemplateId: templateId,
          sourceTemplateSectionId: "template_section_1"
        })
      ]
    });
    expect(result.compositionMode).toBe("TEMPLATE");
    expect(audit.write).toHaveBeenCalledWith(
      expect.objectContaining({ action: "page.create" }),
      transaction
    );
    expect(cache.invalidate).toHaveBeenCalledWith(PUBLIC_BOOTSTRAP_CACHE_KEY);
    expect(cache.invalidate.mock.invocationCallOrder[0]).toBeGreaterThan(
      audit.write.mock.invocationCallOrder[0] ?? 0
    );
  });

  it("lists with bounded pagination and supported filters", async () => {
    const { prisma, service } = createHarness();
    prisma.page.count.mockResolvedValue(21);

    const result = await service.list({ page: 99, pageSize: 20, search: "home" });

    expect(result.pagination.page).toBe(2);
    expect(prisma.page.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 20, take: 20 })
    );
  });

  it("filters by source Template lineage so Custom-derived Pages remain visible", async () => {
    const { prisma, service } = createHarness();

    await service.list({ page: 1, pageSize: 20, templateId });

    expect(prisma.page.count).toHaveBeenCalledWith({
      where: expect.objectContaining({ sourceTemplateId: templateId })
    });
    expect(prisma.page.count).toHaveBeenCalledWith({
      where: expect.not.objectContaining({ templateId })
    });
  });

  it("updates metadata without accepting or changing a template", async () => {
    const { cache, transaction, service } = createHarness();

    await service.update(
      pageId,
      {
        titleAr: "الرئيسية",
        titleEn: "Home",
        slugAr: "الرئيسية",
        slugEn: "home",
        expectedVersion: 1
      },
      actorId
    );

    expect(transaction.page.updateMany).toHaveBeenCalledWith({
      where: { id: pageId, version: 1 },
      data: expect.not.objectContaining({ templateId: expect.anything() })
    });
    expect(cache.invalidate).toHaveBeenCalledWith(PUBLIC_BOOTSTRAP_CACHE_KEY);
  });

  it("validates purpose and media before publishing", async () => {
    const { cache, publication, service, transaction } = createHarness();

    await service.publish(pageId, actorId);

    expect(publication.validateMany).toHaveBeenCalledWith([pageId], transaction);
    expect(cache.invalidate).toHaveBeenCalledWith(PUBLIC_BOOTSTRAP_CACHE_KEY);
  });

  it("retains safe localized slug fields on conflicts", async () => {
    const { cache, prisma, service } = createHarness();
    prisma.page.findFirst
      .mockResolvedValueOnce({ id: "arabic-conflict" })
      .mockResolvedValueOnce(null);

    await expect(service.create(createDto, actorId)).rejects.toMatchObject({
      response: expect.objectContaining({
        code: "PAGE_SLUG_EXISTS",
        fields: {
          slugAr: "This Arabic slug is already in use.",
          slugEn: undefined
        }
      })
    });
    expect(cache.invalidate).not.toHaveBeenCalled();
  });

  it("invalidates after bulk publication and unpublish mutations", async () => {
    const { cache, service } = createHarness();

    await service.bulkStatus({ ids: [pageId], status: "PUBLISHED" }, actorId);
    await service.unpublish(pageId, actorId);

    expect(cache.invalidate).toHaveBeenCalledTimes(2);
    expect(cache.invalidate).toHaveBeenCalledWith(PUBLIC_BOOTSTRAP_CACHE_KEY);
  });

  it("does not invalidate when publication validation fails", async () => {
    const { cache, publication, service } = createHarness();
    publication.validateMany.mockRejectedValueOnce(new Error("invalid page"));

    await expect(service.publish(pageId, actorId)).rejects.toThrow("invalid page");

    expect(cache.invalidate).not.toHaveBeenCalled();
  });

  it("rejects retired path segments before database lookup", async () => {
    const { prisma, service } = createHarness();

    await expect(service.get("tree")).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.page.findUnique).not.toHaveBeenCalled();
  });
});
