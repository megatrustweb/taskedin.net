import { BadRequestException, ConflictException } from "@nestjs/common";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { submitContact } from "./submit-contact.js";
const input = {
  fullName: "Example Visitor",
  email: "visitor@example.invalid",
  country: "EG",
  city: "Cairo",
  requestTypeId: "6ddd9319-5a89-49d6-a0c4-0774ec1001af",
  message: "طلب عرض توضيحي للمنتج في الشركة",
  idempotencyKey: "6ddd9319-5a89-49d6-a0c4-0774ec1001ad"
};
const receipt = { id: "saved", status: "NEW", odooSyncStatus: "PENDING" };
function fixture(key = "demo_request") {
  const tx = {
    $queryRaw: vi.fn().mockResolvedValue([{ now: new Date() }]),
    intakeRepeat: { findUnique: vi.fn().mockResolvedValue(null), create: vi.fn() },
    odooSettings: {
      findUniqueOrThrow: vi.fn().mockResolvedValue({
        enabled: true,
        dedupeMinutes: 5,
        repeatHours: 24,
        version: 1,
        routes: ["demo_request"],
        mapping: {
          phoneField: "mobile",
          includeCity: false,
          includeCountry: true,
          includeCompany: true
        }
      })
    },
    requestType: { findFirst: vi.fn().mockResolvedValue({ id: input.requestTypeId, key }) },
    mediaFile: { count: vi.fn().mockResolvedValue(0) },
    formSubmission: {
      findFirst: vi.fn().mockResolvedValue(null),
      update: vi.fn(),
      findUnique: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue(receipt)
    },
    odooSyncLog: { create: vi.fn().mockResolvedValue({ id: "log", version: 1 }) }
  };
  const db = { ...tx, $transaction: vi.fn((fn) => fn(tx)) };
  const queue = {
    enqueueSyncJob: vi.fn().mockResolvedValue({ queued: false, reason: "internal diagnostics" })
  };
  const mail = { notify: vi.fn() };
  const send = (dto: Parameters<typeof submitContact>[2] = input) =>
    submitContact(db as never, queue as never, dto, mail);
  return { db, queue, send, mail };
}
describe("contact delivery intent", () => {
  beforeEach(() => {
    vi.stubEnv("APP_ENV", "test");
    vi.stubEnv("ODOO_SYNC_ENABLED", "false");
    vi.stubEnv("ODOO_SIMULATION_ENABLED", "true");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });
  it("saves a policy snapshot and queues only its identity without exposing queue errors", async () => {
    const { db, queue, send } = fixture();
    await expect(send()).resolves.toEqual({ ...receipt, enqueue: { queued: false } });
    const data = db.odooSyncLog.create.mock.calls[0]![0].data;
    expect(data).toMatchObject({
      simulation: true,
      routeKey: "demo_request",
      mapping: { phoneField: "mobile" },
      retryAt: expect.any(Date)
    });
    expect(JSON.stringify(data)).not.toContain(input.email);
    expect(queue.enqueueSyncJob).toHaveBeenCalledWith({
      version: 1,
      syncLogId: "log",
      formSubmissionId: receipt.id,
      idempotencyKey: data.idempotencyKey,
      targetObject: "CRM_LEAD"
    });
  });
  it.each(["technical_support", "other", "sales_inquiry"])(
    "does not schedule excluded route %s",
    async (key) => {
      const { db, queue, send } = fixture(key);
      await send();
      expect(db.odooSyncLog.create.mock.calls[0]![0].data.simulation).toBe(false);
      expect(queue.enqueueSyncJob).not.toHaveBeenCalled();
    }
  );
  it("does not process a legacy submission with a disabled switch", async () => {
    const { db, queue, send } = fixture();
    vi.stubEnv("ODOO_SIMULATION_ENABLED", "false");
    await send({ ...input, idempotencyKey: undefined });
    expect(db.odooSettings.findUniqueOrThrow).toHaveBeenCalledOnce();
    expect(db.odooSettings.findUniqueOrThrow).toHaveBeenCalledWith({
      where: { id: "odoo" },
      select: { dedupeMinutes: true, repeatHours: true }
    });
    expect(queue.enqueueSyncJob).not.toHaveBeenCalled();
  });
  it("replays an identical request, ignoring renewed CAPTCHA, but rejects altered payloads", async () => {
    const { db, queue, send } = fixture();
    await send();
    const { payloadSnapshot } = db.odooSyncLog.create.mock.calls[0]![0].data;
    db.formSubmission.findUnique.mockResolvedValue({ ...receipt, odooLogs: [{ payloadSnapshot }] });
    await expect(send({ ...input, captchaToken: "renewed" })).resolves.toEqual({
      ...receipt,
      enqueue: { queued: false }
    });
    await expect(send({ ...input, phone: "123" })).rejects.toBeInstanceOf(ConflictException);
    expect(db.formSubmission.create).toHaveBeenCalledOnce();
    expect(queue.enqueueSyncJob).toHaveBeenCalledOnce();
  });
  it("rejects unknown attachments and malformed keys, and never publishes after log rollback", async () => {
    const { db, queue, send } = fixture();
    await expect(send({ ...input, attachmentMediaIds: ["missing"] })).rejects.toBeInstanceOf(
      BadRequestException
    );
    await expect(send({ ...input, idempotencyKey: "wrong" })).rejects.toBeInstanceOf(
      BadRequestException
    );
    db.odooSyncLog.create.mockRejectedValue(new Error("rollback"));
    await expect(send()).rejects.toThrow("rollback");
    expect(queue.enqueueSyncJob).not.toHaveBeenCalled();
  });
  it.each([
    { age: 299_999, mode: "SHORT" },
    { age: 300_000, mode: "REPEAT" }
  ])(
    "returns the prior receipt at age $age with mode $mode and no duplicate delivery",
    async ({ age, mode }) => {
      const { db, send, queue, mail } = fixture();
      const now = new Date("2026-12-18T15:00:00.000Z");
      db.$queryRaw.mockResolvedValue([{ now }]);
      db.formSubmission.findFirst.mockResolvedValue({
        ...receipt,
        createdAt: new Date(now.getTime() - age)
      });
      await expect(send()).resolves.toEqual({ ...receipt, enqueue: { queued: false } });
      expect(db.formSubmission.findFirst.mock.calls[0]![0].where).toEqual({
        dedupeHash: expect.stringMatching(/^[a-f0-9]{64}$/),
        odooTest: false,
        createdAt: { gt: new Date("2026-12-17T15:00:00.000Z") }
      });
      const event = db.intakeRepeat.create.mock.calls[0]![0].data;
      expect(event).toEqual({
        mode,
        formSubmissionId: receipt.id,
        createdAt: now,
        idempotencyKey: `contact-${input.idempotencyKey}`,
        fingerprint: expect.stringMatching(/^[0-9a-f]{64}$/)
      });
      if (mode === "SHORT") expect(db.formSubmission.update).not.toHaveBeenCalled();
      else
        expect(db.formSubmission.update.mock.calls[0]![0].data).toEqual({
          repeatCount: { increment: 1 },
          lastRepeatAt: now
        });
      db.intakeRepeat.findUnique.mockResolvedValue({ ...event, formSubmission: receipt });
      db.requestType.findFirst.mockResolvedValue(null);
      await expect(send()).resolves.toEqual({ ...receipt, enqueue: { queued: false } });
      await expect(send({ ...input, message: "Changed message" })).rejects.toBeInstanceOf(
        ConflictException
      );
      expect(db.intakeRepeat.create).toHaveBeenCalledOnce();
      expect(db.formSubmission.create).not.toHaveBeenCalled();
      expect(db.odooSyncLog.create).not.toHaveBeenCalled();
      expect(queue.enqueueSyncJob).not.toHaveBeenCalled();
      expect(mail.notify).not.toHaveBeenCalled();
    }
  );
  it("normalizes phone punctuation and email casing but separates routes and messages", async () => {
    const { db, send } = fixture();
    const phone = "+20 (10) 1234-5678";
    await send({ ...input, phone });
    await send({ ...input, phone: "+201012345678", email: input.email.toUpperCase() });
    await send({ ...input, phone, message: "A different message" });
    await send({ ...input, phone, requestTypeId: "6ddd9319-5a89-49d6-a0c4-0774ec1001ff" });
    const hashes = db.formSubmission.create.mock.calls.map(([args]) => args.data.dedupeHash);
    expect(hashes[0]).toBe(hashes[1]);
    expect(new Set(hashes).size).toBe(3);
  });
  it("disables cross-key lookup when both repeat windows are zero", async () => {
    const { db, send } = fixture();
    db.odooSettings.findUniqueOrThrow.mockResolvedValueOnce({ dedupeMinutes: 0, repeatHours: 0 });
    await send();
    expect(db.formSubmission.findFirst).not.toHaveBeenCalled();
    expect(db.formSubmission.create).toHaveBeenCalledOnce();
  });
});
