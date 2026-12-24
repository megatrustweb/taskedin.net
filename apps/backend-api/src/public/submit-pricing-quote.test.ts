import { BadRequestException, ConflictException } from "@nestjs/common";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { strictValidationPipe } from "../common/validation/strict-validation-pipe.js";
import { PublicServiceRequestDto } from "./dto/public.dto.js";
import { submitPricingQuote } from "./submit-pricing-quote.js";

const input = {
  fullName: "Example User",
  companyName: "Example Team",
  email: "team@example.test",
  phone: "+20 (10) 1234-5678",
  country: "EG",
  pricingPlanId: "plan-basic",
  teamSize: 12,
  pricingModuleIds: ["tasks", "time"],
  message: "  التكلفة السنوية  ",
  idempotencyKey: "42dde36f-bd86-4841-a731-188464e766fc"
};
const idempotencyKey = `pricing-quote-${input.idempotencyKey}`;
const modules = [
  { id: "tasks", nameAr: "المهام", nameEn: "Tasks" },
  { id: "time", nameAr: "الوقت", nameEn: "Time" }
];
const plan = {
  id: input.pricingPlanId,
  key: "basic",
  nameAr: "أساسي",
  nameEn: "Basic",
  quoteRequestTypeId: null,
  modules: modules.map((pricingModule) => ({ pricingModule }))
};

function fixture() {
  const tx = {
    $queryRaw: vi.fn().mockResolvedValue([{ now: new Date() }]),
    intakeRepeat: { findUnique: vi.fn().mockResolvedValue(null), create: vi.fn() },
    pricingPlan: { findFirst: vi.fn().mockResolvedValue(plan) },
    requestType: { findFirst: vi.fn().mockResolvedValue({ id: "route" }) },
    formSubmission: {
      findFirst: vi.fn().mockResolvedValue(null),
      update: vi.fn(),
      create: vi.fn().mockResolvedValue({ id: "created" }),
      findUnique: vi.fn().mockResolvedValue(null)
    },
    odooSettings: {
      findUniqueOrThrow: vi.fn().mockResolvedValue({
        version: 1,
        enabled: true,
        dedupeMinutes: 5,
        repeatHours: 24,
        routes: ["pricing_quote"],
        mapping: {
          phoneField: "phone",
          includeCompany: true,
          includeCountry: true,
          includeCity: true
        }
      })
    },
    odooSyncLog: { create: vi.fn().mockResolvedValue({ id: "log", version: 1 }) }
  };
  const db = { ...tx, $transaction: vi.fn((fn) => fn(tx)) };
  const queue = { enqueueSyncJob: vi.fn().mockResolvedValue({ queued: true }) };
  const submit = (dto: PublicServiceRequestDto = input) =>
    submitPricingQuote(db as never, queue as never, dto);
  return { db, queue, submit };
}

