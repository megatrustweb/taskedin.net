import { describe, expect, it, vi } from "vitest";
import type { SecurityRedisEvaluator } from "../common/redis/security-redis.client.js";
import {
  PasswordResetProtectionService,
  type PasswordResetProtectionConfig
} from "./password-reset-protection.service.js";

const config: PasswordResetProtectionConfig = {
  accountLimit: 2,
  accountWindowMs: 900_000,
  hmacSecret: "a-password-reset-secret-with-at-least-32-characters",
  redisKeyPrefix: "taskedin-test:password-reset:v1",
  responseFloorMs: 300,
  responseJitterMs: 100,
  sourceLimit: 3,
  sourceWindowMs: 300_000
};

describe("PasswordResetProtectionService", () => {
  it("uses only HMAC correlation keys and suppresses over-limit issuance", async () => {
    const redis: SecurityRedisEvaluator = {
      evaluate: vi.fn().mockResolvedValueOnce([1, 1]).mockResolvedValueOnce([4, 2])
    };
    const service = new PasswordResetProtectionService(config, redis);

    await expect(
      service.allow({ email: " Staff.User@Example.COM ", source: "203.0.113.20" })
    ).resolves.toBe(true);
    await expect(
      service.allow({ email: " Staff.User@Example.COM ", source: "203.0.113.20" })
    ).resolves.toBe(false);

    const serializedCalls = JSON.stringify(vi.mocked(redis.evaluate).mock.calls);
    expect(serializedCalls).not.toContain("staff.user@example.com");
    expect(serializedCalls).not.toContain("203.0.113.20");
  });

  it("enforces both limits in deterministic Redis-free tests", async () => {
    const service = new PasswordResetProtectionService(config);

    await expect(service.allow({ email: "one@example.test", source: "source-a" })).resolves.toBe(
      true
    );
    await expect(service.allow({ email: "one@example.test", source: "source-a" })).resolves.toBe(
      true
    );
    await expect(service.allow({ email: "one@example.test", source: "source-b" })).resolves.toBe(
      false
    );
    await expect(service.allow({ email: "two@example.test", source: "source-a" })).resolves.toBe(
      true
    );
    await expect(service.allow({ email: "three@example.test", source: "source-a" })).resolves.toBe(
      false
    );
  });

  it("pads fast responses with bounded jitter", async () => {
    const delay = vi.fn().mockResolvedValue(undefined);
    const service = new PasswordResetProtectionService(
      config,
      undefined,
      delay,
      () => 1_075,
      () => 0.5
    );

    await service.completeResponse(1_000);

    expect(delay).toHaveBeenCalledWith(275);
  });
});
