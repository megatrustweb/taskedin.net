import "reflect-metadata";
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException
} from "@nestjs/common";
import { GUARDS_METADATA } from "@nestjs/common/constants.js";
import { Reflector } from "@nestjs/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuditService } from "../audit/audit.service.js";
import { TrustedAdminOriginGuard } from "../auth/trusted-admin-origin.guard.js";
import { PermissionsGuard } from "../common/guards/permissions.guard.js";
import { OdooController } from "./odoo.controller.js";
import { OdooService } from "./odoo.service.js";

const actor = "staff-id";
const id = "22222222-2222-4222-8222-222222222222";
const formSubmissionId = "11111111-1111-4111-8111-111111111111";
const job = { syncLogId: id, formSubmissionId, targetObject: "CRM_LEAD", requestedBy: actor };
const logAudit = { actorId: actor, entityType: "OdooSyncLog", entityId: id };
const retryCondition = {
  version: 4,
  status: "FAILED",
  simulation: true,
  leaseUntil: null,
  externalRecordId: null,
  needsReview: false
};
const settings = {
  enabled: true,
  version: 3,
  routes: ["demo_request", "pricing_quote"],
  mapping: { phoneField: "mobile", includeCity: true, includeCompany: true, includeCountry: false }
};
const failed = {
  ...retryCondition,
  routeKey: "demo_request",
  targetObject: "CRM_LEAD",
  formSubmissionId,
  idempotencyKey: "synthetic-reference"
};
const updated = () => vi.fn().mockResolvedValue({ count: 1 });
const createdLog = { id, version: 1, formSubmissionId, targetObject: "CRM_LEAD" };
const conflict = (operation: Promise<unknown>) =>
  expect(operation).rejects.toBeInstanceOf(ConflictException);

function fixture() {
  const events: string[] = [];
  const tx = {
    odooSettings: { findUniqueOrThrow: vi.fn().mockResolvedValue(settings), updateMany: updated() },
    popupLeadSubmission: { updateMany: updated() },
    formSubmission: {
      create: vi.fn().mockResolvedValue({ id: formSubmissionId }),
      updateMany: updated()
    },
    odooSyncLog: {
      findUnique: vi.fn().mockResolvedValue(failed),
      updateMany: updated(),
      create: vi.fn().mockResolvedValue(createdLog)
    },
    auditLog: { create: vi.fn(async () => events.push("audit")) }
  };
  const transaction = vi.fn(async (run: (client: typeof tx) => Promise<unknown>) => {
    const result = await run(tx);
    events.push("commit");
    return result;
  });
  const enqueue = vi.fn(async () => {
    events.push("enqueue");
    return { queued: false };
  });
  const service = new OdooService(
    { $transaction: transaction } as never,
    new AuditService({} as never),
    { enqueueSyncJob: enqueue }
  );
  return { service, tx, transaction, events, enqueue };
}

beforeEach(() => {
  vi.stubEnv("APP_ENV", "test");
  vi.stubEnv("NODE_ENV", "test");
  vi.stubEnv("ODOO_SIMULATION_ENABLED", "true");
  vi.stubEnv("ODOO_SYNC_ENABLED", "false");
});
afterEach(() => vi.unstubAllEnvs());

describe("Odoo mutation guards", () => {
  it.each([
    ["configure", "odoo.configure"],
    ["simulate", "odoo.configure"],
    ["retry", "odoo.retry"]
  ] as const)("checks both permissions and origin for %s", (action, permission) => {
    const handler = OdooController.prototype[action];
    expect(Reflect.getMetadata(GUARDS_METADATA, handler)).toContain(TrustedAdminOriginGuard);
    const guard = new PermissionsGuard(new Reflector());
    const authorize = (...permissions: string[]) =>
      guard.canActivate({
        getHandler: () => handler,
        getClass: () => OdooController,
        switchToHttp: () => ({ getRequest: () => ({ staff: { permissions } }) })
      } as never);
    expect(() => authorize("odoo.read")).toThrow(ForbiddenException);
    expect(() => authorize(permission)).toThrow(ForbiddenException);
    expect(authorize("odoo.read", permission)).toBe(true);
  });

  it.each(["staging", "production"])("blocks simulation in %s", async (env) => {
    vi.stubEnv("APP_ENV", env);
    const { service, events, tx } = fixture();
    await conflict(service.configure(settings, actor));
    await conflict(service.simulate({}, actor));
    await conflict(service.retry(id, { version: 4 }, actor));
    expect(tx.odooSettings.updateMany).not.toHaveBeenCalled();
    expect(tx.formSubmission.create).not.toHaveBeenCalled();
    expect(tx.odooSyncLog.updateMany).not.toHaveBeenCalled();
    expect(events).toEqual([]);
  });

  it.each(["configure", "simulate", "retry"] as const)(
    "aborts %s on failed audit",
    async (action) => {
      const { service, tx, events } = fixture();
      tx.auditLog.create.mockRejectedValueOnce(new Error("audit unavailable"));
      const run = {
        retry: () => service.retry(id, { version: 4 }, actor),
        simulate: () => service.simulate({}, actor),
        configure: () => service.configure(settings, actor)
      };
      await expect(run[action]()).rejects.toThrow("audit unavailable");
      expect(events).toEqual([]);
    }
  );
});

