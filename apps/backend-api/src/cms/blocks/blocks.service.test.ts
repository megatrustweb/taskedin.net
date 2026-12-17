import { BadRequestException, ConflictException, NotFoundException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";

import { BlocksService } from "./blocks.service.js";

const blockId = "11111111-1111-4111-8111-111111111111";
const actorId = "22222222-2222-4222-8222-222222222222";
const permissions = ["blocks.read", "templates.read", "pages.read", "features.read", "blog.read"];

function blockFixture() {
  return {
    id: blockId,
    key: "home.hero.homeHeroV2",
    nameAr: "واجهة الرئيسية",
    nameEn: "Home Hero",
    descriptionAr: null,
    descriptionEn: null,
    category: "home",
    styleKey: "homeHeroV2",
    defaultContentAr: { title: "العنوان" },
    defaultContentEn: { title: "Title" },
    defaultConfig: { presentation: { widgetKey: "hero", preset: "homeHeroV2", version: 1 } },
    status: "ACTIVE",
    catalogRevision: 2,
    schemaVersion: 3,
    version: 4,
    widgetDefinitionId: "renderer_1",
    widgetDefinition: { key: "hero", schema: { type: "object" } },
    updatedAt: new Date("2026-08-28T10:00:00.000Z")
  };
}

function createHarness() {
  const block = blockFixture();
  const prisma = {
    blockDefinition: {
      groupBy: vi.fn().mockResolvedValue([{ category: "home" }, { category: "blog_post" }]),
      count: vi.fn().mockResolvedValue(1),
      findMany: vi.fn().mockResolvedValue([block]),
      findUnique: vi.fn().mockResolvedValue(block),
      updateMany: vi.fn().mockResolvedValue({ count: 1 })
    },
    templateSection: {
      groupBy: vi.fn().mockResolvedValue([
        { blockDefinitionId: blockId, templateId: "template_1" },
        { blockDefinitionId: blockId, templateId: "template_2" }
      ])
    },
    pageWidget: {
      groupBy: vi.fn().mockResolvedValue([{ blockDefinitionId: blockId, pageId: "page_1" }])
    }
  };
  const validation = {
    validate: vi.fn().mockResolvedValue({
      contentAr: { title: "العنوان الجديد" },
      contentEn: { title: "New title" },
      config: { presentation: { widgetKey: "hero", preset: "homeHeroV2", version: 1 } }
    })
  };
  const previewMedia = {
    forSection: vi.fn().mockResolvedValue([{ id: "media_1" }]),
    forSections: vi.fn().mockResolvedValue(
      new Map([
        [
          blockId,
          [
            {
              id: "media_1",
              url: "https://cdn.example.test/preview.png",
              mimeType: "image/png",
              altTextAr: "معاينة",
              altTextEn: "Preview",
              variants: []
            }
          ]
        ]
      ])
    )
  };
  const audit = { write: vi.fn().mockResolvedValue({ id: "audit_1" }) };
  const service = new BlocksService(
    prisma as unknown as ConstructorParameters<typeof BlocksService>[0],
    validation as unknown as ConstructorParameters<typeof BlocksService>[1],
    previewMedia as unknown as ConstructorParameters<typeof BlocksService>[2],
    audit as unknown as ConstructorParameters<typeof BlocksService>[3]
  );

  return { audit, block, previewMedia, prisma, service, validation };
}

describe("BlocksService", () => {
  it("lists blocks with all supported filters and distinct usage counts", async () => {
    const { previewMedia, prisma, service } = createHarness();

    const result = await service.list(
      {
        search: "hero",
        family: "hero",
        category: "home",
        status: "ACTIVE",
        page: 1,
        pageSize: 20
      },
      permissions
    );

    expect(prisma.templateSection.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({ by: ["blockDefinitionId", "templateId"] })
    );
    expect(prisma.pageWidget.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({ by: ["blockDefinitionId", "pageId"] })
    );

    expect(result.categories).toEqual(["home", "blog_post"]);
    expect(prisma.blockDefinition.count).toHaveBeenCalledWith({
      where: expect.objectContaining({
        category: "home",
        key: { in: expect.arrayContaining(["home.hero.homeHeroV2"]) },
        status: "ACTIVE",
        OR: expect.any(Array)
      })
    });
    expect(prisma.blockDefinition.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 0, take: 20 })
    );
    const listSelect = prisma.blockDefinition.findMany.mock.calls[0]?.[0]?.select;
    expect(listSelect).not.toHaveProperty("defaultContentAr");
    expect(listSelect).not.toHaveProperty("defaultContentEn");
    expect(previewMedia.forSections).not.toHaveBeenCalled();
    expect(result.items[0]).not.toHaveProperty("preview");
    expect(result.items[0]).toEqual(
      expect.objectContaining({ usage: { templateCount: 2, pageCount: 1 } })
    );
    expect(result.pagination).toEqual(
      expect.objectContaining({ page: 1, pageSize: 20, totalItems: 1, totalPages: 1 })
    );
  });

  it("projects current-page defaults, renderer schema, and safe media only when requested", async () => {
    const { previewMedia, prisma, service } = createHarness();

    const result = await service.list(
      {
        includePreview: true,
        page: 1,
        pageSize: 20
      },
      permissions
    );

    const listSelect = prisma.blockDefinition.findMany.mock.calls[0]?.[0]?.select;
    expect(listSelect).toEqual(
      expect.objectContaining({
        defaultContentAr: true,
        defaultContentEn: true,
        defaultConfig: true,
        catalogRevision: true,
        schemaVersion: true,
        widgetDefinition: { select: { key: true, schema: true } }
      })
    );
    expect(previewMedia.forSections).toHaveBeenCalledTimes(1);
    expect(previewMedia.forSections).toHaveBeenCalledWith([
      expect.objectContaining({ key: blockId, contentEn: { title: "Title" } })
    ]);
    expect(result.items[0]?.preview).toEqual({
      defaultContentAr: { title: "العنوان" },
      defaultContentEn: { title: "Title" },
      defaultConfig: { presentation: { widgetKey: "hero", preset: "homeHeroV2", version: 1 } },
      catalogRevision: 2,
      schemaVersion: 3,
      renderer: { id: "renderer_1", key: "hero", schema: { type: "object" } },
      previewMedia: [
        expect.objectContaining({ id: "media_1", url: "https://cdn.example.test/preview.png" })
      ]
    });
    expect(result.items[0]?.preview?.previewMedia[0]).not.toHaveProperty("storageKey");
    expect(Object.keys(result.items[0] ?? {}).sort()).toEqual(
      [
        "category",
        "descriptionAr",
        "descriptionEn",
        "id",
        "key",
        "nameAr",
        "nameEn",
        "preview",
        "renderer",
        "rendererDefinitionId",
        "status",
        "styleKey",
        "updatedAt",
        "usage",
        "version"
      ].sort()
    );
    expect(result.items[0]).not.toHaveProperty("defaultContentAr");
    expect(result.items[0]).not.toHaveProperty("defaultContentEn");
    expect(result.items[0]).not.toHaveProperty("defaultConfig");
    expect(result.items[0]).not.toHaveProperty("catalogRevision");
    expect(result.items[0]).not.toHaveProperty("schemaVersion");
  });

  it("returns renderer metadata, distinct usage, and safe preview media", async () => {
    const { previewMedia, service } = createHarness();

    const result = await service.get(blockId, permissions);

    expect(result).toEqual(
      expect.objectContaining({
        id: blockId,
        renderer: { id: "renderer_1", key: "hero", schema: { type: "object" } },
        usage: { templateCount: 2, pageCount: 1 },
        previewMedia: [{ id: "media_1" }]
      })
    );
    expect(previewMedia.forSection).toHaveBeenCalledWith(
      expect.objectContaining({ contentEn: { title: "Title" } })
    );
  });

  it("throws a not-found error for an unknown block", async () => {
    const { prisma, service } = createHarness();
    prisma.blockDefinition.findUnique.mockResolvedValue(null);

    await expect(service.get(blockId, permissions)).rejects.toBeInstanceOf(NotFoundException);
  });

  it("validates and optimistically updates only editable defaults", async () => {
    const { audit, prisma, service, validation } = createHarness();
    const dto = {
      contentAr: { title: "العنوان الجديد" },
      contentEn: { title: "New title" },
      config: { presentation: { widgetKey: "hero", preset: "homeHeroV2" } },
      expectedVersion: 3
    };

    await service.updateDefaults(blockId, dto, actorId);

    expect(validation.validate).toHaveBeenCalledWith({
      rendererDefinitionId: "renderer_1",
      contentAr: dto.contentAr,
      contentEn: dto.contentEn,
      config: dto.config
    });
    expect(prisma.blockDefinition.updateMany).toHaveBeenCalledWith({
      where: { id: blockId, version: 3 },
      data: expect.objectContaining({
        defaultContentAr: { title: "العنوان الجديد" },
        defaultContentEn: { title: "New title" },
        updatedById: actorId,
        version: { increment: 1 }
      })
    });
    expect(audit.write).toHaveBeenCalledWith({
      actorId,
      action: "block.defaults_update",
      entityType: "BlockDefinition",
      entityId: blockId,
      metadata: { expectedVersion: 3 }
    });
  });

  it("rejects schema-invalid data before any mutation", async () => {
    const { audit, prisma, service, validation } = createHarness();
    validation.validate.mockRejectedValue(new BadRequestException("Invalid configuration."));

    await expect(
      service.updateDefaults(
        blockId,
        { contentAr: {}, contentEn: {}, config: {}, expectedVersion: 3 },
        actorId
      )
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(prisma.blockDefinition.updateMany).not.toHaveBeenCalled();
    expect(audit.write).not.toHaveBeenCalled();
  });

  it("includes safe custom-code metadata only after a successful defaults update", async () => {
    const { audit, service, validation, block } = createHarness();
    block.widgetDefinition.key = "custom_code";
    block.styleKey = "sandboxed";
    const auditMetadata = {
      customCodeFields: {
        "config.css": { utf8Bytes: 13, sha256: "hash-css" }
      }
    };
    validation.validate.mockResolvedValue({
      contentAr: { version: 1, html: "", frameTitle: "" },
      contentEn: { version: 1, html: "", frameTitle: "" },
      config: {
        version: 1,
        css: "",
        javascript: "",
        javascriptEnabled: false,
        frame: { layout: "contained", minHeight: 160, fallbackHeight: 480, maxHeight: 2400 }
      },
      auditMetadata
    });

    await service.updateDefaults(
      blockId,
      { contentAr: {}, contentEn: {}, config: {}, expectedVersion: 3 },
      actorId
    );

    expect(audit.write).toHaveBeenCalledWith(
      expect.objectContaining({ metadata: { expectedVersion: 3, ...auditMetadata } })
    );
  });

  it.each([null, { presentation: { widgetKey: "hero", preset: "otherHero" } }])(
    "rejects defaults that switch or remove a block's preset",
    async (config) => {
      const { audit, prisma, service, validation } = createHarness();
      validation.validate.mockResolvedValue({ contentAr: {}, contentEn: {}, config });
      await expect(
        service.updateDefaults(
          blockId,
          { contentAr: {}, contentEn: {}, config, expectedVersion: 4 },
          actorId
        )
      ).rejects.toMatchObject({
        response: {
          code: "SECTION_CONFIG_VALIDATION_FAILED",
          issues: [{ code: "INVALID_CHOICE", path: "config.presentation.preset" }]
        }
      });
      expect(prisma.blockDefinition.updateMany).not.toHaveBeenCalled();
      expect(audit.write).not.toHaveBeenCalled();
    }
  );

  it("surfaces a structured conflict and does not audit stale updates", async () => {
    const { audit, prisma, service } = createHarness();
    prisma.blockDefinition.updateMany.mockResolvedValue({ count: 0 });

    const operation = service.updateDefaults(
      blockId,
      { contentAr: {}, contentEn: {}, config: null, expectedVersion: 3 },
      actorId
    );

    await expect(operation).rejects.toBeInstanceOf(ConflictException);
    await expect(operation).rejects.toMatchObject({
      response: expect.objectContaining({ code: "COMPOSITION_CONFLICT" })
    });
    expect(audit.write).not.toHaveBeenCalled();
  });
});
