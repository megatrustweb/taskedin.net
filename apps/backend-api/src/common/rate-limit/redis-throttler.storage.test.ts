import { ThrottlerStorageService } from "@nestjs/throttler";
import { describe, expect, it } from "vitest";
import type { SecurityRedisEvaluator } from "../redis/security-redis.client.js";
import { RedisThrottlerStorage } from "./redis-throttler.storage.js";

class SharedRedisEvaluator implements SecurityRedisEvaluator {
  private readonly counts = new Map<string, number>();

  async evaluate(_script: string, keys: string[], args: Array<string | number>) {
    const key = keys[0]!;
    const count = (this.counts.get(key) ?? 0) + 1;
    this.counts.set(key, count);
    const limit = Number(args[1]);
    const blockDurationMs = Number(args[2]);
    return [count, 60, count > limit ? 1 : 0, count > limit ? blockDurationMs / 1_000 : 0];
  }
}

describe("RedisThrottlerStorage", () => {
  it("documents that the default process-local stores do not share counters", async () => {
    const first = new ThrottlerStorageService();
    const second = new ThrottlerStorageService();

    await expect(first.increment("same-key", 60_000, 1, 60_000, "default")).resolves.toMatchObject({
      totalHits: 1
    });
    await expect(second.increment("same-key", 60_000, 1, 60_000, "default")).resolves.toMatchObject(
      {
        isBlocked: false,
        totalHits: 1
      }
    );
  });

  it("shares counters and blocking across API instances", async () => {
    const redis = new SharedRedisEvaluator();
    const first = new RedisThrottlerStorage(redis, "taskedin-test:rate-limit:v1");
    const second = new RedisThrottlerStorage(redis, "taskedin-test:rate-limit:v1");

    await expect(first.increment("same-key", 60_000, 1, 60_000, "default")).resolves.toEqual({
      isBlocked: false,
      timeToBlockExpire: 0,
      timeToExpire: 60,
      totalHits: 1
    });
    await expect(second.increment("same-key", 60_000, 1, 60_000, "default")).resolves.toEqual({
      isBlocked: true,
      timeToBlockExpire: 60,
      timeToExpire: 60,
      totalHits: 2
    });
  });

  it("rejects malformed Redis script responses", async () => {
    const redis: SecurityRedisEvaluator = {
      evaluate: async () => ["invalid"]
    };
    const storage = new RedisThrottlerStorage(redis, "taskedin-test:rate-limit:v1");

    await expect(storage.increment("same-key", 60_000, 10, 60_000, "default")).rejects.toThrow(
      "Shared security state is unavailable."
    );
  });
});
