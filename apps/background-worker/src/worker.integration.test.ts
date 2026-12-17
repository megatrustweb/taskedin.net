import { randomUUID } from "node:crypto";
import { PrismaClient, type OdooSettings } from "@taskedin/database/client";
import { createSimulatedOdooService, type OdooSimulationStep } from "@taskedin/odoo";
import { odooJobId, type OdooSyncJobPayload } from "@taskedin/shared-types-validation";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { dispatchDueOdooJobs, processOdooSyncJob } from "./index.js";

const qa = process.env.ODOO_QA_DATABASE_URL;
const env = { APP_ENV: "test", ODOO_SIMULATION_ENABLED: "true" };

function isolatedClient(value: string | undefined) {
  if (!value || !URL.canParse(value)) throw new Error("Odoo QA database URL required");
  const url = new URL(value);
  if (
    !["postgresql:", "postgres:"].includes(url.protocol) ||
    url.hostname !== "127.0.0.1" ||
    url.pathname !== "/taskedin_odoo_qa" ||
    url.search !== "?schema=odoo_worker_qa" ||
    url.hash
  )
    throw new Error("Odoo worker tests require their own local database and schema");
  return new PrismaClient({ datasourceUrl: url.href, log: [] });
}

describe.runIf(Boolean(qa))("PostgreSQL simulated Odoo delivery", () => {
  let prisma: PrismaClient;
  let initial: OdooSettings;
  let version: number;
  const owned: OdooSyncJobPayload[] = [];

  async function configure(enabled: boolean) {
    const changed = await prisma.odooSettings.update({
      where: { id: "odoo", version },
      data: { enabled, routes: ["demo_request"], version: { increment: 1 } }
    });
    version = changed.version;
  }

  beforeAll(async () => {
    prisma = isolatedClient(qa);
    initial = await prisma.odooSettings.findUniqueOrThrow({ where: { id: "odoo" } });
    version = initial.version;
    await configure(true);
  });

  afterAll(async () => {
    if (!prisma) return;
    try {
      const ids = owned.map((job) => job.syncLogId);
      await prisma.$transaction(async (tx) => {
        await tx.auditLog.deleteMany({
          where: {
            entityId: { in: ids },
            entityType: "OdooSyncLog",
            action: "odoo.simulation_outcome"
          }
        });
        await tx.odooSyncLog.deleteMany({ where: { id: { in: ids } } });
        await tx.formSubmission.deleteMany({
          where: { id: { in: owned.map((job) => job.formSubmissionId) }, odooTest: true }
        });
        if (initial && version !== initial.version) {
          const { enabled, routes, updatedAt } = initial;
          await tx.odooSettings.update({
            where: { id: "odoo", version },
            data: { enabled, routes, updatedAt, version: initial.version }
          });
        }
      });
    } finally {
      await prisma.$disconnect();
    }
  });

  async function seed(simulation = true) {
    const job: OdooSyncJobPayload = {
      syncLogId: randomUUID(),
      version: 1,
      formSubmissionId: randomUUID(),
      targetObject: "CRM_LEAD",
      idempotencyKey: randomUUID()
    };
    await prisma.formSubmission.create({
      data: {
        id: job.formSubmissionId,
        idempotencyKey: job.idempotencyKey,
        fullName: "Example User",
        email: "demo@example.invalid",
        odooTest: true,
        country: "EG",
        message: "طلب تجريبي لفحص مزامنة البيانات",
        odooLogs: {
          create: {
            id: job.syncLogId,
            idempotencyKey: job.idempotencyKey,
            targetObject: job.targetObject,
            simulation,
            routeKey: "demo_request",
            mapping: {
              phoneField: "phone",
              includeCity: true,
              includeCountry: false,
              includeCompany: false
            },
            retryAt: new Date(Date.now() - 1000)
          }
        }
      }
    });
    owned.push(job);
    return job;
  }

  function read(job: OdooSyncJobPayload) {
    return prisma.odooSyncLog.findUniqueOrThrow({
      where: { id: job.syncLogId },
      include: { formSubmission: { select: { odooSyncStatus: true } } }
    });
  }

  function adapter(...steps: OdooSimulationStep[]) {
    const syncService = createSimulatedOdooService(steps);
    const calls = vi.spyOn(syncService, "syncServiceRequest");
    const process = (job: OdooSyncJobPayload) =>
      processOdooSyncJob(job, { prisma, env, syncService });
    return { process, calls };
  }

  async function dispatch() {
    // The dispatcher may finalize abandoned leases. Never run it against another test's claim.
    const foreignClaims = await prisma.odooSyncLog.count({
      where: {
        simulation: true,
        leaseUntil: { not: null },
        id: { notIn: owned.map((job) => job.syncLogId) }
      }
    });
    expect(foreignClaims).toBe(0);
    const queue = { add: vi.fn() };
    await dispatchDueOdooJobs({ env, prisma, queue });
    return queue.add;
  }

  it("claims one version once across concurrent jobs and preserves success on replay", async () => {
    const job = await seed();
    const { process, calls } = adapter("expired", "success");
    const results = await Promise.all([process(job), process(job)]);
    expect(results.map((result) => result.status).sort()).toEqual(["SKIPPED", "SUCCESS"]);
    const saved = await read(job);
    expect(saved).toMatchObject({
      attemptCount: 1,
      version: 3,
      status: "SUCCESS",
      externalRecordId: expect.stringMatching(/^SIM-[1-9]/),
      formSubmission: { odooSyncStatus: "SUCCESS" }
    });
    await expect(process({ ...job, version: saved.version })).resolves.toEqual({
      status: "SKIPPED"
    });
    expect(calls).toHaveBeenCalledOnce();
    expect(
      await prisma.auditLog.count({
        where: { action: "odoo.simulation_outcome", entityId: job.syncLogId }
      })
    ).toBe(1);
  });

  it("redrives only the new version after a 429 and its retry deadline", async () => {
    const job = await seed();
    const { process, calls } = adapter("rate-limited", "success");
    const start = Date.now();
    await expect(process(job)).resolves.toMatchObject({ status: "RETRYING" });
    const log = await read(job);
    expect(log.retryAt?.getTime()).toBeGreaterThanOrEqual(start + 30_000);
    expect(log.leaseUntil).toBeNull();
    const next = { ...job, version: log.version };
    await expect(process(next)).resolves.toEqual({ status: "SKIPPED" });
    await prisma.odooSyncLog.update({
      where: { id: log.id, version: log.version },
      data: { retryAt: new Date(0) }
    });
    await expect(process(job)).resolves.toEqual({ status: "SKIPPED" });
    const add = await dispatch();
    expect(add).toHaveBeenCalledWith(
      "sync-form-submission",
      next,
      expect.objectContaining({ jobId: odooJobId(log.id, log.version), attempts: 1 })
    );
    await process(next);
    expect(await read(job)).toMatchObject({
      status: "SUCCESS",
      attemptCount: 2,
      version: 5,
      retryAt: null
    });
    expect(calls).toHaveBeenCalledTimes(2);
  });

  it("requires review after a lost reply", async () => {
    const job = await seed();
    const { process, calls } = adapter("lost-reply");
    await process(job);
    const log = await read(job);
    expect(log).toMatchObject({
      status: "FAILED",
      needsReview: true,
      retryAt: null,
      lastError: "ODOO_OUTCOME_UNKNOWN",
      formSubmission: { odooSyncStatus: "FAILED" }
    });
    await process({ ...job, version: log.version });
    expect(calls).toHaveBeenCalledOnce();
  });

  it("quarantines an expired lease", async () => {
    const job = await seed();
    await prisma.odooSyncLog.update({
      where: { id: job.syncLogId },
      data: {
        status: "RETRYING",
        leaseUntil: new Date(0),
        retryAt: null,
        attemptCount: 1,
        version: 2
      }
    });
    await dispatch();
    expect(await read(job)).toMatchObject({
      status: "FAILED",
      needsReview: true,
      retryAt: null,
      leaseUntil: null,
      version: 3,
      formSubmission: { odooSyncStatus: "FAILED" }
    });
  });

  it("rejects a historical record and mismatched job identity", async () => {
    const historical = await seed(false);
    const job = await seed();
    const { process, calls } = adapter();
    await process(historical);
    await process({ ...job, idempotencyKey: randomUUID() });
    expect(calls).not.toHaveBeenCalled();
    expect((await read(historical)).attemptCount).toBe(0);
    expect((await read(job)).attemptCount).toBe(0);
  });

  it("rechecks the active policy before claiming or redriving queued work", async () => {
    const job = await seed();
    const { process, calls } = adapter();
    await configure(false);
    try {
      await process(job);
      expect(await dispatch()).not.toHaveBeenCalled();
      expect(calls).not.toHaveBeenCalled();
      expect((await read(job)).attemptCount).toBe(0);
    } finally {
      await configure(true);
    }
  });
});
