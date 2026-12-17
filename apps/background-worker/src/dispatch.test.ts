import type { PrismaClient } from "@taskedin/database/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { dispatchDueOdooJobs, pollDeliveries } from "./dispatch.js";

const env = { APP_ENV: "test", ODOO_SIMULATION_ENABLED: "true" };
const row = {
  id: "22222222-2222-4222-8222-222222222222",
  formSubmissionId: "11111111-1111-4111-8111-111111111111",
  idempotencyKey: "fixture-reference",
  version: 12,
  targetObject: "CRM_LEAD" as const
};

function fixture() {
  const db = {
    odooSettings: {
      findUnique: vi.fn().mockResolvedValue({ enabled: true, routes: ["pricing_quote"] })
    },
    odooSyncLog: {
      findMany: vi.fn().mockResolvedValue([]),
      updateMany: vi.fn().mockResolvedValue({ count: 1 })
    },
    formSubmission: { update: vi.fn() },
    auditLog: { create: vi.fn() }
  };
  const transaction = vi.fn((block: (tx: typeof db) => Promise<unknown>) => block(db));
  const prisma = { ...db, $transaction: transaction } as unknown as PrismaClient;
  const queue = { add: vi.fn() };
  const now = new Date("2026-01-01T00:00:00Z");
  vi.useFakeTimers({ now });
  const dispatch = () => dispatchDueOdooJobs({ env, prisma, queue });
  return { now, db, queue, dispatch };
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("delivery recovery", () => {
  it("enqueues bounded pages of due simulations with their version and no customer data", async () => {
    const { db, dispatch, queue, now } = fixture();
    db.odooSyncLog.findMany.mockResolvedValueOnce([]).mockResolvedValueOnce([row]);
    await dispatch();
    expect(db.odooSyncLog.findMany.mock.calls[1]?.[0]).toMatchObject({
      where: {
        simulation: true,
        routeKey: { in: ["pricing_quote"] },
        targetObject: "CRM_LEAD",
        externalRecordId: null,
        status: { in: ["PENDING", "RETRYING"] },
        needsReview: false,
        retryAt: { lte: now },
        leaseUntil: null
      },
      take: 20
    });
    const { id, ...identity } = row;
    expect(queue.add).toHaveBeenCalledWith(
      "sync-form-submission",
      { ...identity, syncLogId: id },
      { jobId: id + "-v12", attempts: 1, removeOnComplete: true, removeOnFail: true }
    );
  });

  it("makes a timed-out claim review-only without creating a replacement job", async () => {
    const { db, dispatch, queue, now } = fixture();
    db.odooSyncLog.findMany.mockResolvedValueOnce([row]);
    await dispatch();
    const guard = {
      simulation: true,
      leaseUntil: { lte: now },
      externalRecordId: null,
      status: "RETRYING"
    };
    expect(db.odooSyncLog.findMany.mock.calls[0]?.[0].where).toMatchObject(guard);
    expect(db.odooSyncLog.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ ...guard, id: row.id, version: 12 }),
        data: expect.objectContaining({
          status: "FAILED",
          lastError: "ODOO_OUTCOME_UNKNOWN",
          needsReview: true,
          leaseUntil: null,
          retryAt: null
        })
      })
    );
    expect(db.formSubmission.update).toHaveBeenCalledWith({
      where: { id: row.formSubmissionId },
      data: { odooSyncStatus: "FAILED" }
    });
    expect(db.auditLog.create).toHaveBeenCalledOnce();
    expect(queue.add).not.toHaveBeenCalled();
  });

  it("ignores an expiry raced by another worker", async () => {
    const { db, dispatch } = fixture();
    db.odooSyncLog.findMany.mockResolvedValueOnce([row]);
    db.odooSyncLog.updateMany.mockResolvedValue({ count: 0 });
    await dispatch();
    expect(db.formSubmission.update).not.toHaveBeenCalled();
    expect(db.auditLog.create).not.toHaveBeenCalled();
  });

  it("recovers a missed enqueue and emits only a bounded failure code", async () => {
    const { db, dispatch, queue } = fixture();
    db.odooSyncLog.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([row])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([row]);
    queue.add.mockRejectedValueOnce(new Error("private queue diagnostic"));
    await expect(dispatch()).rejects.toThrow(/^ODOO_DISPATCH_FAILED$/);
    await dispatch();
    expect(queue.add).toHaveBeenCalledTimes(2);
    expect(queue.add.mock.calls[0]).toEqual(queue.add.mock.calls[1]);
    expect(db.odooSyncLog.updateMany).not.toHaveBeenCalled();
  });

  it("never overlaps polling and drains the in-flight operation before closing", async () => {
    vi.useFakeTimers();
    let release: () => void = () => {
      throw new Error("not started");
    };
    const dispatch = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          release = resolve;
        })
    );
    const close = pollDeliveries(dispatch);
    await vi.advanceTimersByTimeAsync(15_000);
    expect(dispatch).toHaveBeenCalledOnce();
    release();
    await vi.advanceTimersByTimeAsync(5_000);
    expect(dispatch).toHaveBeenCalledTimes(2);
    const stopped = vi.fn();
    const done = close().then(stopped);
    await vi.advanceTimersByTimeAsync(15_000);
    expect(dispatch).toHaveBeenCalledTimes(2);
    expect(stopped).not.toHaveBeenCalled();
    release();
    await done;
    expect(stopped).toHaveBeenCalledOnce();
  });
});
