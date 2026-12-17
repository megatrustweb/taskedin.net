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
    odooSettings: {
      findUniqueOrThrow: vi.fn().mockResolvedValue({
        enabled: true,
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
      findUnique: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue(receipt)
    },
    odooSyncLog: { create: vi.fn().mockResolvedValue({ id: "log", version: 1 }) }
  };
  const db = { ...tx, $transaction: vi.fn((fn) => fn(tx)) };
  const queue = {
    enqueueSyncJob: vi.fn().mockResolvedValue({ queued: false, reason: "internal diagnostics" })
  };
  const send = (dto: Parameters<typeof submitContact>[2] = input) =>
    submitContact(db as never, queue as never, dto);
  return { db, queue, send };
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
    expect(db.odooSettings.findUniqueOrThrow).not.toHaveBeenCalled();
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
});
