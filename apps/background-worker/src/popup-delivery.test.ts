import type { PrismaClient } from "@taskedin/database/client";
import {
  mapServiceRequestToOdooFields,
  odooDeliveryPayload,
  type OdooSyncPayload,
  type OdooSyncResult
} from "@taskedin/odoo";
import { afterEach, describe, expect, it, vi } from "vitest";
import { deliveryOutcome } from "./delivery-policy.js";
import { finishDelivery } from "./delivery-store.js";
import { dispatchDueOdooJobs, processOdooSyncJob } from "./index.js";

const env = { APP_ENV: "test", ODOO_SIMULATION_ENABLED: "true" };
const now = new Date("2026-01-01T00:00:00Z");
const campaign = "11111111-1111-4111-8111-111111111111";
const key = "22222222-2222-4222-8222-222222222222";
const job = {
  syncLogId: "33333333-3333-4333-8333-333333333333",
  popupLeadSubmissionId: "44444444-4444-4444-8444-444444444444",
  formSubmissionId: null,
  idempotencyKey: "popup-lead-" + key,
  version: 1,
  targetObject: "CRM_LEAD" as const
};

function fixture() {
  vi.useFakeTimers({ now });
  const popup = {
    firstName: "مستخدم",
    lastName: "تجريبي",
    phone: "+123456789",
    email: "demo@example.invalid",
    role: "مدير",
    companyName: "شركة تجريبية",
    language: "AR" as const,
    campaignNameAr: "تجربة",
    campaignNameEn: "Demo"
  };
  const log = {
    ...job,
    id: job.syncLogId,
    formSubmission: null,
    popupLeadSubmission: popup,
    version: 2,
    attemptCount: 1,
    routeKey: "popup_lead",
    liveBinding: null,
    mapping: { includeCompany: true, phoneField: "phone", includeCountry: true, includeCity: true }
  };
  const policy = {
    enabled: true,
    routes: ["popup_lead"],
    popupCampaignIds: [campaign],
    maxAttempts: 2,
    backoffMs: 1500
  };
  const db = {
    odooSettings: { findUnique: vi.fn().mockResolvedValue(policy) },
    odooSyncLog: {
      findMany: vi.fn().mockResolvedValue([]),
      findUniqueOrThrow: vi.fn().mockResolvedValue(log),
      updateMany: vi.fn().mockResolvedValue({ count: 1 })
    },
    formSubmission: { update: vi.fn() },
    popupLeadSubmission: { update: vi.fn() },
    auditLog: { create: vi.fn() }
  };
  const prisma = {
    ...db,
    $transaction: vi.fn((work: (tx: typeof db) => Promise<unknown>) => work(db))
  } as unknown as PrismaClient;
  const send = vi.fn<(p: OdooSyncPayload) => Promise<OdooSyncResult>>().mockResolvedValue({
    status: "success",
    externalRecordId: "SIM-73",
    retryable: false,
    targetObject: "crm_lead"
  });
  const queue = { add: vi.fn() };
  const dispatch = () => dispatchDueOdooJobs({ prisma, queue, env });
  const run = (input: unknown = job) =>
    processOdooSyncJob(input, { prisma, env, syncService: { syncServiceRequest: send } });
  return { db, send, queue, dispatch, run, prisma, log, policy };
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("isolated popup delivery", () => {
  it("enqueues only the identity and restricts polling to selected campaigns", async () => {
    const { db, dispatch, queue } = fixture();
    const { syncLogId, ...identity } = job;
    db.odooSyncLog.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ id: syncLogId, ...identity }]);
    await dispatch();
    expect(queue.add).toHaveBeenCalledWith(
      "sync-form-submission",
      job,
      expect.objectContaining({ attempts: 1 })
    );
    expect(db.odooSyncLog.findMany.mock.calls[1]?.[0].where.OR[1]).toMatchObject({
      routeKey: "popup_lead",
      formSubmissionId: null,
      popupLeadSubmission: { popupCampaignId: { in: [campaign] } }
    });
  });

  it("rechecks the original key, campaign choice and owner before mapping the six fields", async () => {
    const { db, send, run } = fixture();
    expect(await run()).toEqual({ status: "SUCCESS", needsReview: false });
    const claim = db.odooSyncLog.updateMany.mock.calls[0]![0].where;
    expect(claim).toMatchObject({
      id: job.syncLogId,
      formSubmissionId: null,
      popupLeadSubmissionId: job.popupLeadSubmissionId,
      idempotencyKey: job.idempotencyKey,
      popupLeadSubmission: { idempotencyKey: key }
    });
    expect(claim.OR[1]).toMatchObject({
      popupLeadSubmission: { popupCampaignId: { in: [campaign] } }
    });
    expect(send.mock.calls[0]?.[0].submission).toEqual({
      id: job.popupLeadSubmissionId,
      idempotencyKey: job.idempotencyKey,
      requestTypeLabel: "تجربة",
      fullName: "مستخدم تجريبي",
      companyName: "شركة تجريبية",
      phone: "+123456789",
      email: "demo@example.invalid",
      message: "المسمى الوظيفي: مدير"
    });
    expect(db.popupLeadSubmission.update.mock.calls.map(([u]) => u.data.odooSyncStatus)).toEqual([
      "RETRYING",
      "SUCCESS"
    ]);
    expect(db.formSubmission.update).not.toHaveBeenCalled();
    expect(JSON.stringify(db.auditLog.create.mock.calls)).not.toContain("@example");
  });

  it("preserves long names and the locale fallback, rejects a mixed ownership row", () => {
    const { log } = fixture();
    const lead = {
      ...log.popupLeadSubmission,
      language: "EN" as const,
      firstName: "A".repeat(80),
      lastName: "B".repeat(80),
      campaignNameEn: ""
    };
    const payload = odooDeliveryPayload({ ...log, popupLeadSubmission: lead })!;
    expect(payload.submission.requestTypeLabel).toBe("Website inquiry");
    expect(payload.submission.message).toBe("Role: مدير");
    expect(mapServiceRequestToOdooFields(payload)?.contact_name).toHaveLength(161);
    expect(odooDeliveryPayload({ ...log, formSubmissionId: campaign })).toBeUndefined();
    expect(odooDeliveryPayload({ ...log, routeKey: "sales_inquiry" })).toBeUndefined();
  });

  it("rejects a missing owner, ambiguous identity or unscoped key before taking a lease", async () => {
    const { db, send, run } = fixture();
    for (const patch of [
      { formSubmissionId: key },
      { popupLeadSubmissionId: null },
      { idempotencyKey: key }
    ]) {
      expect(await run({ ...job, ...patch })).toEqual({ status: "SKIPPED" });
    }
    expect(send).not.toHaveBeenCalled();
    expect(db.odooSyncLog.updateMany).not.toHaveBeenCalled();
  });

  it("requires a surviving campaign even when all campaigns are selected", async () => {
    const { policy, run, db } = fixture();
    policy.popupCampaignIds = [];
    db.odooSyncLog.updateMany.mockResolvedValue({ count: 0 });
    expect(await run()).toEqual({ status: "SKIPPED" });
    expect(db.odooSyncLog.updateMany.mock.calls[0]?.[0].where.OR[1]).toMatchObject({
      popupLeadSubmission: { popupCampaignId: { not: null } }
    });
    expect(db.odooSyncLog.findUniqueOrThrow).not.toHaveBeenCalled();
    policy.popupCampaignIds = ["malformed"];
    expect(await run()).toEqual({ status: "SKIPPED" });
    expect(db.odooSyncLog.updateMany).toHaveBeenCalledOnce();
  });

  it("uses the captured Admin retry policy, including exhaustion", async () => {
    const { run, log, send, db } = fixture();
    vi.spyOn(Math, "random").mockReturnValue(0);
    send.mockResolvedValue({
      status: "failed",
      retryable: true,
      targetObject: "crm_lead",
      message: "ODOO_RATE_LIMITED"
    });
    expect(await run()).toEqual({ status: "RETRYING", needsReview: false });
    expect(db.odooSyncLog.updateMany.mock.calls[1]?.[0].data.retryAt).toEqual(
      new Date(now.valueOf() + 1500)
    );
    log.attemptCount = 2;
    expect(await run()).toEqual({ status: "FAILED", needsReview: false });
    expect(db.odooSyncLog.updateMany.mock.calls[3]?.[0].data.retryAt).toBeNull();
  });
});

