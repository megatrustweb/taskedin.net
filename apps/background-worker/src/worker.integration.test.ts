import { sealProfile } from "@taskedin/database/profile-encryption";
import { randomBytes, randomUUID } from "node:crypto";
import { odooJobId } from "@taskedin/shared-types-validation";
import { describe, expect, it, vi } from "vitest";
import { processOdooSyncJob } from "./index.js";
import { postgresFixture } from "./postgres-fixture.js";

const qa = process.env.ODOO_QA_DATABASE_URL;
describe.runIf(Boolean(qa))("PostgreSQL simulated Odoo delivery", () => {
  const fixture = postgresFixture(qa);
  const { seed, seedPopup, read, adapter, dispatch, configure } = fixture;

  it("claims one version once across concurrent jobs and preserves success on replay", async () => {
    const { prisma } = fixture;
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
    const { prisma } = fixture;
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
    const { prisma } = fixture;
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

  it.each([true, false])(
    "protects the binding, checks the receipt and stops on uncertainty (match %s)",
    async (match) => {
      const { prisma } = fixture;
      const job = await seed(false);
      const binding = randomUUID();
      const origin = "https://crm.example.invalid";
      const key = randomBytes(32).toString("hex");
      const env = {
        APP_ENV: "test",
        ODOO_SYNC_ENABLED: "true",
        ODOO_ALLOWED_ORIGINS: origin,
        INTEGRATION_ENCRYPTION_KEY: key
      };
      const original = await prisma.integrationProfile.findUniqueOrThrow({ where: { id: "odoo" } });
      expect(original).toMatchObject({
        sealed: null,
        binding: null,
        active: false,
        rotating: false
      });
      vi.stubEnv("INTEGRATION_ENCRYPTION_KEY", key);
      let record: object = {};
      const transport = vi.fn(async (request: Request) => {
        expect(new URL(request.url).origin).toEqual(origin);
        expect(request.headers.get("authorization")).toEqual("Bearer test");
        if (request.method === "GET") {
          expect(request.url).toEqual(origin + "/mega/v1/leads_read?page=1&page_size=20");
          return Response.json({
            database: "qa",
            success: true,
            data: [match ? record : { ...record, contact_name: "Different person" }],
            pagination: { page: 1, page_size: 20, total_pages: 1 }
          });
        }
        record = { ...(await request.json()), id: 731 };
        return Response.json({ data: { id: 731 } }, { status: 201 });
      });
      const run = () => processOdooSyncJob(job, { env, prisma, transport });
      try {
        const sealed = sealProfile("odoo", original.version + 1, {
          origin,
          database: "qa",
          accessToken: "test",
          refreshToken: "refresh"
        });
        await prisma.integrationProfile.update({
          where: { id: "odoo", version: original.version, sealed: null },
          data: {
            active: true,
            version: { increment: 1 },
            checkedAt: new Date(),
            checkCode: "READY",
            binding,
            sealed
          }
        });
        await prisma.odooSyncLog.update({
          where: { id: job.syncLogId },
          data: { liveBinding: binding }
        });
        expect((await run()).status).toBe("SKIPPED");
        await prisma.formSubmission.update({
          where: { id: job.formSubmissionId },
          data: { odooTest: false }
        });
        await prisma.odooSyncLog.update({
          where: { id: job.syncLogId },
          data: { liveBinding: randomUUID() }
        });
        expect((await run()).status).toBe("SKIPPED");
        expect(transport).not.toHaveBeenCalled();
        await prisma.odooSyncLog.update({
          where: { id: job.syncLogId },
          data: { liveBinding: binding }
        });
        const blocked = await processOdooSyncJob(job, {
          env: { ...env, ODOO_ALLOWED_ORIGINS: "https://other.example.invalid" },
          prisma,
          transport
        });
        expect(blocked).toMatchObject({ status: "RETRYING", needsReview: false });
        expect(transport).not.toHaveBeenCalled();
        const retry = await prisma.odooSyncLog.update({
          where: { id: job.syncLogId },
          data: { retryAt: new Date(0) }
        });
        job.version = retry.version;
        const results = await Promise.all([run(), run()]);
        expect(results.map((r) => r.status).sort()).toEqual(
          match ? ["SKIPPED", "SUCCESS"] : ["FAILED", "SKIPPED"]
        );
        expect(transport.mock.calls.map(([request]) => request.method)).toEqual(["POST", "GET"]);
        const saved = await read(job);
        expect(saved).toMatchObject({
          externalRecordId: "731",
          attemptCount: 2,
          needsReview: !match,
          lastError: match ? null : "ODOO_RECORD_MISMATCH",
          retryAt: null,
          verifiedAt: match ? expect.any(Date) : null
        });
        job.version = saved.version;
        expect((await run()).status).toBe("SKIPPED");
        expect(transport).toHaveBeenCalledTimes(2);
      } finally {
        vi.unstubAllEnvs();
        await prisma.formSubmission.update({
          where: { id: job.formSubmissionId },
          data: { odooTest: true }
        });
        await prisma.integrationProfile.updateMany({
          where: { id: "odoo", binding, version: original.version + 1 },
          data: original
        });
      }
    }
  );
  it("rechecks popup campaigns before dispatch and claim, then delivers once under contention", async () => {
    const { prisma } = fixture;
    const { job, campaign } = await seedPopup();
    const { process, calls } = adapter();
    try {
      await configure(true, "popup_lead", [randomUUID()]);
      expect(await dispatch()).not.toHaveBeenCalled();
      expect((await process(job)).status).toBe("SKIPPED");
      expect(calls).not.toHaveBeenCalled();
      await configure(true, "popup_lead", [campaign]);
      expect(await dispatch()).toHaveBeenCalledWith(
        "sync-form-submission",
        job,
        expect.objectContaining({ attempts: 1 })
      );
      const results = await Promise.all([process(job), process(job)]);
      expect(results.map((r) => r.status).sort()).toEqual(["SKIPPED", "SUCCESS"]);
      expect(calls).toHaveBeenCalledOnce();
      expect(await read(job)).toMatchObject({
        formSubmission: null,
        attemptCount: 1,
        status: "SUCCESS",
        verifiedAt: null
      });
      expect(
        await prisma.popupLeadSubmission.findUniqueOrThrow({
          where: { id: job.popupLeadSubmissionId }
        })
      ).toMatchObject({ odooSyncStatus: "SUCCESS" });
    } finally {
      await configure(true);
    }
  });
  it("keeps Admin simulation available for a popup-only policy without misrouting forms", async () => {
    const { prisma } = fixture;
    const job = await seed(true, "popup_lead");
    const { process, calls } = adapter();
    const where = { id: job.formSubmissionId };
    try {
      await configure(true, "popup_lead");
      await prisma.formSubmission.update({ where, data: { odooTest: false } });
      expect((await process(job)).status).toBe("SKIPPED");
      expect(calls).not.toHaveBeenCalled();
      await prisma.formSubmission.update({ where, data: { odooTest: true } });
      expect((await process(job)).status).toBe("SUCCESS");
      expect(calls).toHaveBeenCalledOnce();
    } finally {
      await prisma.formSubmission.update({ where, data: { odooTest: true } });
      await configure(true);
    }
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
