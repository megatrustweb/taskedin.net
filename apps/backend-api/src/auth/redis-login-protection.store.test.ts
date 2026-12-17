import { describe, expect, it, vi } from "vitest";
import type { SecurityRedisEvaluator } from "../common/redis/security-redis.client.js";
import type { LoginProtectionConfig } from "./login-protection.config.js";
import { RedisLoginProtectionStore } from "./redis-login-protection.store.js";
import { LoginProtectionStoreUnavailableError } from "./login-protection.store.js";

const config: LoginProtectionConfig = {
  accountBlockDurationsMs: [60_000, 300_000, 900_000, 1_800_000],
  accountFailuresPerStage: 5,
  accountWindowMs: 900_000,
  appEnvironment: "test",
  hmacSecret: "1234567890abcdef",
  redisKeyPrefix: "taskedin-test:auth-login:v1",
  redisUrl: "redis://private-redis:6379",
  sourceBlockMs: 60_000,
  sourceLimit: 10,
  sourceWindowMs: 60_000,
  sprayDistinctAccounts: 20,
  sprayWindowMs: 600_000
};

function fakeRedis(results: unknown[]): SecurityRedisEvaluator {
  return {
    evaluate: vi.fn().mockImplementation(async () => results.shift())
  };
}

describe("RedisLoginProtectionStore", () => {
  it("connects once and returns validated atomic operation results", async () => {
    const redis = fakeRedis([[0, 1, 20, 0], [30_000], [60_000, 1, 1, 0], 1]);
    const store = new RedisLoginProtectionStore(config, redis);

    await expect(
      store.consumeSource({
        accountKey: "account-hmac",
        nowMs: 1_000,
        requestId: "request-1",
        sourceKey: "source-hmac"
      })
    ).resolves.toEqual({
      distinctAccounts: 20,
      retryAfterMs: 0,
      sourceThresholdCrossed: false,
      sprayThresholdCrossed: true
    });
    await expect(
      store.readAccountBlock({ accountKey: "account-hmac", nowMs: 2_000 })
    ).resolves.toEqual({ retryAfterMs: 30_000 });
    await expect(
      store.recordAccountFailure({ accountKey: "account-hmac", nowMs: 3_000 })
    ).resolves.toEqual({
      attemptsRemaining: 0,
      escalationStage: 1,
      retryAfterMs: 60_000,
      thresholdCrossed: true
    });
    await expect(store.clearAccountFailures("account-hmac")).resolves.toBeUndefined();

    expect(redis.evaluate).toHaveBeenCalledTimes(4);
    expect(JSON.stringify(vi.mocked(redis.evaluate).mock.calls)).not.toContain("private-redis");
  });

  it("fails closed with a generic error and never reconnects to a memory store", async () => {
    const redis = fakeRedis([]);
    vi.mocked(redis.evaluate).mockRejectedValueOnce(new Error("redis://user:secret@private-host"));
    const store = new RedisLoginProtectionStore(config, redis);

    await expect(
      store.consumeSource({
        accountKey: "account-hmac",
        nowMs: 1_000,
        requestId: "request-1",
        sourceKey: "source-hmac"
      })
    ).rejects.toEqual(new LoginProtectionStoreUnavailableError());
  });

  it("rejects malformed script output", async () => {
    const redis = fakeRedis([["not-a-number"]]);
    const store = new RedisLoginProtectionStore(config, redis);

    await expect(
      store.readAccountBlock({ accountKey: "account-hmac", nowMs: 1_000 })
    ).rejects.toBeInstanceOf(LoginProtectionStoreUnavailableError);
  });
});
