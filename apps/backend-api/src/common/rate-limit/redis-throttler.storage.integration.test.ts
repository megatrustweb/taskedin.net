import { randomUUID } from "node:crypto";
import { Redis } from "ioredis";
import { afterAll, describe, expect, it } from "vitest";
import { SecurityRedisClient } from "../redis/security-redis.client.js";
import { RedisThrottlerStorage } from "./redis-throttler.storage.js";

const redisUrl = process.env.REDIS_URL;
const prefix = `taskedin-test:${randomUUID()}:rate-limit:v1`;

describe.runIf(Boolean(redisUrl))("RedisThrottlerStorage integration", () => {
  const firstClient = new SecurityRedisClient(redisUrl);
  const secondClient = new SecurityRedisClient(redisUrl);
  const first = new RedisThrottlerStorage(firstClient, prefix);
  const second = new RedisThrottlerStorage(secondClient, prefix);

  afterAll(async () => {
    const cleanup = new Redis(redisUrl!, { maxRetriesPerRequest: 1 });
    const keys: string[] = [];
    let cursor = "0";
    do {
      const [next, page] = await cleanup.scan(cursor, "MATCH", `${prefix}:*`, "COUNT", 100);
      cursor = next;
      keys.push(...page);
    } while (cursor !== "0");
    if (keys.length > 0) await cleanup.del(...keys);
    await cleanup.quit();
    await firstClient.onModuleDestroy();
    await secondClient.onModuleDestroy();
  });

  it("atomically shares a limit between independent clients", async () => {
    await expect(
      first.increment("shared-key", 60_000, 1, 60_000, "default")
    ).resolves.toMatchObject({
      isBlocked: false,
      totalHits: 1
    });
    await expect(
      second.increment("shared-key", 60_000, 1, 60_000, "default")
    ).resolves.toMatchObject({
      isBlocked: true,
      totalHits: 2
    });
  });
});
