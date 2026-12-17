import type { PrismaClient } from "@taskedin/database/client";
import {
  odooJobId,
  odooSimulationEnabled,
  odooSyncJobPayloadSchema,
  type OdooSyncJobPayload
} from "@taskedin/shared-types-validation";
import type { JobsOptions } from "bullmq";
import { unknownOutcome } from "./delivery-policy.js";
import { dueLogs, enabledRoutes, expiredLeases, finishDelivery } from "./delivery-store.js";

const batchSize = 20;

interface Dispatcher {
  env: NodeJS.ProcessEnv;
  prisma: PrismaClient;
  queue: {
    add(name: string, data: OdooSyncJobPayload, options: JobsOptions): Promise<unknown>;
  };
}

export function odooSyncJobOptions(payload: OdooSyncJobPayload): JobsOptions {
  return {
    jobId: odooJobId(payload.syncLogId, payload.version),
    attempts: 1,
    removeOnComplete: true,
    removeOnFail: true
  };
}

export async function dispatchDueOdooJobs({ env, prisma, queue }: Dispatcher) {
  if (!odooSimulationEnabled(env)) return;
  const now = new Date();
  const expired = await prisma.odooSyncLog.findMany({
    where: expiredLeases(now),
    select: { id: true, version: true, formSubmissionId: true },
    orderBy: [{ leaseUntil: "asc" }, { id: "asc" }],
    take: batchSize
  });
  for (const log of expired) {
    // An interrupted attempt could have reached the provider before a crash.
    await finishDelivery(prisma, log, unknownOutcome(), true);
  }

  const routes = await enabledRoutes(prisma);
  if (!routes.length) return;
  const due = await prisma.odooSyncLog.findMany({
    where: dueLogs(routes, now),
    select: {
      id: true,
      version: true,
      formSubmissionId: true,
      idempotencyKey: true,
      targetObject: true
    },
    orderBy: [{ retryAt: "asc" }, { id: "asc" }],
    take: batchSize
  });
  const attempts = await Promise.allSettled(
    due.map(async ({ id, ...identity }) => {
      const job = odooSyncJobPayloadSchema.safeParse({ ...identity, syncLogId: id });
      if (!job.success) throw new Error("ODOO_INVALID_JOB");
      await queue.add("sync-form-submission", job.data, odooSyncJobOptions(job.data));
    })
  );
  if (attempts.some((attempt) => attempt.status === "rejected")) {
    throw new Error("ODOO_DISPATCH_FAILED");
  }
}

// One pass at a time. A failed enqueue leaves the durable due time untouched.
export function pollDeliveries(dispatch: () => Promise<void>) {
  let active: Promise<void> | undefined;
  function scan() {
    if (active) return;
    active = dispatch()
      .catch(() => console.warn("ODOO_DISPATCH_FAILED"))
      .finally(() => {
        active = undefined;
      });
  }
  const timer = setInterval(scan, 5_000);
  scan();
  return async () => {
    clearInterval(timer);
    await active;
  };
}
