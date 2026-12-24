import { pathToFileURL } from "node:url";
import { PrismaClient } from "@taskedin/database/client";
import { createSimulatedOdooService } from "@taskedin/odoo";
import {
  odooQueuePrefix,
  odooSimulationEnabled,
  odooQueueName,
  odooLiveEnabled,
  type OdooSyncJobPayload
} from "@taskedin/shared-types-validation";
import { Queue, Worker } from "bullmq";
import { dispatchDueOdooJobs, pollDeliveries } from "./dispatch.js";
import { processOdooSyncJob } from "./process-delivery.js";

export { dispatchDueOdooJobs, processOdooSyncJob };

function queueError() {
  console.warn("ODOO_QUEUE_UNAVAILABLE");
}

export async function startWorker(env: NodeJS.ProcessEnv = process.env) {
  if (!odooSimulationEnabled(env) && !odooLiveEnabled(env)) return undefined;
  if (!env.REDIS_URL || !env.DATABASE_URL) {
    throw new Error("ODOO_SIMULATION_STORAGE_REQUIRED");
  }

  const prisma = new PrismaClient({ datasourceUrl: env.DATABASE_URL, log: [] });
  const syncService = odooLiveEnabled(env) ? undefined : createSimulatedOdooService();
  const odooSimulationQueue = odooQueueName(env);
  const prefix = odooQueuePrefix(env);
  const url = env.REDIS_URL;
  const queue = new Queue<OdooSyncJobPayload>(odooSimulationQueue, {
    prefix,
    connection: { url, maxRetriesPerRequest: 1, connectTimeout: 2_500, commandTimeout: 2_500 }
  });
  queue.on("error", queueError);
  const worker = new Worker<OdooSyncJobPayload>(
    odooSimulationQueue,
    async (job) => {
      try {
        return await processOdooSyncJob(job.data, { env, prisma, syncService });
      } catch {
        // Keep storage/driver diagnostics out of Redis and the worker logs.
        throw new Error("ODOO_JOB_FAILED");
      }
    },
    { prefix, connection: { url, maxRetriesPerRequest: null }, concurrency: 1 }
  );
  worker.on("error", queueError);
  worker.on("failed", () => console.warn("ODOO_JOB_FAILED"));

  const stopPoll = pollDeliveries(() => dispatchDueOdooJobs({ env, prisma, queue }));
  let closing: Promise<void> | undefined;
  async function shutdown() {
    const results = await Promise.allSettled([stopPoll(), worker.close(), queue.close()]);
    await prisma.$disconnect();
    if (results.some((result) => result.status === "rejected"))
      throw new Error("ODOO_CLOSE_FAILED");
  }
  return {
    close() {
      closing ??= shutdown();
      return closing;
    }
  };
}

async function run() {
  const worker = await startWorker();
  if (!worker) {
    console.info("ODOO_DELIVERY_DISABLED");
    // The self-hosted service expects a process even when delivery is disabled.
    // Its health probe independently checks storage. No queue is consumed here.
    if (process.env.NODE_ENV === "production") setInterval(() => {}, 3_600_000);
    return;
  }
  const shutdown = () => {
    void worker.close().catch(() => {
      console.error("ODOO_CLOSE_FAILED");
      process.exitCode = 1;
    });
  };
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

if (
  process.env.TASKEDIN_WORKER_AUTOSTART !== "false" &&
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  void run().catch(() => {
    console.error("ODOO_WORKER_START_FAILED");
    process.exitCode = 1;
  });
}