describe("verified receipts", () => {
  it.each(["ODOO_RECORD_MISMATCH", "ODOO_VERIFICATION_FAILED", "ODOO_RECORD_NOT_FOUND"])(
    "stores a trusted numeric ID and blocks replay on %s",
    async (message) => {
      const { prisma, log, db } = fixture();
      const live = {
        ODOO_SYNC_ENABLED: "true",
        ODOO_ALLOWED_ORIGINS: "https://example.invalid",
        INTEGRATION_ENCRYPTION_KEY: "a".repeat(64)
      };
      const outcome = deliveryOutcome(
        {
          targetObject: "crm_lead",
          status: "failed",
          message,
          uncertain: true,
          externalRecordId: "42",
          retryable: true
        },
        1,
        live,
        now
      );
      expect(outcome).toEqual({
        externalRecordId: "42",
        lastError: message,
        retryAt: null,
        status: "FAILED",
        needsReview: true
      });
      expect(await finishDelivery(prisma, { ...log, liveBinding: "binding" }, outcome)).toBe(true);
      expect(db.odooSyncLog.updateMany.mock.calls[0]?.[0].data).toMatchObject({
        ...outcome,
        verifiedAt: null
      });
    }
  );
  it("timestamps confirmed live receipts and only updates the original source", async () => {
    const { prisma, log, db } = fixture();
    const outcome = {
      externalRecordId: "42",
      lastError: null,
      retryAt: null,
      status: "SUCCESS" as const,
      needsReview: false
    };
    await finishDelivery(prisma, { ...log, liveBinding: "binding" }, outcome);
    expect(db.odooSyncLog.updateMany.mock.calls[0]?.[0]).toMatchObject({
      where: {
        liveBinding: "binding",
        popupLeadSubmissionId: job.popupLeadSubmissionId,
        formSubmissionId: null
      },
      data: { ...outcome, verifiedAt: now }
    });
    expect(db.formSubmission.update).not.toHaveBeenCalled();
  });
});
