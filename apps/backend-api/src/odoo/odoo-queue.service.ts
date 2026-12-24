import { Injectable } from "@nestjs/common";
import {
  odooJobId,
  odooQueuePrefix,
  odooSimulationEnabled,
  odooQueueName,
  odooLiveEnabled,
  odooSyncJobPayloadSchema,
  type OdooSyncJobPayload
} from "@taskedin/shared-types-validation";
import { Queue } from "bullmq";
import { Redis } from "ioredis";

@Injectable()
export class OdooQueueService {
  async enqueueSyncJob(payload: OdooSyncJobPayload): Promise<{ queued: boolean }> {
    const url = process.env.REDIS_URL;
    const parsed = odooSyncJobPayloadSchema.safeParse(payload);
    if (
      !(odooSimulationEnabled(process.env) || odooLiveEnabled(process.env)) ||
      !url ||
      !parsed.success ||
      parsed.data.targetObject !== "CRM_LEAD"
    )
      return { queued: false };

    // Fast path only. The durable dispatcher owns recovery after a failed/uncertain acknowledgement.
    let connection: Redis | undefined;
    let queue: Queue<OdooSyncJobPayload> | undefined;
    let deadline: NodeJS.Timeout | undefined;
    try {
      const redis = new Redis(url, {
        lazyConnect: true,
        enableOfflineQueue: false,
        connectTimeout: 1000,
        commandTimeout: 1500,
        maxRetriesPerRequest: 1,
        retryStrategy: () => null
      });
      connection = redis;
      redis.on("error", () => undefined);
      const enqueue = async () => {
        await redis.connect();
        if (redis !== connection) return false;
        queue = new Queue<OdooSyncJobPayload>(odooQueueName(process.env), {
          connection: redis,
          prefix: odooQueuePrefix(process.env)
        });
        queue.on("error", () => undefined);
        const jobId = odooJobId(payload.syncLogId, payload.version);
        const job = await queue.add("sync-form-submission", parsed.data, {
          attempts: 1,
          jobId,
          removeOnComplete: true,
          removeOnFail: true
        });
        return job.id === jobId;
      };
      const timeout = new Promise<boolean>((resolve) => {
        deadline = setTimeout(() => resolve(false), 2500);
      });
      return { queued: await Promise.race([enqueue(), timeout]) };
    } catch {
      return { queued: false };
    } finally {
      clearTimeout(deadline);
      const redis = connection;
      connection = undefined;
      redis?.disconnect();
      void queue?.close().catch(() => undefined);
    }
  }
}
