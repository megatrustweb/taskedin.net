import { randomUUID } from "node:crypto";
import { Redis } from "ioredis";
import { afterAll, describe, expect, it } from "vitest";
import { SecurityRedisClient } from "../common/redis/security-redis.client.js";
import type { LoginProtectionConfig } from "./login-protection.config.js";
import { RedisLoginProtectionStore } from "./redis-login-protection.store.js";

const redisUrl = process.env.REDIS_URL;
const prefix = `taskedin-test:${randomUUID()}:auth-login:v1`;
const config: LoginProtectionConfig = {
  accountBlockDurationsMs: [1_000, 2_000, 3_000, 4_000],
  accountFailuresPerStage: 5,
  accountWindowMs: 15_000,
  appEnvironment: "test",
  hmacSecret: "1234567890abcdef",
  redisKeyPrefix: prefix,
  redisUrl,
  sourceBlockMs: 1_000,
  sourceLimit: 10,
  sourceWindowMs: 1_000,
  sprayDistinctAccounts: 20,
  sprayWindowMs: 10_000
};

describe.runIf(Boolean(redisUrl))("RedisLoginProtectionStore integration", () => {
  const firstClient = new SecurityRedisClient(redisUrl);
  const secondClient = new SecurityRedisClient(redisUrl);
  const first = new RedisLoginProtectionStore(config, firstClient);
  const second = new RedisLoginProtectionStore(config, secondClient);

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

  it("shares source and concurrent account limits across instances", async () => {
    const nowMs = Date.now();
    for (let index = 0; index < 10; index += 1) {
      await first.consumeSource({
        accountKey: "account-hmac",
        nowMs,
        requestId: `request-${index}`,
        sourceKey: "source-hmac"
      });
    }
    await expect(
      second.consumeSource({
        accountKey: "account-hmac",
        nowMs,
        requestId: "request-10",
        sourceKey: "source-hmac"
      })
    ).resolves.toMatchObject({ retryAfterMs: 1_000, sourceThresholdCrossed: true });

    const failures = await Promise.all(
      Array.from({ length: 5 }, (_, index) =>
        (index % 2 === 0 ? first : second).recordAccountFailure({
          accountKey: "concurrent-account",
          nowMs: nowMs + index
        })
      )
    );
    expect(failures.filter(({ thresholdCrossed }) => thresholdCrossed)).toHaveLength(1);
    expect(failures.map(({ attemptsRemaining }) => attemptsRemaining).sort()).toEqual([
      0, 1, 2, 3, 4
    ]);
    const block = await first.readAccountBlock({
      accountKey: "concurrent-account",
      nowMs: nowMs + 4
    });
    expect(block.retryAfterMs).toBeGreaterThan(0);
    expect(block.retryAfterMs).toBeLessThanOrEqual(1_000);
  });

  it("retains the escalation stage for the quiet window after cooldown", async () => {
    const quietWindowMs = 500;
    const firstBlockMs = 100;
    const client = new SecurityRedisClient(redisUrl);
    const store = new RedisLoginProtectionStore(
      {
        ...config,
        accountBlockDurationsMs: [firstBlockMs, 200, 300, 400],
        accountWindowMs: quietWindowMs
      },
      client
    );
    const nowMs = Date.now();

    try {
      for (let failure = 0; failure < 5; failure += 1) {
        await store.recordAccountFailure({
          accountKey: "quiet-window-account",
          nowMs: nowMs + failure
        });
      }

      await new Promise((resolve) => setTimeout(resolve, quietWindowMs + 50));

      await expect(
        store.recordAccountFailure({
          accountKey: "quiet-window-account",
          nowMs: nowMs + 4 + firstBlockMs + 1
        })
      ).resolves.toMatchObject({ attemptsRemaining: 4, escalationStage: 1, retryAfterMs: 0 });
    } finally {
      await client.onModuleDestroy();
    }
  });
});
