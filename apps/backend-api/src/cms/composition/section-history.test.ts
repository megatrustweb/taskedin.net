import "reflect-metadata";
import { BadRequestException, ConflictException, RequestMethod } from "@nestjs/common";
import { METHOD_METADATA, PATH_METADATA } from "@nestjs/common/constants.js";
import { Prisma } from "@taskedin/database/client";
import { describe, expect, it, vi } from "vitest";

import { classifyPublicMutation } from "../../common/cache/public-content-mutation.js";
import { PERMISSIONS_KEY } from "../../common/decorators/permissions.decorator.js";
import { strictValidationPipe } from "../../common/validation/strict-validation-pipe.js";
import { PagesController } from "../pages/pages.controller.js";
import { TemplatesController } from "../templates/templates.controller.js";
import { SectionHistoryDto } from "./dto/section-history.dto.js";
import { applySectionHistory } from "./section-history.js";

const ownerId = "11111111-1111-4111-8111-111111111111";
const id = "22222222-2222-4222-8222-222222222222";
const secondId = "33333333-3333-4333-8333-333333333333";
const snapshot = {
  blockDefinitionId: "44444444-4444-4444-8444-444444444444",
  contentAr: { html: "<p>عربي</p>" },
  contentEn: { html: "<p>English</p>" },
  config: null,
  status: "DRAFT" as const
};
const removal = { id, expectedSectionVersion: 3 };
const body = { expectedOwnerVersion: 8, sections: [snapshot], removed: [removal] };
const pipe = strictValidationPipe(SectionHistoryDto);
const validate = (value: unknown) => pipe.transform(value, { type: "body" });

describe("section history HTTP contract", () => {
  it.each([
    [PagesController.prototype.restoreSectionHistory, "page_builder.write"],
    [TemplatesController.prototype.restoreSectionHistory, "templates.write"]
  ] as const)("uses guarded POST handlers", (handler, permission) => {
    expect(Reflect.getMetadata(METHOD_METADATA, handler)).toBe(RequestMethod.POST);
    expect(Reflect.getMetadata(PATH_METADATA, handler)).toBe(":id/sections/history");
    expect(Reflect.getMetadata(PERMISSIONS_KEY, handler)).toEqual([permission]);
  });

  it("invalidates Page content while keeping Template changes local", () => {
    expect(
      classifyPublicMutation("POST", `/api/v1/cms/pages/${ownerId}/sections/history`)
    ).toMatchObject({ scope: "pages", routesChanged: false });
    expect(
      classifyPublicMutation("POST", `/api/v1/cms/templates/${ownerId}/sections/history`)
    ).toBeNull();
  });

  it("permits an empty final composition, two locales and an optional Template flag", async () => {
    await expect(validate({ ...body, sections: [] })).resolves.toBeInstanceOf(SectionHistoryDto);
    const sections = [{ id: secondId }, { ...snapshot, isRequired: true }];
    await expect(validate({ ...body, sections })).resolves.toMatchObject({ sections });
  });

  it.each([
    { expectedOwnerVersion: 0 },
    { expectedOwnerVersion: "2" },
    { sections: [{ id, contentAr: {} }] },
    { sections: [{ id, ...snapshot }] },
    { sections: [{ ...snapshot, config: undefined }] },
    { sections: [{ ...snapshot, contentEn: [] }] },
    { sections: [{ ...snapshot, status: "PUBLISHED" }] },
    { sections: [{ ...snapshot, sourceTemplateId: ownerId }] },
    { sections: [{ ...snapshot, isRequired: null }] },
    { sections: Array.from({ length: 201 }, () => ({ id })) },
    { removed: undefined },
    { removed: [{ id }] },
    { removed: [{ ...removal, expectedSectionVersion: -1 }] },
    { removed: [{ ...removal, force: true }] },
    { removed: Array.from({ length: 201 }, () => removal) },
    { mode: "TEMPLATE" }
  ])("rejects malformed input %#", async (override) => {
    await expect(validate({ ...body, ...override })).rejects.toBeInstanceOf(BadRequestException);
  });
});