describe("Odoo configuration", () => {
  it.each([
    { url: "https://example.invalid" },
    { token: "fake" },
    { routes: [] },
    { routes: ["technical_support"] },
    { routes: ["demo_request", "demo_request"] },
    { mapping: { ...settings.mapping, phoneField: "private" } }
  ])("rejects unapproved input before starting a transaction %#", async (extra) => {
    const { service, transaction } = fixture();
    await expect(service.configure({ ...settings, ...extra }, actor)).rejects.toBeInstanceOf(
      BadRequestException
    );
    expect(transaction).not.toHaveBeenCalled();
  });

  it("compares the version and audits only the fields changed in the transaction", async () => {
    const { service, tx, events } = fixture();
    const { version, ...patch } = { ...settings, enabled: false };
    tx.odooSettings.findUniqueOrThrow
      .mockResolvedValueOnce(settings)
      .mockResolvedValueOnce({ ...patch, version: 4 });
    expect(await service.configure({ ...patch, version }, actor)).toEqual({
      ...patch,
      version: 4,
      mode: "SIMULATION"
    });
    expect(tx.odooSettings.updateMany).toHaveBeenCalledWith({
      where: { id: "odoo", version: 3 },
      data: { ...patch, version: { increment: 1 } }
    });
    expect(tx.auditLog.create).toHaveBeenCalledWith({
      data: {
        actorId: actor,
        action: "odoo.settings_updated",
        entityType: "OdooSettings",
        entityId: "odoo",
        metadata: { changedFields: ["enabled"], expectedVersion: 3, finalVersion: 4 }
      }
    });
    expect(events).toEqual(["audit", "commit"]);
  });

  it("rejects stale reads and lost conditional writes", async () => {
    const { service, tx, events } = fixture();
    await conflict(service.configure({ ...settings, version: 2 }, actor));
    expect(tx.odooSettings.updateMany).not.toHaveBeenCalled();
    tx.odooSettings.updateMany.mockResolvedValueOnce({ count: 0 });
    await conflict(service.configure(settings, actor));
    expect(events).toEqual([]);
  });
});