describe("Public quote submissions", () => {
  beforeEach(() => {
    vi.stubEnv("APP_ENV", "test");
    vi.stubEnv("ODOO_SIMULATION_ENABLED", "true");
    vi.stubEnv("ODOO_SYNC_ENABLED", "false");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });
  it("binds a validated request to the live plan and captures the selected bilingual snapshot", async () => {
    const { db, queue, submit } = fixture();
    const payload = await strictValidationPipe(PublicServiceRequestDto).transform(input, {
      type: "body"
    });
    await expect(submit(payload)).resolves.toEqual({ id: "created" });
    expect(db.pricingPlan.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "plan-basic", pricingType: "REQUEST_QUOTE", status: "PUBLISHED" },
        select: expect.objectContaining({
          modules: expect.objectContaining({
            where: { pricingModuleId: { in: input.pricingModuleIds } }
          })
        })
      })
    );
    expect(db.requestType.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { key: "pricing_quote", isActive: true } })
    );
    const { data } = db.formSubmission.create.mock.calls[0]![0];
    expect(data).toMatchObject({
      idempotencyKey,
      quoteStatus: "NEW",
      pricingPlanId: "plan-basic",
      requestTypeId: "route",
      quoteSnapshot: {
        key: "basic",
        nameAr: "أساسي",
        nameEn: "Basic",
        modules,
        teamSize: 12,
        message: "التكلفة السنوية",
        fingerprint: expect.stringMatching(/^[a-f0-9]{64}$/)
      }
    });
    expect(data.message).toContain("Basic");
    expect(data.message).toContain("Tasks");
    expect(data.message).toContain("التكلفة السنوية");
    const log = db.odooSyncLog.create.mock.calls[0]![0].data;
    expect(log).toMatchObject({
      idempotencyKey,
      formSubmissionId: "created",
      status: "PENDING",
      payloadSnapshot: {
        pricingPlanId: "plan-basic",
        requestTypeId: "route",
        teamSize: 12,
        moduleIds: ["tasks", "time"]
      }
    });
    expect(JSON.stringify(log)).not.toContain(input.email);
    expect(queue.enqueueSyncJob).toHaveBeenCalledWith({
      formSubmissionId: "created",
      idempotencyKey,
      syncLogId: "log",
      version: 1,
      targetObject: log.targetObject
    });
  });

  it("accepts an active server-configured request type and optional modules", async () => {
    const { db, submit } = fixture();
    db.pricingPlan.findFirst.mockResolvedValue({
      ...plan,
      quoteRequestTypeId: "custom",
      modules: []
    });
    await submit({ ...input, pricingModuleIds: undefined, message: undefined });
    expect(db.requestType.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "custom", isActive: true } })
    );
    expect(db.formSubmission.create.mock.calls[0]![0].data.quoteSnapshot).toMatchObject({
      modules: [],
      message: ""
    });
  });

  it.each([
    { teamSize: 0 },
    { teamSize: 1.5 },
    { companyName: " " },
    { phone: "abc" },
    { country: "ZZ" },
    { pricingModuleIds: ["tasks", "tasks"] },
    { idempotencyKey: "not-a-uuid" },
    { requestTypeId: "custom" },
    { attachmentMediaIds: ["unrelated"] },
    { city: "unrelated" }
  ])("rejects invalid data or client-supplied routing %j", async (fields) => {
    const { submit, db, queue } = fixture();
    await expect(submit({ ...input, ...fields })).rejects.toBeInstanceOf(BadRequestException);
    expect(db.$transaction).not.toHaveBeenCalled();
    expect(queue.enqueueSyncJob).not.toHaveBeenCalled();
  });

  it.each(["unpublished", "unavailable module", "inactive route"])(
    "rejects %s before saving",
    async (failure) => {
      const { db, submit, queue } = fixture();
      if (failure === "unpublished") db.pricingPlan.findFirst.mockResolvedValue(null);
      if (failure === "unavailable module")
        db.pricingPlan.findFirst.mockResolvedValue({ ...plan, modules: plan.modules.slice(1) });
      if (failure === "inactive route") db.requestType.findFirst.mockResolvedValue(null);
      await expect(submit()).rejects.toBeInstanceOf(BadRequestException);
      expect(db.formSubmission.create).not.toHaveBeenCalled();
      expect(db.odooSyncLog.create).not.toHaveBeenCalled();
      expect(queue.enqueueSyncJob).not.toHaveBeenCalled();
    }
  );

  it("replays an identical key after plan archival even when module order changes, and rejects mismatched content", async () => {
    const { db, queue, submit } = fixture();
    await submit();
    const { quoteSnapshot } = db.formSubmission.create.mock.calls[0]![0].data;
    db.pricingPlan.findFirst.mockResolvedValue(null);
    db.formSubmission.findUnique.mockResolvedValue({ id: "created", quoteSnapshot });
    await expect(submit({ ...input, pricingModuleIds: ["time", "tasks"] })).resolves.toEqual({
      id: "created"
    });
    await expect(submit({ ...input, teamSize: 30 })).rejects.toBeInstanceOf(ConflictException);
    await expect(submit({ ...input, email: "other@example.test" })).rejects.toBeInstanceOf(
      ConflictException
    );
    expect(db.formSubmission.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { idempotencyKey } })
    );
    expect(db.pricingPlan.findFirst).toHaveBeenCalledOnce();
    expect(db.formSubmission.create).toHaveBeenCalledOnce();
    expect(db.odooSyncLog.create).toHaveBeenCalledOnce();
    expect(queue.enqueueSyncJob).toHaveBeenCalledOnce();
  });

  it("reconciles simultaneous submissions after a unique key conflict", async () => {
    const { db, submit, queue } = fixture();
    await submit();
    const { quoteSnapshot } = db.formSubmission.create.mock.calls[0]![0].data;
    db.formSubmission.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: "created", quoteSnapshot });
    db.formSubmission.create.mockRejectedValueOnce({ code: "P2002" });
    await expect(submit()).resolves.toEqual({ id: "created" });
    expect(db.formSubmission.create).toHaveBeenCalledTimes(2);
    expect(db.odooSyncLog.create).toHaveBeenCalledOnce();
    expect(queue.enqueueSyncJob).toHaveBeenCalledOnce();
  });

  it("does not leak the identifier of a conflicting request with a missing fingerprint", async () => {
    const { db, queue, submit } = fixture();
    db.formSubmission.findUnique.mockResolvedValue({ id: "other", quoteSnapshot: null });
    await expect(submit()).rejects.toBeInstanceOf(ConflictException);
    expect(db.$transaction).not.toHaveBeenCalled();
    expect(queue.enqueueSyncJob).not.toHaveBeenCalled();
  });

  it("never enqueues delivery when the transactional log write fails", async () => {
    const { db, queue, submit } = fixture();
    db.odooSyncLog.create.mockRejectedValue(new Error("log failed"));
    await expect(submit()).rejects.toThrow(/log failed/);
    expect(queue.enqueueSyncJob).not.toHaveBeenCalled();
  });
  it("coalesces reordered modules under another key and distinguishes plan or selection changes", async () => {
    const { db, submit, queue } = fixture();
    await submit();
    db.formSubmission.findFirst.mockResolvedValueOnce({ id: "created", createdAt: new Date() });
    const other = "3f608834-f1b5-4cd4-8aff-189631a7f450";
    await expect(
      submit({ ...input, idempotencyKey: other, pricingModuleIds: ["time", "tasks"] })
    ).resolves.toEqual({ id: "created" });
    expect(db.formSubmission.create).toHaveBeenCalledOnce();
    expect(db.odooSyncLog.create).toHaveBeenCalledOnce();
    expect(queue.enqueueSyncJob).toHaveBeenCalledOnce();
    expect(db.intakeRepeat.create.mock.calls[0]![0].data).toMatchObject({
      mode: "SHORT",
      formSubmissionId: "created",
      idempotencyKey: `pricing-quote-${other}`
    });
    db.pricingPlan.findFirst.mockResolvedValueOnce({ ...plan, id: "plan-advanced" });
    await submit({ ...input, pricingPlanId: "plan-advanced" });
    db.pricingPlan.findFirst.mockResolvedValueOnce({ ...plan, modules: plan.modules.slice(0, 1) });
    await submit({ ...input, pricingModuleIds: ["tasks"] });
    const hashes = db.formSubmission.findFirst.mock.calls.map(([args]) => args.where.dedupeHash);
    expect(hashes[0]).toBe(hashes[1]);
    expect(new Set(hashes).size).toBe(3);
  });
});