function harness() {
  const tx = {
    page: { updateManyAndReturn: vi.fn().mockResolvedValue([{ id: ownerId, version: 9 }]) },
    pageWidget: {
      deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
      update: vi.fn(),
      count: vi.fn().mockResolvedValue(0),
      createManyAndReturn: vi.fn().mockResolvedValue([{ id: secondId, version: 1, ordering: 0 }])
    },
    blockDefinition: {
      findMany: vi.fn().mockResolvedValue([
        {
          id: snapshot.blockDefinitionId,
          styleKey: "default",
          widgetDefinitionId: "renderer",
          widgetDefinition: { key: "blog_post_content" }
        }
      ])
    },
    $queryRaw: vi.fn().mockResolvedValue([{ id, version: 3, ordering: 0 }])
  };
  const services = {
    prisma: {
      $transaction: vi.fn(async (work: (client: typeof tx) => Promise<unknown>) => work(tx))
    },
    validation: {
      validate: vi.fn().mockResolvedValue({ contentAr: {}, contentEn: {}, config: {} })
    },
    audit: { write: vi.fn() }
  };
  const replay = (dto: SectionHistoryDto) =>
    applySectionHistory(services as never, { ownerType: "page", ownerId }, dto, "actor");
  return { tx, services, replay };
}

describe("applying a structural change", () => {
  it("writes only normalized snapshot fields and commits one source-free audit with the owner", async () => {
    const { replay, services, tx } = harness();
    await expect(replay(body)).resolves.toEqual({
      page: { id: ownerId, version: 9 },
      sections: [{ id: secondId, ordering: 0, version: 1 }]
    });
    expect(services.prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(tx.page.updateManyAndReturn).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: ownerId, version: 8 },
        data: { compositionMode: "CUSTOM", version: { increment: 1 }, updatedById: "actor" }
      })
    );
    expect(services.validation.validate).toHaveBeenCalledWith(
      expect.objectContaining({ rendererDefinitionId: "renderer" }),
      tx
    );
    expect(tx.pageWidget.createManyAndReturn.mock.calls[0]?.[0].data).toEqual([
      {
        blockDefinitionId: snapshot.blockDefinitionId,
        pageId: ownerId,
        widgetDefinitionId: "renderer",
        status: "DRAFT",
        contentAr: {},
        contentEn: {},
        config: {},
        ordering: 0,
        createdById: "actor",
        updatedById: "actor"
      }
    ]);
    expect(services.audit.write).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "page.sections_history",
        metadata: {
          expectedOwnerVersion: 8,
          restoredIds: [secondId],
          removedIds: [id],
          orderedIds: [secondId]
        }
      }),
      tx
    );
  });

  it.each([
    { sections: [], removed: [] },
    { sections: [{ id }, { id }], removed: [] },
    { sections: [{ id: secondId }], removed: [] },
    { sections: [{ id }], removed: [removal] },
    { sections: [], removed: [removal, removal] },
    { sections: [{ id }], removed: [] },
    { sections: [{ ...snapshot, isRequired: true }], removed: [removal] }
  ])("refuses incomplete, unchanged or cross-owner edits %#", async (change) => {
    const { replay, tx, services } = harness();
    await expect(replay({ ...body, ...change })).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.pageWidget.deleteMany).not.toHaveBeenCalled();
    expect(services.audit.write).not.toHaveBeenCalled();
  });

  it("rejects stale owner and removal versions before changing sections", async () => {
    const { replay, tx } = harness();
    tx.page.updateManyAndReturn.mockResolvedValueOnce([]);
    await expect(replay(body)).rejects.toBeInstanceOf(ConflictException);
    expect(tx.$queryRaw).not.toHaveBeenCalled();
    await expect(
      replay({ ...body, removed: [{ id, expectedSectionVersion: 2 }] })
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.pageWidget.deleteMany).not.toHaveBeenCalled();
  });

  it("reports an in-progress concurrent edit as a conflict without deleting anything", async () => {
    const { replay, tx } = harness();
    tx.$queryRaw.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError("Locked", {
        code: "P2010",
        meta: { code: "55P03" },
        clientVersion: Prisma.prismaVersion.client
      })
    );
    await expect(replay(body)).rejects.toMatchObject({
      response: { code: "COMPOSITION_CONFLICT", expectedVersion: 8 }
    });
    expect(tx.pageWidget.deleteMany).not.toHaveBeenCalled();
  });

  it("rejects unavailable Blocks, mismatched styles and excess active custom-code instances", async () => {
    const { replay, tx, services } = harness();
    tx.blockDefinition.findMany.mockResolvedValueOnce([]);
    await expect(replay(body)).rejects.toBeInstanceOf(BadRequestException);
    services.validation.validate.mockResolvedValueOnce({
      config: { presentation: { preset: "other" } }
    });
    await expect(replay(body)).rejects.toBeInstanceOf(BadRequestException);
    tx.pageWidget.count.mockResolvedValueOnce(4);
    await expect(replay(body)).rejects.toMatchObject({
      response: { code: "CUSTOM_CODE_INSTANCE_LIMIT" }
    });
    expect(services.audit.write).not.toHaveBeenCalled();
  });
});
