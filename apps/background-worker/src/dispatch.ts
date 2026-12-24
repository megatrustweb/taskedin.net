import type { PrismaClient } from "@taskedin/database/client";
import {
  odooJobId,
  odooSimulationEnabled,
  odooLiveEnabled,
  odooSyncJobPayloadSchema,
  type OdooSyncJobPayload
} from "@taskedin/shared-types-validation";
import type { JobsOptions } from "bullmq";
import { unknownOutcome } from "./delivery-policy.js";
import {
  activeBinding,
  dueLogs,
  deliveryPolicy,
  expiredLeases,
  finishDelivery
} from "./delivery-store.js";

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
  const live = odooLiveEnabled(env);
  if (!odooSimulationEnabled(env) && !live) return;
  const now = new Date();
  const expired = await prisma.odooSyncLog.findMany({
    where: expiredLeases(now, live),
    select: {
      id: true,
      version: true,
      formSubmissionId: true,
      popupLeadSubmissionId: true,
      liveBinding: true
    },
    orderBy: [{ leaseUntil: "asc" }, { id: "asc" }],
    take: batchSize
  });
  for (const log of expired) {
    // An interrupted attempt could have reached the provider before a crash.
    await finishDelivery(prisma, log, unknownOutcome(), true);
  }

  const binding = live ? await activeBinding(prisma) : null;
  if (live && !binding) return;
  const policy = await deliveryPolicy(prisma, live);
  if (!policy) return;
  const due = await prisma.odooSyncLog.findMany({
    where: dueLogs(policy, now, binding),
    select: {
      id: true,
      version: true,
      formSubmissionId: true,
      popupLeadSubmissionId: true,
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
