import { BadRequestException, ConflictException, NotFoundException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";

import { TemplateCompositionService } from "./template-composition.service.js";

const templateId = "11111111-1111-4111-8111-111111111111";
const blockId = "22222222-2222-4222-8222-222222222222";
const firstSectionId = "33333333-3333-4333-8333-333333333333";
const secondSectionId = "44444444-4444-4444-8444-444444444444";
const actorId = "55555555-5555-4555-8555-555555555555";

function createHarness() {
  const template = { id: templateId, version: 4, revision: 7 };
  const firstSection = {
    id: firstSectionId,
    templateId,
    blockDefinitionId: blockId,
    contentAr: { title: "العنوان" },
    contentEn: { title: "Title" },
    config: { nested: { tone: "brand" } },
    ordering: 0,
    status: "ACTIVE",
    isRequired: false,
    version: 2,
    blockDefinition: { widgetDefinitionId: "renderer_1" }
  };
  const secondSection = {
    ...firstSection,
    id: secondSectionId,
    ordering: 1,
    version: 1
  };
  const transaction = {
    template: {
      findUnique: vi.fn().mockResolvedValue(template),
      updateMany: vi.fn().mockResolvedValue({ count: 1 })
    },
    blockDefinition: {
      findUnique: vi.fn().mockResolvedValue({
        id: blockId,
        status: "ACTIVE",
        defaultContentAr: { title: "الافتراضي" },
        defaultContentEn: { title: "Default" },
        defaultConfig: { presentation: { preset: "default" } }
      })
    },
    templateSection: {
      count: vi.fn().mockResolvedValue(2),
      findUnique: vi.fn().mockResolvedValue(firstSection),
      findMany: vi.fn().mockResolvedValue([firstSection, secondSection]),
      create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
        id: "section_created",
        version: 1,
        ...data
      })),
      update: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
        ...firstSection,
        ...data
      })),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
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
      contentAr: { title: "العنوان الجديد" },
      contentEn: { title: "New title" },
      config: { presentation: { preset: "default" } }
    })
  };
  const snapshots = {
    fromBlock: vi.fn().mockReturnValue({
      blockDefinitionId: blockId,
      contentAr: { title: "الافتراضي" },
      contentEn: { title: "Default" },
      config: { presentation: { preset: "default" } }
    }),
    fromTemplateSection: vi.fn().mockReturnValue({
      blockDefinitionId: blockId,
      contentAr: { title: "العنوان" },
      contentEn: { title: "Title" },
      config: { nested: { tone: "brand" } }
    })
  };
  const audit = { write: vi.fn().mockResolvedValue({ id: "audit_1" }) };
  const service = new TemplateCompositionService(
    prisma as unknown as ConstructorParameters<typeof TemplateCompositionService>[0],
    validation as unknown as ConstructorParameters<typeof TemplateCompositionService>[1],
    snapshots as unknown as ConstructorParameters<typeof TemplateCompositionService>[2],
    audit as unknown as ConstructorParameters<typeof TemplateCompositionService>[3]
  );
  return {
    audit,
    firstSection,
    prisma,
    service,
    snapshots,
    template,
    transaction,
    validation
  };
}

