import "reflect-metadata";
import { GUARDS_METADATA } from "@nestjs/common/constants.js";
import { randomBytes, randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { approvedTarget } from "@taskedin/database/odoo-connection";
import { sealProfile } from "@taskedin/database/profile-encryption";
import {
  knownLeadFields,
  odooSettingsInputSchema,
  odooSyncJobPayloadSchema
} from "@taskedin/shared-types-validation";
import { TrustedAdminOriginGuard } from "../auth/trusted-admin-origin.guard.js";
import { PERMISSIONS_KEY } from "../common/decorators/permissions.decorator.js";
import { edit, merge } from "./connection-input.js";
import { canVerify } from "./odoo-log-query.js";
import { VerificationController, VerificationService } from "./verification.js";
import { OdooController } from "./odoo.controller.js";
const proof = { password: "fixture" };
const origin = "https://fixture.example.invalid";
const credentials = { origin, database: "qa", accessToken: "test", refreshToken: "rotate" };
const mapping = {
  phoneField: "phone",
  includeCity: true,
  includeCompany: true,
  includeCountry: true
};
const policy = { version: 1, enabled: false, mapping, routes: ["sales_inquiry"] };
const trial = { version: 2, requestId: randomUUID(), proof };
const row = () => ({
  id: "odoo",
  active: false,
  binding: "binding",
  version: 2,
  checkCode: "READY",
  checkedAt: new Date(),
  fields: knownLeadFields,
  rotating: false,
  sealed: sealProfile("odoo", 2, credentials)
});
beforeEach(() => {
  vi.stubEnv("INTEGRATION_ENCRYPTION_KEY", randomBytes(32).toString("hex"));
  vi.stubEnv("ODOO_ALLOWED_ORIGINS", origin);
  vi.stubEnv("ODOO_ADMIN_HOSTS_ENABLED", "false");
  vi.stubEnv("ODOO_SIMULATION_ENABLED", "false");
  vi.stubEnv("ODOO_SYNC_ENABLED", "true");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("Operator safeguards", () => {
  it("requires all permissions and a trusted origin", () => {
    const c = VerificationController.prototype;
    for (const handler of [c.verify, c.trial]) {
      expect(Reflect.getMetadata(GUARDS_METADATA, handler)).toContain(TrustedAdminOriginGuard);
      expect(Reflect.getMetadata(PERMISSIONS_KEY, handler)).toEqual([
        "odoo.read",
        "odoo.connection.test",
        ...(handler === c.trial ? ["odoo.activate"] : [])
      ]);
    }
    expect(Reflect.getMetadata(PERMISSIONS_KEY, OdooController.prototype.campaigns)).toEqual([
      "odoo.read",
      "odoo.configure"
    ]);
  });
  it("forces separate host approval, validates the sealed flag at runtime and prevents secret reuse", () => {
    const current = row() as never;
    const connection = { ...credentials, origin: "https://second.example.invalid" };
    const input = { ...trial, connection };
    expect(() => merge(current, input, true)).toThrow();
    vi.stubEnv("ODOO_ADMIN_HOSTS_ENABLED", "true");
    expect(() => merge(current, input)).toThrow();
    expect(() =>
      merge(
        current,
        { ...input, connection: { origin: connection.origin, database: connection.database } },
        true
      )
    ).toThrow();
    expect(() =>
      merge(
        current,
        { ...input, connection: { ...connection, origin: "http://bad.example.invalid" } },
        true
      )
    ).toThrow();
    const saved = merge(current, input, true)!;
    expect(saved.adminOrigin).toBe(true);
    expect(approvedTarget(saved, process.env)).toBe(true);
    expect(edit.safeParse({ version: 2, connection: saved, proof }).success).toBe(false);
    vi.stubEnv("ODOO_ADMIN_HOSTS_ENABLED", "false");
    expect(approvedTarget(saved, process.env)).toBe(false);
  });
  it("limits route scope, windows and queue ownership", () => {
    expect(
      odooSettingsInputSchema.safeParse({
        ...policy,
        routes: ["popup_lead"],
        dedupeMinutes: 0,
        repeatHours: 0
      }).success
    ).toBe(true);
    const id = randomUUID();
    for (const invalid of [
      { dedupeMinutes: 61 },
      { repeatHours: 169 },
      { maxAttempts: 11 },
      { backoffMs: 0 },
      { popupCampaignIds: [id, id] }
    ])
      expect(odooSettingsInputSchema.safeParse({ ...policy, ...invalid }).success).toBe(false);
    const job = { version: 1, syncLogId: id, idempotencyKey: id, targetObject: "CRM_LEAD" };
    expect(odooSyncJobPayloadSchema.safeParse(job).success).toBe(false);
    expect(odooSyncJobPayloadSchema.safeParse({ ...job, popupLeadSubmissionId: id }).success).toBe(
      true
    );
    expect(
      odooSyncJobPayloadSchema.safeParse({
        ...job,
        popupLeadSubmissionId: id,
        formSubmissionId: id
      }).success
    ).toBe(false);
  });
  it("does not allow reads against another destination or an in-flight attempt", () => {
    const log = {
      targetObject: "CRM_LEAD",
      simulation: false,
      liveBinding: "current",
      leaseUntil: null,
      status: "FAILED",
      needsReview: true
    } as const;
    expect(canVerify(log, "current")).toBe(true);
    expect(canVerify(log, "different")).toBe(false);
    expect(canVerify({ ...log, leaseUntil: new Date(Date.now() + 60000) }, "current")).toBe(false);
    expect(canVerify({ ...log, needsReview: false }, "current")).toBe(false);
  });
});

function setup() {
  const profile = row();
  const stepUp = vi.fn();
  const claim = vi.fn().mockResolvedValue({ count: 1 });
  const lookup = vi.fn();
  const tx = {
    integrationProfile: {
      findUniqueOrThrow: vi.fn().mockResolvedValue(profile),
      updateMany: claim
    },
    odooSettings: { findUniqueOrThrow: vi.fn().mockResolvedValue(policy) },
    formSubmission: { create: vi.fn(), update: vi.fn() },
    odooSyncLog: {
      findUnique: lookup,
      create: vi.fn(),
      updateMany: vi.fn().mockResolvedValue({ count: 1 })
    }
  };
  const db = { ...tx, $transaction: vi.fn((fn: (value: typeof tx) => unknown) => fn(tx)) };
  const service = new VerificationService(
    db as never,
    { stepUp } as never,
    { write: vi.fn() } as never
  );
  return { service, db, profile, stepUp, lookup };
}
describe("Synthetic lead trial", () => {
  it("rejects arbitrary payloads and direct requests without proof", async () => {
    const { service, db, stepUp, lookup } = setup();
    await expect(
      service.trial({ ...trial, email: "override@example.invalid" }, "staff")
    ).rejects.toMatchObject({ status: 400 });
    stepUp.mockRejectedValue(new Error("denied"));
    await expect(service.trial(trial, "staff")).rejects.toThrow("denied");
    await expect(service.verify(randomUUID(), { version: 1, proof }, "staff")).rejects.toThrow(
      "denied"
    );
    expect(lookup).not.toHaveBeenCalled();
    expect(db.$transaction).not.toHaveBeenCalled();
  });
  it.each([
    { active: true },
    { rotating: true },
    { version: 3 },
    { checkCode: "FIELDS" },
    { checkedAt: new Date(0) },
    { fields: [] }
  ])("blocks invalid profile %#", async (change) => {
    const { service, db, profile } = setup();
    Object.assign(profile, change);
    await expect(service.trial(trial, "staff")).rejects.toMatchObject({ status: 409 });
    expect(db.formSubmission.create).not.toHaveBeenCalled();
  });
  it("returns the persisted receipt on replay without contacting Odoo", async () => {
    const { service, db, lookup } = setup();
    const transport = vi.fn();
    vi.stubGlobal("fetch", transport);
    const id = randomUUID();
    lookup.mockResolvedValueOnce({ id }).mockResolvedValueOnce({
      id,
      formSubmission: { odooTest: true },
      version: 2,
      status: "SUCCESS",
      liveBinding: "binding",
      simulation: false,
      externalRecordId: "42",
      verifiedAt: new Date(),
      updatedAt: new Date()
    });
    expect(
      await service.trial({ ...trial, requestId: trial.requestId.toUpperCase() }, "staff")
    ).toMatchObject({
      id,
      externalRecordId: "42",
      test: true,
      canRetry: false
    });
    expect(lookup).toHaveBeenNthCalledWith(1, {
      where: { idempotencyKey: "trial-staff-" + trial.requestId },
      select: { id: true }
    });
    expect(transport).not.toHaveBeenCalled();
    expect(db.$transaction).not.toHaveBeenCalled();
  });
});
