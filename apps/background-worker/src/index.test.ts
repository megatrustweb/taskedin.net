import type { PrismaClient } from "@taskedin/database/client";
import {
  createSimulatedOdooService,
  type OdooSyncPayload,
  type OdooSyncResult
} from "@taskedin/odoo";
import { afterEach, describe, expect, it, vi } from "vitest";
import { dispatchDueOdooJobs, processOdooSyncJob, startWorker } from "./index.js";

const env = { APP_ENV: "test", ODOO_SIMULATION_ENABLED: "true" };
const payload = {
  formSubmissionId: "11111111-1111-4111-8111-111111111111",
  idempotencyKey: "fixture-reference",
  syncLogId: "22222222-2222-4222-8222-222222222222",
  version: 3,
  targetObject: "CRM_LEAD" as const
};

const mapping = {
  phoneField: "mobile",
  includeCity: true,
  includeCompany: false,
  includeCountry: false
};

function fixture() {
  const now = new Date("2026-01-01T00:00:00Z");
  vi.useFakeTimers({ now });
  const log = {
    id: payload.syncLogId,
    formSubmissionId: payload.formSubmissionId,
    idempotencyKey: payload.idempotencyKey,
    targetObject: "CRM_LEAD",
    version: payload.version + 1,
    routeKey: "sales_inquiry",
    mapping: structuredClone(mapping) as unknown,
    attemptCount: 1,
    formSubmission: {
      fullName: "Demo",
      email: "demo@example.invalid",
      message: "نسخة اختبارية",
      requestType: null
    }
  };
  const db = {
    odooSettings: {
      findUnique: vi.fn().mockResolvedValue({ enabled: true, routes: ["sales_inquiry"] })
    },
    odooSyncLog: {
      findMany: vi.fn().mockResolvedValue([]),
      findUniqueOrThrow: vi.fn().mockResolvedValue(log),
      updateMany: vi.fn().mockResolvedValue({ count: 1 })
    },
    formSubmission: { update: vi.fn() },
    auditLog: { create: vi.fn() }
  };
  const transaction = vi.fn((block: (tx: typeof db) => Promise<unknown>) => block(db));
  const prisma = { ...db, $transaction: transaction } as unknown as PrismaClient;
  const send = vi.fn<(input: OdooSyncPayload) => Promise<OdooSyncResult>>().mockResolvedValue({
    targetObject: "crm_lead",
    status: "success",
    retryable: false,
    externalRecordId: "SIM-42"
  });
  const queue = { add: vi.fn() };
  const process = () =>
    processOdooSyncJob(payload, { env, prisma, syncService: { syncServiceRequest: send } });
  const dispatch = () => dispatchDueOdooJobs({ env, prisma, queue });
  return { db, log, send, process, dispatch, queue, transaction, now, prisma };
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("simulated CRM delivery", () => {
  it.each([{}, { ...env, APP_ENV: "staging" }, { ...env, ODOO_SYNC_ENABLED: "true" }])(
    "does not start or process without an isolated simulation gate",
    async (unsafe) => {
      const { prisma, transaction, send, queue } = fixture();
      await expect(startWorker(unsafe)).resolves.toBeUndefined();
      await processOdooSyncJob(payload, {
        env: unsafe,
        prisma,
        syncService: { syncServiceRequest: send }
      });
      await dispatchDueOdooJobs({ env: unsafe, prisma, queue });
      expect(transaction).not.toHaveBeenCalled();
      expect(prisma.odooSyncLog.findMany).not.toHaveBeenCalled();
      expect(send).not.toHaveBeenCalled();
    }
  );

  it("rejects malformed jobs and destinations before reading the store", async () => {
    const { prisma, transaction, send } = fixture();
    for (const patch of [
      { targetObject: "HELPDESK_TICKET" },
      { version: undefined },
      { version: 0 }
    ]) {
      await processOdooSyncJob(
        { ...payload, ...patch },
        {
          env,
          prisma,
          syncService: { syncServiceRequest: send }
        }
      );
    }
    expect(transaction).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });

  it("claims the version once and commits confirmed IDs, status and audit together", async () => {
    const { db, process, transaction, now, send } = fixture();
    await expect(process()).resolves.toMatchObject({ status: "SUCCESS" });
    expect(transaction).toHaveBeenCalledTimes(2);
    const [claim, finish] = db.odooSyncLog.updateMany.mock.calls;
    expect(claim?.[0].where).toMatchObject({
      id: payload.syncLogId,
      simulation: true,
      version: 3,
      retryAt: { lte: now },
      formSubmissionId: payload.formSubmissionId,
      idempotencyKey: payload.idempotencyKey,
      targetObject: "CRM_LEAD",
      needsReview: false,
      externalRecordId: null,
      leaseUntil: null,
      routeKey: { in: ["sales_inquiry"] },
      status: { in: ["PENDING", "RETRYING"] }
    });
    expect(claim?.[0].data).toMatchObject({
      status: "RETRYING",
      attemptCount: { increment: 1 },
      version: { increment: 1 },
      retryAt: null
    });
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        mapping,
        targetObject: "crm_lead",
        submission: expect.objectContaining({
          idempotencyKey: payload.idempotencyKey,
          message: "نسخة اختبارية",
          requestTypeLabel: "sales_inquiry"
        })
      })
    );
    expect(finish?.[0]).toMatchObject({
      where: { version: 4, status: "RETRYING", externalRecordId: null, leaseUntil: { gt: now } },
      data: { status: "SUCCESS", externalRecordId: "SIM-42", leaseUntil: null, retryAt: null }
    });
    expect(db.formSubmission.update).toHaveBeenLastCalledWith({
      where: { id: payload.formSubmissionId },
      data: { odooSyncStatus: "SUCCESS" }
    });
    expect(db.auditLog.create).toHaveBeenCalled();
    expect(JSON.stringify(db.auditLog.create.mock.calls)).not.toContain("@example");
  });

  it("never sends stale, duplicate or concurrently claimed work", async () => {
    const { db, process, send } = fixture();
    db.odooSyncLog.updateMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 });
    const results = await Promise.all([process(), process()]);
    expect(results.map((result) => result.status).sort()).toEqual(["SKIPPED", "SUCCESS"]);
    expect(send).toHaveBeenCalledOnce();
  });

  it("does not overwrite state after losing ownership during a slow response", async () => {
    const { db, process } = fixture();
    db.odooSyncLog.updateMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 });
    await expect(process()).resolves.toMatchObject({ status: "SKIPPED" });
    expect(db.formSubmission.update).toHaveBeenCalledOnce();
  });

  it.each([
    null,
    { enabled: false, routes: ["sales_inquiry"] },
    { enabled: true, routes: ["unknown"] }
  ])("pauses processing and dispatch when routing is disabled or invalid", async (policy) => {
    const { db, process, dispatch, send, queue } = fixture();
    db.odooSettings.findUnique.mockResolvedValue(policy);
    await process();
    await dispatch();
    expect(send).not.toHaveBeenCalled();
    expect(queue.add).not.toHaveBeenCalled();
    expect(db.odooSyncLog.updateMany).not.toHaveBeenCalled();
  });

  it("never sends a malformed mapping", async () => {
    const { log, send, process } = fixture();
    log.mapping = { ...mapping, phoneField: "unexpected" };
    await expect(process()).resolves.toMatchObject({ status: "FAILED" });
    expect(send).not.toHaveBeenCalled();
  });

  it.each([
    ["expired", "SUCCESS", false, null],
    ["rejected", "FAILED", false, "ODOO_REJECTED"],
    ["rate-limited", "RETRYING", false, "ODOO_RATE_LIMITED"],
    ["lost-reply", "FAILED", true, "ODOO_OUTCOME_UNKNOWN"]
  ] as const)("runs the adapter in memory for %s", async (step, status, needsReview, lastError) => {
    const { db, prisma } = fixture();
    const transport = vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("No network"));
    const syncService = createSimulatedOdooService([step]);
    const result = await processOdooSyncJob(payload, { env, prisma, syncService });
    expect(result).toEqual({ status, needsReview });
    expect(db.odooSyncLog.updateMany.mock.calls[1]?.[0].data).toMatchObject({
      status,
      lastError,
      needsReview,
      externalRecordId: status === "SUCCESS" ? expect.stringMatching(/^SIM-[1-9]\d*$/) : null,
      retryAt: status === "RETRYING" ? expect.any(Date) : null
    });
    expect(transport).not.toHaveBeenCalled();
  });

  it("keeps transport exceptions out of persisted state and pauses the request", async () => {
    const { db, send, process } = fixture();
    send.mockRejectedValue(new Error("fixture-private-provider-detail"));
    await expect(process()).resolves.toEqual({ status: "FAILED", needsReview: true });
    const writes = [db.odooSyncLog.updateMany.mock.calls, db.auditLog.create.mock.calls];
    expect(JSON.stringify(writes)).not.toContain("fixture-private");
  });

  it("does not acknowledge an uncommitted delivery outcome", async () => {
    const { db, process, send } = fixture();
    db.auditLog.create.mockRejectedValue(new Error("transaction aborted"));
    await expect(process()).rejects.toThrow("transaction aborted");
    expect(send).toHaveBeenCalledOnce();
  });
});
