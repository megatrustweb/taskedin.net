import { describe, expect, it, vi } from "vitest";
import type { SecurityRedisEvaluator } from "../common/redis/security-redis.client.js";
import {
  MemorySessionRevocationStore,
  RedisSessionRevocationStore
} from "./session-revocation.store.js";

describe("session revocation stores", () => {
  it("revokes one memory session only until its JWT expiry", async () => {
    let now = 1_000;
    const store = new MemorySessionRevocationStore(() => now);

    await store.revoke("session-a", 2_000);
    await expect(store.isRevoked("session-a")).resolves.toBe(true);
    await expect(store.isRevoked("session-b")).resolves.toBe(false);

    now = 2_001;
    await expect(store.isRevoked("session-a")).resolves.toBe(false);
  });

  it("uses atomic expiring Redis keys without exposing the JWT id in arguments", async () => {
    const redis: SecurityRedisEvaluator = {
      evaluate: vi.fn().mockResolvedValueOnce(1).mockResolvedValueOnce(1)
    };
    const store = new RedisSessionRevocationStore(redis, "taskedin-test:session-revocation:v1");

    await store.revoke("session-a", Date.now() + 60_000);
    await expect(store.isRevoked("session-a")).resolves.toBe(true);

    const calls = vi.mocked(redis.evaluate).mock.calls;
    expect(calls[0]?.[2][0]).toEqual(expect.any(Number));
    expect(JSON.stringify(calls.map((call) => call[2]))).not.toContain("session-a");
    expect(calls[0]?.[1][0]).toMatch(/[a-f0-9]{64}/u);
  });
});
