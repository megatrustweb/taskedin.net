import { BadRequestException, ConflictException, NotFoundException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";

import { PageCompositionService } from "./page-composition.service.js";

const pageId = "11111111-1111-4111-8111-111111111111";
const blockId = "22222222-2222-4222-8222-222222222222";
const sectionId = "33333333-3333-4333-8333-333333333333";
const templateId = "44444444-4444-4444-8444-444444444444";
const actorId = "55555555-5555-4555-8555-555555555555";

function createHarness() {
  const page = {
    id: pageId,
    purpose: "HOME",
    compositionMode: "TEMPLATE",
    version: 4,
    sourceTemplateId: templateId,
    sourceTemplateRevision: 3,
    templateId
  };
  const section = {
    id: sectionId,
    pageId,
    blockDefinitionId: blockId,
    widgetDefinitionId: "renderer_1",
    sourceTemplateId: templateId,
    sourceTemplateSectionId: "template_section_1",
    contentAr: { title: "العنوان" },
    contentEn: { title: "Title" },
    config: { presentation: { preset: "default" } },
    ordering: 0,
    status: "ACTIVE",
    version: 2,
    blockDefinition: { widgetDefinitionId: "renderer_1" }
  };
  const transaction = {
    page: {
      findUnique: vi.fn().mockResolvedValue(page),
      updateMany: vi.fn().mockResolvedValue({ count: 1 })
    },
    blockDefinition: {
      findUnique: vi.fn().mockResolvedValue({
        id: blockId,
        status: "ACTIVE",
        widgetDefinitionId: "renderer_1",
        defaultContentAr: { title: "الافتراضي" },
        defaultContentEn: { title: "Default" },
        defaultConfig: null
      })
    },
    template: {
      findUnique: vi.fn().mockResolvedValue({
        id: templateId,
        status: "ACTIVE",
        purpose: "HOME",
        revision: 8,
        sections: [
          {
            id: "template_section_1",
            templateId,
            blockDefinitionId: blockId,
            contentAr: { title: "القالب" },
            contentEn: { title: "Template" },
            config: null,
            ordering: 0,
            status: "ACTIVE",
            blockDefinition: { widgetDefinitionId: "renderer_1" }
          }
        ]
      })
    },
    pageWidget: {
      count: vi.fn().mockResolvedValue(1),
      findUnique: vi.fn().mockResolvedValue(section),
      findMany: vi.fn().mockResolvedValue([section]),
      create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
        id: "section_created",
        version: 1,
        ...data
      })),
      createMany: vi.fn().mockResolvedValue({ count: 1 }),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      update: vi.fn().mockResolvedValue(section),
      deleteMany: vi.fn().mockResolvedValue({ count: 1 })
    }
  };
  const prisma = {
    $transaction: vi.fn(async (callback: (client: typeof transaction) => Promise<unknown>) =>
      callback(transaction)
    )
  };
  const validation = {
    validate: vi.fn().mockResolvedValue({
      contentAr: { title: "المحدث" },
      contentEn: { title: "Updated" },
      config: null
    })
  };
  const snapshots = {
    fromBlock: vi.fn().mockReturnValue({
      blockDefinitionId: blockId,
      contentAr: { title: "الافتراضي" },
      contentEn: { title: "Default" },
      config: null
    }),
    fromTemplateSection: vi.fn().mockImplementation((source: typeof section) => ({
      blockDefinitionId: source.blockDefinitionId,
      contentAr: structuredClone(source.contentAr),
      contentEn: structuredClone(source.contentEn),
      config: structuredClone(source.config)
    }))
  };
  const audit = { write: vi.fn().mockResolvedValue({ id: "audit_1" }) };
  const service = new PageCompositionService(
    prisma as unknown as ConstructorParameters<typeof PageCompositionService>[0],
    validation as unknown as ConstructorParameters<typeof PageCompositionService>[1],
    snapshots as unknown as ConstructorParameters<typeof PageCompositionService>[2],
    audit as unknown as ConstructorParameters<typeof PageCompositionService>[3]
  );
  return { audit, page, prisma, section, service, snapshots, transaction, validation };
}