describe("Admin simulation", () => {
  it("refuses caller-supplied customer data and a disabled policy", async () => {
    const { service, tx, transaction, events } = fixture();
    await expect(
      service.simulate({ email: "customer@example.invalid" }, actor)
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(transaction).not.toHaveBeenCalled();
    tx.odooSettings.findUniqueOrThrow.mockResolvedValueOnce({ ...settings, enabled: false });
    await conflict(service.simulate(undefined, actor));
    expect(tx.formSubmission.create).not.toHaveBeenCalled();
    expect(events).toEqual([]);
  });

  it("uses only a server fixture, exposes no customer fields and enqueues after commit", async () => {
    const { service, tx, events, enqueue } = fixture();
    expect(await service.simulate(undefined, actor)).toEqual({ logId: id, queued: false });
    const { data } = tx.formSubmission.create.mock.calls[0]![0];
    expect(data).toMatchObject({
      odooTest: true,
      email: expect.stringMatching(/@example\.invalid$/),
      idempotencyKey: expect.any(String)
    });
    const { idempotencyKey } = data;
    expect(tx.odooSyncLog.create.mock.calls[0]![0].data).toEqual({
      formSubmissionId,
      idempotencyKey,
      simulation: true,
      targetObject: "CRM_LEAD",
      routeKey: "demo_request",
      mapping: settings.mapping,
      retryAt: expect.any(Date)
    });
    const metadata = { finalVersion: 1 };
    expect(tx.auditLog.create).toHaveBeenCalledWith({
      data: { ...logAudit, action: "odoo.simulation_requested", metadata }
    });
    expect(enqueue).toHaveBeenCalledWith({ ...job, idempotencyKey, version: 1 });
    expect(events).toEqual(["audit", "commit", "enqueue"]);
  });
});

describe("Manual Odoo retry", () => {
  it("checks the popup campaign and strips the log namespace only for the persisted lead key", async () => {
    const { service, tx, enqueue } = fixture();
    const key = "popup-lead-" + formSubmissionId;
    const log = {
      ...failed,
      routeKey: "popup_lead",
      formSubmissionId: null,
      popupLeadSubmissionId: formSubmissionId,
      popupLeadSubmission: { popupCampaignId: id },
      idempotencyKey: key
    };
    tx.odooSettings.findUniqueOrThrow.mockResolvedValue({
      ...settings,
      routes: ["popup_lead"],
      popupCampaignIds: [id]
    });
    for (const campaign of [null, formSubmissionId]) {
      tx.odooSyncLog.findUnique.mockResolvedValueOnce({
        ...log,
        popupLeadSubmission: { popupCampaignId: campaign }
      });
      await conflict(service.retry(id, { version: 4 }, actor));
    }
    tx.odooSyncLog.findUnique.mockResolvedValueOnce(log);
    await service.retry(id, { version: 4 }, actor);
    expect(tx.popupLeadSubmission.updateMany).toHaveBeenCalledWith({
      where: { id: formSubmissionId, idempotencyKey: formSubmissionId, odooSyncStatus: "FAILED" },
      data: { odooSyncStatus: "PENDING" }
    });
    expect(enqueue).toHaveBeenCalledWith(
      expect.objectContaining({
        popupLeadSubmissionId: formSubmissionId,
        formSubmissionId: null,
        idempotencyKey: key
      })
    );
  });
  it.each([{}, { version: 0 }, { version: 1.5 }, { version: 4, requestedBy: "other" }])(
    "rejects malformed preconditions %#",
    async (body) => {
      const { service, transaction } = fixture();
      await expect(service.retry(id, body, actor)).rejects.toBeInstanceOf(BadRequestException);
      expect(transaction).not.toHaveBeenCalled();
    }
  );

  it.each([
    { status: "SUCCESS" },
    { status: "PENDING" },
    { status: "RETRYING" },
    { leaseUntil: new Date() },
    { externalRecordId: "SIM-1" },
    { needsReview: true },
    { simulation: false },
    { targetObject: "HELPDESK_TICKET" },
    { routeKey: "general_inquiry" },
    { version: 5 }
  ])("preserves ineligible or stale log %#", async (change) => {
    const { service, tx, events } = fixture();
    tx.odooSyncLog.findUnique.mockResolvedValueOnce({ ...failed, ...change });
    await conflict(service.retry(id, { version: 4 }, actor));
    expect(tx.odooSyncLog.updateMany).not.toHaveBeenCalled();
    expect(tx.formSubmission.updateMany).not.toHaveBeenCalled();
    expect(events).toEqual([]);
  });

  it("preserves the attempt counter and queues the new version after both states and audit commit", async () => {
    const { service, tx, events, enqueue } = fixture();
    const { idempotencyKey } = failed;
    expect(await service.retry(id, { version: 4 }, actor)).toEqual({ queued: false });
    expect(tx.odooSyncLog.updateMany).toHaveBeenCalledWith({
      where: { id, ...retryCondition },
      data: {
        version: { increment: 1 },
        retryAt: expect.any(Date),
        status: "PENDING",
        lastError: null
      }
    });
    expect(tx.formSubmission.updateMany).toHaveBeenCalledWith({
      where: { id: formSubmissionId, odooSyncStatus: "FAILED", idempotencyKey },
      data: { odooSyncStatus: "PENDING" }
    });
    const metadata = { expectedVersion: 4, finalVersion: 5 };
    expect(tx.auditLog.create).toHaveBeenCalledWith({
      data: { ...logAudit, action: "odoo.retry_requested", metadata }
    });
    expect(enqueue).toHaveBeenCalledWith({ ...job, idempotencyKey, version: 5 });
    expect(events).toEqual(["audit", "commit", "enqueue"]);
  });

  it("prevents enqueue on missing logs or lost writes to either record", async () => {
    const { service, tx, events } = fixture();
    tx.odooSyncLog.findUnique.mockResolvedValueOnce(null);
    const retry = () => service.retry(id, { version: 4 }, actor);
    await expect(retry()).rejects.toBeInstanceOf(NotFoundException);
    tx.odooSyncLog.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(retry()).rejects.toBeInstanceOf(ConflictException);
    expect(tx.formSubmission.updateMany).not.toHaveBeenCalled();
    tx.formSubmission.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(retry()).rejects.toBeInstanceOf(ConflictException);
    expect(events).toEqual([]);
  });
});
