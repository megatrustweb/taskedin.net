import "reflect-metadata";
import { BadRequestException, ConflictException, NotFoundException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import { PERMISSIONS_KEY } from "../common/decorators/permissions.decorator.js";
import { strictValidationPipe } from "../common/validation/strict-validation-pipe.js";
import { QuoteListDto, QuotesController, QuoteStageDto } from "./quotes.controller.js";
import { QuotesService } from "./quotes.service.js";

const snapshot = {
  nameAr: "أساسي",
  nameEn: "Basic",
  key: "basic",
  teamSize: 12,
  modules: [{ id: "tasks", nameAr: "المهام", nameEn: "Tasks" }],
  message: "Team quote",
  fingerprint: "internal"
};
const row = {
  id: "quote",
  _count: { odooLogs: 1 },
  pricingPlanId: "plan",
  quoteStatus: "NEW",
  quoteVersion: 1,
  quoteSnapshot: snapshot
};
function fixture() {
  const tx = {
    formSubmission: {
      count: vi.fn().mockResolvedValue(24),
      findMany: vi.fn().mockResolvedValue([row]),
      findFirst: vi.fn().mockResolvedValue(row),
      findUnique: vi.fn().mockResolvedValue({ quoteStatus: "NEW" }),
      updateMany: vi.fn().mockResolvedValue({ count: 1 })
    },
    pricingPlan: {
      findMany: vi.fn().mockResolvedValue([{ id: "plan", nameEn: "Basic", nameAr: "أساسي" }])
    }
  };
  const db = {
    ...tx,
    $transaction: vi.fn((input) => (typeof input === "function" ? input(tx) : Promise.all(input)))
  };
  const audit = { write: vi.fn() };
  return { tx, audit, service: new QuotesService(db as never, audit as never) };
}

describe("Quote requests", () => {
  it("restricts routes to authorized form readers and writers", () => {
    const { list, detail, update } = QuotesController.prototype;
    for (const route of [list, detail])
      expect(Reflect.getMetadata(PERMISSIONS_KEY, route)).toEqual(["quotes.read"]);
    expect(Reflect.getMetadata(PERMISSIONS_KEY, update)).toEqual(["quotes.write"]);
  });

  it.each([
    { stage: "WON", version: 0 },
    { stage: "IN_REVIEW", version: 2147483648 },
    { stage: "IN_REVIEW", version: 2.5 },
    { stage: "UNKNOWN", version: 1 },
    { stage: "WON" },
    { stage: "WON", version: 1, actorId: "untrusted" }
  ])("requires a valid stage and bounded version %j", async (body) => {
    await expect(
      strictValidationPipe(QuoteStageDto).transform(body, { type: "body" })
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("filters and pages only quote submissions, keeping customer notes and fingerprint out of the list", async () => {
    const { tx, service } = fixture();
    const result = await service.list({
      ...new QuoteListDto(),
      page: 2,
      search: "  Example  ",
      plan: "plan"
    });
    const { where, skip, take, orderBy } = tx.formSubmission.findMany.mock.calls[0]![0];
    expect(where).toMatchObject({ quoteStatus: { not: null }, pricingPlanId: "plan" });
    expect(where.OR).toContainEqual({ email: { contains: "Example", mode: "insensitive" } });
    expect(tx.formSubmission.count).toHaveBeenCalledWith({ where });
    expect({ skip, take, orderBy }).toEqual({
      skip: 10,
      take: 10,
      orderBy: [{ createdAt: "desc" }, { id: "asc" }]
    });
    expect(result.pagination).toEqual({
      page: 2,
      pageSize: 10,
      totalItems: 24,
      totalPages: 3,
      hasPreviousPage: true,
      hasNextPage: true
    });
    expect(result.items[0]?.quoteSnapshot).toEqual({
      nameAr: "أساسي",
      nameEn: "Basic",
      teamSize: 12
    });
    expect(tx.pricingPlan.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          OR: [{ status: "PUBLISHED", pricingType: "REQUEST_QUOTE" }, { quotes: { some: {} } }]
        }
      })
    );
  });

  it("supports a stage filter and tolerant handling of a missing historic snapshot", async () => {
    const { tx, service } = fixture();
    tx.formSubmission.findMany.mockResolvedValue([
      { ...row, quoteStatus: "LOST", quoteSnapshot: null }
    ]);
    const result = await service.list({ ...new QuoteListDto(), stage: "LOST" });
    expect(tx.formSubmission.findMany.mock.calls[0]![0].where.quoteStatus).toBe("LOST");
    expect(result.items[0]?.quoteSnapshot).toBeNull();
  });

  it("exposes the original modules in detail but keeps the replay fingerprint private", async () => {
    const { tx, service } = fixture();
    const quote = await service.detail("quote");
    expect(quote.odooSimulation).toBe(true);
    expect(quote).not.toHaveProperty("_count");
    expect(quote.quoteSnapshot).toEqual({
      nameAr: "أساسي",
      nameEn: "Basic",
      teamSize: 12,
      modules: snapshot.modules,
      message: "Team quote"
    });
    expect(tx.formSubmission.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "quote", quoteStatus: { not: null } }
      })
    );
    tx.formSubmission.findFirst.mockResolvedValue(null);
    await expect(service.detail("non-quote")).rejects.toBeInstanceOf(NotFoundException);
  });

  it.each([
    ["NEW", "IN_REVIEW", "IN_PROGRESS"],
    ["IN_REVIEW", "CONTACTED", "IN_PROGRESS"],
    ["CONTACTED", "QUOTATION_SENT", "IN_PROGRESS"],
    ["QUOTATION_SENT", "WON", "RESOLVED"],
    ["NEW", "LOST", "RESOLVED"],
    ["WON", "IN_REVIEW", "IN_PROGRESS"],
    ["LOST", "IN_REVIEW", "IN_PROGRESS"]
  ] as const)(
    "checks the original stage and version, then audits %s to %s",
    async (before, stage, status) => {
      const { tx, audit, service } = fixture();
      tx.formSubmission.findUnique.mockResolvedValue({ quoteStatus: before });
      tx.formSubmission.findFirst.mockResolvedValue({
        ...row,
        quoteStatus: stage,
        quoteVersion: 4
      });
      const result = await service.update("quote", { stage, version: 3 }, "staff");
      expect(tx.formSubmission.updateMany).toHaveBeenCalledWith({
        where: { id: "quote", quoteStatus: before, quoteVersion: 3 },
        data: { quoteStatus: stage, quoteVersion: { increment: 1 }, status }
      });
      expect(audit.write).toHaveBeenCalledWith(
        {
          action: "pricing_quote.status_update",
          entityType: "FormSubmission",
          entityId: "quote",
          actorId: "staff",
          metadata: { before, after: stage }
        },
        tx
      );
      expect(result).toMatchObject({ quoteStatus: stage, quoteVersion: 4 });
    }
  );

  it("blocks skipping stages or editing unrelated service requests", async () => {
    const { tx, audit, service } = fixture();
    await expect(
      service.update("quote", { stage: "WON", version: 1 }, "staff")
    ).rejects.toBeInstanceOf(ConflictException);
    for (const missing of [null, { quoteStatus: null }]) {
      tx.formSubmission.findUnique.mockResolvedValue(missing);
      await expect(
        service.update("unrelated", { stage: "IN_REVIEW", version: 1 }, "staff")
      ).rejects.toBeInstanceOf(NotFoundException);
    }
    expect(tx.formSubmission.updateMany).not.toHaveBeenCalled();
    expect(audit.write).not.toHaveBeenCalled();
  });

  it("rejects stale updates before recording any successful change", async () => {
    const { tx, audit, service } = fixture();
    tx.formSubmission.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      service.update("quote", { stage: "IN_REVIEW", version: 1 }, "staff")
    ).rejects.toBeInstanceOf(ConflictException);
    expect(audit.write).not.toHaveBeenCalled();
    expect(tx.formSubmission.findFirst).not.toHaveBeenCalled();
  });
});