describe("PageCompositionService modes", () => {
  it("keeps TEMPLATE mode for content and settings updates", async () => {
    const { service, transaction } = createHarness();

    const result = await service.update(
      pageId,
      sectionId,
      {
        contentAr: { title: "المحدث" },
        contentEn: { title: "Updated" },
        config: null,
        expectedOwnerVersion: 4,
        expectedVersion: 2
      },
      actorId
    );

    expect(result.page.compositionMode).toBe("TEMPLATE");
    expect(transaction.page.updateMany).toHaveBeenCalledWith({
      where: { id: pageId, version: 4 },
      data: { updatedById: actorId, version: { increment: 1 } }
    });
  });

  it("copies Block defaults on direct add and switches to CUSTOM", async () => {
    const { service, snapshots, transaction } = createHarness();

    const result = await service.add(
      pageId,
      { blockDefinitionId: blockId, expectedOwnerVersion: 4 },
      actorId
    );

    expect(result.page.compositionMode).toBe("CUSTOM");
    expect(snapshots.fromBlock).toHaveBeenCalled();
    expect(transaction.pageWidget.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        pageId,
        blockDefinitionId: blockId,
        widgetDefinitionId: "renderer_1",
        sourceTemplateId: null,
        sourceTemplateSectionId: null
      })
    });
  });

  it.each([
    [
      "duplicate",
      (service: PageCompositionService) =>
        service.duplicate(
          pageId,
          sectionId,
          { expectedOwnerVersion: 4, expectedSectionVersion: 2 },
          actorId
        )
    ],
    [
      "reorder",
      (service: PageCompositionService) =>
        service.reorder(
          pageId,
          { sections: [{ id: sectionId, ordering: 0 }], expectedOwnerVersion: 4 },
          actorId
        )
    ],
    [
      "hide",
      (service: PageCompositionService) =>
        service.setVisibility(
          pageId,
          sectionId,
          { visible: false, expectedOwnerVersion: 4, expectedSectionVersion: 2 },
          actorId
        )
    ],
    [
      "restore",
      (service: PageCompositionService) =>
        service.setVisibility(
          pageId,
          sectionId,
          { visible: true, expectedOwnerVersion: 4, expectedSectionVersion: 2 },
          actorId
        )
    ],
    [
      "delete",
      (service: PageCompositionService) =>
        service.remove(
          pageId,
          sectionId,
          { expectedOwnerVersion: 4, expectedSectionVersion: 2 },
          actorId
        )
    ]
  ] as const)("sets CUSTOM mode for %s", async (_label, operation) => {
    const { service } = createHarness();
    const result = await operation(service);
    expect(result.page.compositionMode).toBe("CUSTOM");
  });

  it("maps page visibility to DRAFT and ACTIVE without mutating template data", async () => {
    const { service, transaction } = createHarness();

    await service.setVisibility(
      pageId,
      sectionId,
      { visible: false, expectedOwnerVersion: 4, expectedSectionVersion: 2 },
      actorId
    );

    expect(transaction.pageWidget.updateMany).toHaveBeenCalledWith({
      where: { id: sectionId, pageId, version: 2 },
      data: { status: "DRAFT", updatedById: actorId, version: { increment: 1 } }
    });
    expect(transaction).not.toHaveProperty("templateSection");
  });

  it("appends template snapshots as CUSTOM while retaining primary lineage", async () => {
    const { service, transaction } = createHarness();

    const result = await service.applyTemplate(
      pageId,
      { templateId, mode: "APPEND", expectedOwnerVersion: 4 },
      actorId
    );

    expect(result.page.compositionMode).toBe("CUSTOM");
    expect(transaction.pageWidget.deleteMany).not.toHaveBeenCalled();
    expect(transaction.page.updateMany).toHaveBeenCalledWith({
      where: { id: pageId, version: 4 },
      data: expect.objectContaining({
        compositionMode: "CUSTOM",
        version: { increment: 1 }
      })
    });
  });

  it("replaces with template snapshots and resets TEMPLATE lineage", async () => {
    const { service, transaction } = createHarness();

    const result = await service.applyTemplate(
      pageId,
      { templateId, mode: "REPLACE", expectedOwnerVersion: 4 },
      actorId
    );

    expect(result.page.compositionMode).toBe("TEMPLATE");
    expect(transaction.pageWidget.deleteMany).toHaveBeenCalledWith({ where: { pageId } });
    expect(transaction.page.updateMany).toHaveBeenCalledWith({
      where: { id: pageId, version: 4 },
      data: expect.objectContaining({
        sourceTemplateId: templateId,
        sourceTemplateRevision: 8,
        compositionMode: "TEMPLATE"
      })
    });
  });

  it("allows an active Template with a different purpose while retaining the Page purpose", async () => {
    const { service, transaction } = createHarness();
    transaction.template.findUnique.mockResolvedValue({
      id: templateId,
      status: "ACTIVE",
      purpose: "ABOUT",
      revision: 8,
      sections: []
    });

    const result = await service.applyTemplate(
      pageId,
      { templateId, mode: "REPLACE", expectedOwnerVersion: 4 },
      actorId
    );

    expect(result.page.purpose).toBe("HOME");
    expect(result.appliedTemplateId).toBe(templateId);
  });

  it("rejects sections owned by another page and stale owner versions", async () => {
    const ownership = createHarness();
    ownership.transaction.pageWidget.findUnique.mockResolvedValue({
      ...ownership.section,
      pageId: "another_page"
    });
    await expect(
      ownership.service.update(
        pageId,
        sectionId,
        { contentAr: {}, contentEn: {}, expectedOwnerVersion: 4, expectedVersion: 2 },
        actorId
      )
    ).rejects.toBeInstanceOf(NotFoundException);

    const stale = createHarness();
    stale.transaction.page.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      stale.service.add(pageId, { blockDefinitionId: blockId, expectedOwnerVersion: 4 }, actorId)
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it("adds custom-code audit hashes only after a successful Section update", async () => {
    const { audit, service, validation } = createHarness();
    const auditMetadata = {
      customCodeFields: {
        "contentEn.html": { utf8Bytes: 12, sha256: "hash-en" }
      }
    };
    validation.validate.mockResolvedValue({
      contentAr: { version: 1, html: "", frameTitle: "" },
      contentEn: { version: 1, html: "<p>Hello</p>", frameTitle: "Custom" },
      config: {
        version: 1,
        css: "",
        javascript: "",
        javascriptEnabled: false,
        frame: { layout: "contained", minHeight: 160, fallbackHeight: 480, maxHeight: 2400 }
      },
      auditMetadata
    });

    const result = await service.update(
      pageId,
      sectionId,
      {
        contentAr: { version: 1, html: "", frameTitle: "" },
        contentEn: { version: 1, html: "<p>Hello</p>", frameTitle: "Custom" },
        expectedOwnerVersion: 4,
        expectedVersion: 2
      },
      actorId
    );

    expect(audit.write).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "page.section_update",
        metadata: { sectionId, expectedVersion: 4, ...auditMetadata }
      })
    );
    expect(result).not.toHaveProperty("auditMetadata");
    expect(result.section).not.toHaveProperty("auditMetadata");
  });

  it.each([
    [
      "add",
      (service: PageCompositionService) =>
        service.add(pageId, { blockDefinitionId: blockId, expectedOwnerVersion: 4 }, actorId)
    ],
    [
      "duplicate",
      (service: PageCompositionService) =>
        service.duplicate(
          pageId,
          sectionId,
          { expectedOwnerVersion: 4, expectedSectionVersion: 2 },
          actorId
        )
    ],
    [
      "restore",
      (service: PageCompositionService) =>
        service.setVisibility(
          pageId,
          sectionId,
          { visible: true, expectedOwnerVersion: 4, expectedSectionVersion: 2 },
          actorId
        )
    ],
    [
      "template append",
      (service: PageCompositionService) =>
        service.applyTemplate(
          pageId,
          { templateId, mode: "APPEND", expectedOwnerVersion: 4 },
          actorId
        )
    ],
    [
      "template replace",
      (service: PageCompositionService) =>
        service.applyTemplate(
          pageId,
          { templateId, mode: "REPLACE", expectedOwnerVersion: 4 },
          actorId
        )
    ]
  ] as const)(
    "rejects a fourth active custom-code Section after %s before owner commit",
    async (_label, operation) => {
      const { audit, service, transaction } = createHarness();
      transaction.pageWidget.count.mockImplementation(async ({ where }) =>
        "widgetDefinition" in where ? 4 : 1
      );

      await expect(operation(service)).rejects.toBeInstanceOf(BadRequestException);
      expect(transaction.page.updateMany).not.toHaveBeenCalled();
      expect(audit.write).not.toHaveBeenCalled();
    }
  );
});
