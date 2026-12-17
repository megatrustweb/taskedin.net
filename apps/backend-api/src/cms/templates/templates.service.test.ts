import { ConflictException, NotFoundException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";

import { TemplatesService } from "./templates.service.js";

const templateId = "11111111-1111-4111-8111-111111111111";
const actorId = "22222222-2222-4222-8222-222222222222";

function templateFixture(overrides: Record<string, unknown> = {}) {
  return {
    id: templateId,
    key: "home_template",
    nameAr: "قالب الرئيسية",
    nameEn: "Home Template",
    descriptionAr: null,
    descriptionEn: null,
    purpose: "HOME",
    isSystem: false,
    status: "ACTIVE",
    revision: 2,
    version: 3,
    sections: [
      {
        id: "section_1",
        blockDefinitionId: "block_1",
        contentAr: { title: "العنوان" },
        contentEn: { title: "Title" },
        config: { nested: { tone: "brand" } },
        ordering: 0,
        status: "ACTIVE",
        isRequired: true,
        version: 1,
        blockDefinition: { key: "home.hero.homeHeroV2", nameEn: "Home Hero" }
      }
    ],
    ...overrides
  };
}

function createHarness(templateOverrides: Record<string, unknown> = {}) {
  const template = templateFixture(templateOverrides);
  const transaction = {
    template: {
      findUnique: vi.fn().mockResolvedValue(template),
      create: vi.fn().mockResolvedValue({ ...template, id: "template_copy", isSystem: false }),
      delete: vi.fn().mockResolvedValue(template)
    },
    templateSection: { createMany: vi.fn().mockResolvedValue({ count: 1 }) }
  };
  const prisma = {
    template: {
      count: vi.fn().mockResolvedValue(1),
      findMany: vi.fn().mockResolvedValue([template]),
      findUnique: vi.fn().mockResolvedValue(template),
      create: vi.fn().mockResolvedValue(template),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      delete: vi.fn().mockResolvedValue(template)
    },
    $transaction: vi.fn(async (callback: (client: typeof transaction) => Promise<unknown>) =>
      callback(transaction)
    )
  };
  const usage = {
    dependencies: vi.fn().mockResolvedValue({ pageCount: 0, pages: [] }),
    counts: vi.fn().mockResolvedValue(new Map([[templateId, 2]]))
  };
  const previewMedia = { forSection: vi.fn().mockResolvedValue([{ id: "media_1" }]) };
  const audit = { write: vi.fn().mockResolvedValue({ id: "audit_1" }) };
  const service = new TemplatesService(
    prisma as unknown as ConstructorParameters<typeof TemplatesService>[0],
    usage as unknown as ConstructorParameters<typeof TemplatesService>[1],
    previewMedia as unknown as ConstructorParameters<typeof TemplatesService>[2],
    audit as unknown as ConstructorParameters<typeof TemplatesService>[3]
  );
  return { audit, previewMedia, prisma, service, template, transaction, usage };
}

describe("TemplatesService", () => {
  it("lists filtered templates with distinct usage counts", async () => {
    const { prisma, service } = createHarness();

    const result = await service.list({
      search: "home",
      purpose: "HOME",
      status: "ACTIVE",
      kind: "CUSTOM",
      page: 1,
      pageSize: 20
    });

    expect(prisma.template.count).toHaveBeenCalledWith({
      where: expect.objectContaining({ purpose: "HOME", status: "ACTIVE", isSystem: false })
    });
    expect(result.items[0]).toEqual(expect.objectContaining({ pageCount: 2 }));
  });

  it("returns ordered sections, dependency count, and de-duplicated preview media", async () => {
    const { previewMedia, service, usage } = createHarness();
    previewMedia.forSection.mockResolvedValue([{ id: "media_1" }, { id: "media_1" }]);
    usage.dependencies.mockResolvedValue({ pageCount: 2, pages: [{ id: "page_1" }] });

    const result = await service.get(templateId);

    expect(result).toEqual(
      expect.objectContaining({ pageCount: 2, previewMedia: [{ id: "media_1" }] })
    );
  });

  it("normalizes an explicit key and creates a custom template with a purpose", async () => {
    const { audit, prisma, service } = createHarness();

    await service.create(
      {
        key: "  Marketing Home Copy  ",
        nameAr: "نسخة الرئيسية",
        nameEn: "Home Copy",
        purpose: "HOME"
      },
      actorId
    );

    expect(prisma.template.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        key: "marketing_home_copy",
        purpose: "HOME",
        isSystem: false,
        createdById: actorId,
        updatedById: actorId
      })
    });
    expect(audit.write).toHaveBeenCalledWith(
      expect.objectContaining({ action: "template.create", actorId })
    );
  });

  it("returns a stable conflict when a normalized template key already exists", async () => {
    const { prisma, service } = createHarness();
    prisma.template.create.mockRejectedValue({ code: "P2002" });

    await expect(
      service.create(
        {
          key: "Home Copy",
          nameAr: "نسخة الرئيسية",
          nameEn: "Home Copy",
          purpose: "HOME"
        },
        actorId
      )
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: "TEMPLATE_KEY_EXISTS",
        fields: { key: true }
      })
    });
  });

  it("makes purpose immutable after the template has page dependencies", async () => {
    const { prisma, service, usage } = createHarness();
    usage.dependencies.mockResolvedValue({ pageCount: 1, pages: [{ id: "page_1" }] });

    await expect(
      service.update(templateId, { purpose: "ABOUT", expectedVersion: 3 }, actorId)
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: "TEMPLATE_PURPOSE_IMMUTABLE" })
    });
    expect(prisma.template.updateMany).not.toHaveBeenCalled();
  });

  it("duplicates section snapshots into a new custom template", async () => {
    const { audit, service, template, transaction } = createHarness();

    await service.duplicate(
      templateId,
      {
        key: "home_copy",
        nameAr: "نسخة الرئيسية",
        nameEn: "Home Copy",
        expectedVersion: 3
      },
      actorId
    );

    expect(transaction.template.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ key: "home_copy", isSystem: false, purpose: "HOME" })
    });
    expect(transaction.templateSection.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          templateId: "template_copy",
          blockDefinitionId: "block_1",
          contentEn: { title: "Title" },
          ordering: 0
        })
      ]
    });
    const copied = transaction.templateSection.createMany.mock.calls[0]?.[0].data[0];
    (copied.config as { nested: { tone: string } }).nested.tone = "changed";
    expect((template.sections[0]?.config as { nested: { tone: string } }).nested.tone).toBe(
      "brand"
    );
    expect(audit.write).toHaveBeenCalledWith(
      expect.objectContaining({ action: "template.duplicate", entityId: "template_copy" })
    );
  });

  it("archives a template without deleting its dependencies", async () => {
    const { prisma, service, usage } = createHarness();
    usage.dependencies.mockResolvedValue({ pageCount: 2, pages: [] });

    await service.setStatus(templateId, { status: "ARCHIVED", expectedVersion: 3 }, actorId);

    expect(prisma.template.updateMany).toHaveBeenCalledWith({
      where: { id: templateId, version: 3 },
      data: expect.objectContaining({ status: "ARCHIVED", version: { increment: 1 } })
    });
    expect(prisma.template.delete).not.toHaveBeenCalled();
  });

  it("exposes no permanent template removal", () => {
    expect(createHarness().service).not.toHaveProperty("remove");
  });

  it("rejects stale duplicate preconditions", async () => {
    const { service } = createHarness();

    await expect(
      service.duplicate(
        templateId,
        { key: "copy", nameAr: "نسخة", nameEn: "Copy", expectedVersion: 2 },
        actorId
      )
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it("throws not found for an unknown template", async () => {
    const { prisma, service } = createHarness();
    prisma.template.findUnique.mockResolvedValue(null);

    await expect(service.get(templateId)).rejects.toBeInstanceOf(NotFoundException);
  });
});
