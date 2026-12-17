import { describe, expect, it, vi } from "vitest";
import type { AuditService } from "../audit/audit.service.js";
import type { LoginProtectionConfig } from "./login-protection.config.js";
import { MemoryLoginProtectionStore } from "./memory-login-protection.store.js";
import type { SecurityPolicy } from "../system-security/security-policy.js";
import {
  AuthLoginProtectionUnavailableException,
  AuthLoginRateLimitException
} from "./login-protection.exception.js";
import { LoginProtectionService } from "./login-protection.service.js";
import {
  LoginProtectionStoreUnavailableError,
  type LoginProtectionStore
} from "./login-protection.store.js";

const config: LoginProtectionConfig = {
  accountBlockDurationsMs: [60_000, 300_000, 900_000, 1_800_000],
  accountFailuresPerStage: 5,
  accountWindowMs: 900_000,
  appEnvironment: "test",
  hmacSecret: "1234567890abcdef",
  redisKeyPrefix: "test:auth-login:v1",
  sourceBlockMs: 60_000,
  sourceLimit: 10,
  sourceWindowMs: 60_000,
  sprayDistinctAccounts: 20,
  sprayWindowMs: 600_000
};

function harness() {
  const store = {
    clearAccountFailures: vi.fn().mockResolvedValue(undefined),
    consumeSource: vi.fn().mockResolvedValue({
      distinctAccounts: 1,
      retryAfterMs: 0,
      sourceThresholdCrossed: false,
      sprayThresholdCrossed: false
    }),
    readAccountBlock: vi.fn().mockResolvedValue({ retryAfterMs: 0 }),
    recordAccountFailure: vi.fn().mockResolvedValue({
      attemptsRemaining: 4,
      escalationStage: 0,
      retryAfterMs: 0,
      thresholdCrossed: false
    })
  };
  const audit = { write: vi.fn().mockResolvedValue({}) };
  const service = new LoginProtectionService(
    store as unknown as LoginProtectionStore,
    config,
    audit as unknown as AuditService
  );
  return { audit, service, store };
}

describe("LoginProtectionService", () => {
  it("applies the current account and source limits to new attempts without resetting prior failures", async () => {
    const policy = { accountAttempts: 4, sourceAttempts: 5 };
    const login = new LoginProtectionService(
      new MemoryLoginProtectionStore(config),
      config,
      { write: vi.fn() } as unknown as AuditService,
      { read: async () => policy } as unknown as SecurityPolicy
    );
    const input = { email: "admin@example.test", source: "203.0.113.11" };
    expect(await login.failed(await login.beforeAttempt(input))).toEqual({ attemptsRemaining: 3 });
    policy.accountAttempts = 3;
    expect(await login.failed(await login.beforeAttempt(input))).toEqual({ attemptsRemaining: 1 });
    await expect(login.failed(await login.beforeAttempt(input))).rejects.toMatchObject({
      status: 429
    });
    await login.beforeAttempt({ ...input, email: "other@example.test" });
    await login.beforeAttempt({ ...input, email: "other@example.test" });
    await expect(
      login.beforeAttempt({ ...input, email: "other@example.test" })
    ).rejects.toMatchObject({ status: 429 });
  });
  it("returns only HMAC correlation keys for an allowed attempt", async () => {
    const { service } = harness();
    const context = await service.beforeAttempt({
      email: "  Staff.User@Example.COM ",
      source: "203.0.113.20"
    });

    expect(context.accountKey).toMatch(/^[a-f0-9]{64}$/u);
    expect(context.sourceKey).toMatch(/^[a-f0-9]{64}$/u);
    expect(JSON.stringify(context)).not.toContain("staff.user@example.com");
    expect(JSON.stringify(context)).not.toContain("203.0.113.20");
  });

  it("returns the larger active retry through one indistinguishable 429", async () => {
    const { service, store } = harness();
    store.consumeSource.mockResolvedValue({
      distinctAccounts: 2,
      retryAfterMs: 30_000,
      sourceThresholdCrossed: false,
      sprayThresholdCrossed: false
    });
    store.readAccountBlock.mockResolvedValue({ retryAfterMs: 300_000 });

    await expect(
      service.beforeAttempt({ email: "unknown@example.test", source: "203.0.113.20" })
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: "AUTH_LOGIN_RATE_LIMITED",
        retryAfterSeconds: 300
      })
    });
  });

  it("records only threshold security events with HMAC identifiers", async () => {
    const { audit, service, store } = harness();
    store.consumeSource.mockResolvedValue({
      distinctAccounts: 20,
      retryAfterMs: 60_000,
      sourceThresholdCrossed: true,
      sprayThresholdCrossed: true
    });

    await expect(
      service.beforeAttempt({ email: "target@example.test", source: "203.0.113.20" })
    ).rejects.toBeInstanceOf(AuthLoginRateLimitException);

    expect(audit.write).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(audit.write.mock.calls)).not.toContain("target@example.test");
    expect(JSON.stringify(audit.write.mock.calls)).not.toContain("203.0.113.20");
    expect(audit.write).toHaveBeenCalledWith(
      expect.objectContaining({ action: "auth.login_spray_detected" })
    );
    expect(audit.write).toHaveBeenCalledWith(
      expect.objectContaining({ action: "auth.login_source_limited" })
    );
  });

  it("turns a threshold failure into 429 and clears state after success", async () => {
    const { service, store } = harness();
    const context = await service.beforeAttempt({
      email: "admin@example.test",
      source: "203.0.113.20"
    });
    store.recordAccountFailure.mockResolvedValue({
      attemptsRemaining: 0,
      escalationStage: 2,
      retryAfterMs: 300_000,
      thresholdCrossed: true
    });

    await expect(service.failed(context)).rejects.toBeInstanceOf(AuthLoginRateLimitException);
    await expect(service.succeeded(context)).resolves.toBeUndefined();
    expect(store.clearAccountFailures).toHaveBeenCalledWith(context.accountKey);
  });

  it("returns the remaining attempts for a generic invalid-credentials response", async () => {
    const { service } = harness();
    const context = await service.beforeAttempt({
      email: "unknown@example.test",
      source: "203.0.113.20"
    });

    await expect(service.failed(context)).resolves.toEqual({ attemptsRemaining: 4 });
  });

  it("fails closed when shared protection storage is unavailable", async () => {
    const { service, store } = harness();
    store.consumeSource.mockRejectedValue(new LoginProtectionStoreUnavailableError());

    await expect(
      service.beforeAttempt({ email: "admin@example.test", source: "203.0.113.20" })
    ).rejects.toBeInstanceOf(AuthLoginProtectionUnavailableException);
  });
});
