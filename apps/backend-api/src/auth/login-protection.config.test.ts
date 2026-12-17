import type { ConfigService } from "@nestjs/config";
import { describe, expect, it } from "vitest";
import { readLoginProtectionConfig } from "./login-protection.config.js";

function configService(values: Record<string, unknown>): ConfigService {
  return {
    get: (key: string) => values[key],
    getOrThrow: (key: string) => {
      const value = values[key];
      if (value === undefined) throw new Error(`Missing test configuration: ${key}`);
      return value;
    }
  } as ConfigService;
}

describe("login protection configuration", () => {
  it("projects the approved bounded defaults", () => {
    const config = configService({
      APP_ENV: "development",
      JWT_SECRET: "1234567890abcdef"
    });

    expect(readLoginProtectionConfig(config)).toEqual({
      accountBlockDurationsMs: [60_000, 300_000, 900_000, 1_800_000],
      accountFailuresPerStage: 5,
      accountWindowMs: 900_000,
      appEnvironment: "development",
      hmacSecret: "1234567890abcdef",
      redisKeyPrefix: "taskedin:auth-login:v1",
      redisUrl: undefined,
      sourceBlockMs: 60_000,
      sourceLimit: 10,
      sourceWindowMs: 60_000,
      sprayDistinctAccounts: 20,
      sprayWindowMs: 600_000
    });
  });

  it("uses validated environment overrides without ambient process reads", () => {
    const config = configService({
      APP_ENV: "test",
      AUTH_LOGIN_ACCOUNT_BLOCK_STAGE_1_SECONDS: 2,
      AUTH_LOGIN_ACCOUNT_BLOCK_STAGE_2_SECONDS: 4,
      AUTH_LOGIN_ACCOUNT_BLOCK_STAGE_3_SECONDS: 8,
      AUTH_LOGIN_ACCOUNT_BLOCK_STAGE_4_SECONDS: 16,
      AUTH_LOGIN_ACCOUNT_FAILURE_LIMIT: 3,
      AUTH_LOGIN_ACCOUNT_WINDOW_SECONDS: 120,
      AUTH_LOGIN_SOURCE_BLOCK_SECONDS: 4,
      AUTH_LOGIN_SOURCE_LIMIT: 7,
      AUTH_LOGIN_SOURCE_WINDOW_SECONDS: 30,
      AUTH_LOGIN_SPRAY_DISTINCT_ACCOUNTS: 8,
      AUTH_LOGIN_SPRAY_WINDOW_SECONDS: 180,
      JWT_SECRET: "1234567890abcdef",
      QUEUE_PREFIX: "taskedin-test",
      REDIS_URL: "redis://redis.test:6379"
    });

    expect(readLoginProtectionConfig(config)).toMatchObject({
      accountBlockDurationsMs: [2_000, 4_000, 8_000, 16_000],
      accountFailuresPerStage: 3,
      accountWindowMs: 120_000,
      redisKeyPrefix: "taskedin-test:auth-login:v1",
      redisUrl: "redis://redis.test:6379",
      sourceBlockMs: 4_000,
      sourceLimit: 7,
      sourceWindowMs: 30_000,
      sprayDistinctAccounts: 8,
      sprayWindowMs: 180_000
    });
  });
});
