import type { ConfigService } from "@nestjs/config";

export const LOGIN_PROTECTION_CONFIG = Symbol("LOGIN_PROTECTION_CONFIG");

export interface LoginProtectionConfig {
  accountBlockDurationsMs: [number, number, number, number];
  accountFailuresPerStage: number;
  accountWindowMs: number;
  appEnvironment: string;
  hmacSecret: string;
  redisKeyPrefix: string;
  redisUrl?: string;
  sourceBlockMs: number;
  sourceLimit: number;
  sourceWindowMs: number;
  sprayDistinctAccounts: number;
  sprayWindowMs: number;
}

export function readLoginProtectionConfig(config: ConfigService): LoginProtectionConfig {
  const seconds = (key: string, fallback: number) =>
    Number(config.get<number | string>(key) ?? fallback) * 1000;
  const prefix = config.get<string>("QUEUE_PREFIX")?.trim() || "taskedin";
  const redisUrl = config.get<string>("REDIS_URL")?.trim() || undefined;

  return {
    accountBlockDurationsMs: [
      seconds("AUTH_LOGIN_ACCOUNT_BLOCK_STAGE_1_SECONDS", 60),
      seconds("AUTH_LOGIN_ACCOUNT_BLOCK_STAGE_2_SECONDS", 300),
      seconds("AUTH_LOGIN_ACCOUNT_BLOCK_STAGE_3_SECONDS", 900),
      seconds("AUTH_LOGIN_ACCOUNT_BLOCK_STAGE_4_SECONDS", 1800)
    ],
    accountFailuresPerStage: Number(config.get("AUTH_LOGIN_ACCOUNT_FAILURE_LIMIT") ?? 5),
    accountWindowMs: seconds("AUTH_LOGIN_ACCOUNT_WINDOW_SECONDS", 900),
    appEnvironment: config.get<string>("APP_ENV") ?? "development",
    hmacSecret: config.getOrThrow<string>("JWT_SECRET"),
    redisKeyPrefix: `${prefix}:auth-login:v1`,
    redisUrl,
    sourceBlockMs: seconds("AUTH_LOGIN_SOURCE_BLOCK_SECONDS", 60),
    sourceLimit: Number(config.get("AUTH_LOGIN_SOURCE_LIMIT") ?? 10),
    sourceWindowMs: seconds("AUTH_LOGIN_SOURCE_WINDOW_SECONDS", 60),
    sprayDistinctAccounts: Number(config.get("AUTH_LOGIN_SPRAY_DISTINCT_ACCOUNTS") ?? 20),
    sprayWindowMs: seconds("AUTH_LOGIN_SPRAY_WINDOW_SECONDS", 600)
  };
}