describe("TemplateCompositionService", () => {
  it("adds a copy of active Block defaults at the end", async () => {
    const { audit, service, snapshots, transaction } = createHarness();

    const result = await service.add(
      templateId,
      { blockDefinitionId: blockId, expectedOwnerVersion: 4 },
      actorId
    );

    expect(snapshots.fromBlock).toHaveBeenCalled();
    expect(transaction.templateSection.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        templateId,
        blockDefinitionId: blockId,
        contentEn: { title: "Default" },
        ordering: 2
      })
    });
    expectOwnerIncrement(transaction, 4);
    expect(result).toEqual(
      expect.objectContaining({ ownerVersion: 5, ownerRevision: 8, section: expect.any(Object) })
    );
    expect(audit.write).toHaveBeenCalledWith(
      expect.objectContaining({ action: "template.section_add" })
    );
  });

  it("rejects an inactive Block before creating a section", async () => {
    const { service, snapshots, transaction } = createHarness();
    snapshots.fromBlock.mockImplementation(() => {
      throw new BadRequestException("Only active Blocks can be added.");
    });

    await expect(
      service.add(templateId, { blockDefinitionId: blockId, expectedOwnerVersion: 4 }, actorId)
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(transaction.templateSection.create).not.toHaveBeenCalled();
  });

  it("updates owned content through shared validation without editing Block defaults", async () => {
    const { service, transaction, validation } = createHarness();
    const dto = {
      contentAr: { title: "العنوان الجديد" },
      contentEn: { title: "New title" },
      config: { presentation: { preset: "default" } },
      expectedOwnerVersion: 4,
      expectedVersion: 2
    };

    await service.update(templateId, firstSectionId, dto, actorId);

    expect(validation.validate).toHaveBeenCalledWith({
      rendererDefinitionId: "renderer_1",
      contentAr: dto.contentAr,
      contentEn: dto.contentEn,
      config: dto.config
    });
    expect(transaction.templateSection.updateMany).toHaveBeenCalledWith({
      where: { id: firstSectionId, templateId, version: 2 },
      data: expect.objectContaining({
        contentEn: { title: "New title" },
        version: { increment: 1 }
      })
    });
    expect(transaction).not.toHaveProperty("pageWidget");
  });

  it("duplicates directly after the source and restores dense ordering", async () => {
    const { service, transaction } = createHarness();

    await service.duplicate(
      templateId,
      firstSectionId,
      { expectedOwnerVersion: 4, expectedSectionVersion: 2 },
      actorId
    );

    expect(transaction.templateSection.updateMany).toHaveBeenCalledWith({
      where: { templateId },
      data: { ordering: { increment: 3 } }
    });
    expect(transaction.templateSection.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ ordering: 1 })
    });
    expect(transaction.templateSection.update).toHaveBeenCalledWith({
      where: { id: secondSectionId },
      data: { ordering: 2 }
    });
  });

  it("rejects reorder payloads that are not a dense complete permutation", async () => {
    const { service, transaction } = createHarness();

    await expect(
      service.reorder(
        templateId,
        {
          sections: [{ id: firstSectionId, ordering: 1 }],
          expectedOwnerVersion: 4
        },
        actorId
      )
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(transaction.templateSection.updateMany).not.toHaveBeenCalled();
  });

  it("reorders a complete permutation through collision-safe temporary positions", async () => {
    const { service, transaction } = createHarness();

    await service.reorder(
      templateId,
      {
        sections: [
          { id: firstSectionId, ordering: 1 },
          { id: secondSectionId, ordering: 0 }
        ],
        expectedOwnerVersion: 4
      },
      actorId
    );

    expect(transaction.templateSection.updateMany).toHaveBeenCalledWith({
      where: { templateId },
      data: { ordering: { increment: 3 } }
    });
    expect(transaction.templateSection.update).toHaveBeenCalledTimes(2);
  });

  it.each([
    [false, "ARCHIVED", "template.section_hide"],
    [true, "ACTIVE", "template.section_restore"]
  ] as const)("sets visibility %s as %s", async (visible, status, action) => {
    const { audit, service, transaction } = createHarness();

    await service.setVisibility(
      templateId,
      firstSectionId,
      { visible, expectedOwnerVersion: 4, expectedSectionVersion: 2 },
      actorId
    );

    expect(transaction.templateSection.updateMany).toHaveBeenCalledWith({
      where: { id: firstSectionId, templateId, version: 2 },
      data: { status, updatedById: actorId, version: { increment: 1 } }
    });
    expect(audit.write).toHaveBeenCalledWith(expect.objectContaining({ action }));
  });

  it("deletes only the owned section and compacts the remaining order", async () => {
    const { service, transaction } = createHarness();

    await service.remove(
      templateId,
      firstSectionId,
      { expectedOwnerVersion: 4, expectedSectionVersion: 2 },
      actorId
    );

    expect(transaction.templateSection.deleteMany).toHaveBeenCalledWith({
      where: { id: firstSectionId, templateId, version: 2 }
    });
    expect(transaction).not.toHaveProperty("pageWidget");
    expectOwnerIncrement(transaction, 4);
  });

  it("rejects section ownership mismatches", async () => {
    const { firstSection, service, transaction } = createHarness();
    transaction.templateSection.findUnique.mockResolvedValue({
      ...firstSection,
      templateId: "another_template"
    });

    await expect(
      service.setVisibility(
        templateId,
        firstSectionId,
        { visible: false, expectedOwnerVersion: 4, expectedSectionVersion: 2 },
        actorId
      )
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it("rolls back stale owner and section versions as composition conflicts", async () => {
    const owner = createHarness();
    owner.transaction.template.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      owner.service.add(
        templateId,
        { blockDefinitionId: blockId, expectedOwnerVersion: 4 },
        actorId
      )
    ).rejects.toBeInstanceOf(ConflictException);

    const section = createHarness();
    section.transaction.templateSection.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      section.service.setVisibility(
        templateId,
        firstSectionId,
        { visible: false, expectedOwnerVersion: 4, expectedSectionVersion: 2 },
        actorId
      )
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it("adds custom-code audit hashes only after a successful Section update", async () => {
    const { audit, service, validation } = createHarness();
    const auditMetadata = {
      customCodeFields: {
        "config.javascript": { utf8Bytes: 17, sha256: "hash-js" }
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

    const result = await service.update(
      templateId,
      firstSectionId,
      {
        contentAr: { version: 1, html: "", frameTitle: "" },
        contentEn: { version: 1, html: "", frameTitle: "" },
        expectedOwnerVersion: 4,
        expectedVersion: 2
      },
      actorId
    );

    expect(audit.write).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "template.section_update",
        metadata: { sectionId: firstSectionId, expectedSectionVersion: 2, ...auditMetadata }
      })
    );
    expect(result).not.toHaveProperty("auditMetadata");
  });

  it.each([
    [
      "add",
      (service: TemplateCompositionService) =>
        service.add(templateId, { blockDefinitionId: blockId, expectedOwnerVersion: 4 }, actorId)
    ],
    [
      "duplicate",
      (service: TemplateCompositionService) =>
        service.duplicate(
          templateId,
          firstSectionId,
          { expectedOwnerVersion: 4, expectedSectionVersion: 2 },
          actorId
        )
    ],
    [
      "restore",
      (service: TemplateCompositionService) =>
        service.setVisibility(
          templateId,
          firstSectionId,
          { visible: true, expectedOwnerVersion: 4, expectedSectionVersion: 2 },
          actorId
        )
    ]
  ] as const)(
    "rejects a fourth active custom-code Section after %s before owner commit",
    async (_label, operation) => {
      const { audit, service, transaction } = createHarness();
      transaction.templateSection.count.mockImplementation(async ({ where }) =>
        "blockDefinition" in where ? 4 : 2
      );

      await expect(operation(service)).rejects.toBeInstanceOf(BadRequestException);
      expect(transaction.template.updateMany).not.toHaveBeenCalled();
      expect(audit.write).not.toHaveBeenCalled();
    }
  );
});

function expectOwnerIncrement(
  transaction: ReturnType<typeof createHarness>["transaction"],
  expectedVersion: number
) {
  expect(transaction.template.updateMany).toHaveBeenCalledWith({
    where: { id: templateId, version: expectedVersion },
    data: expect.objectContaining({
      revision: { increment: 1 },
      version: { increment: 1 }
    })
  });
}
