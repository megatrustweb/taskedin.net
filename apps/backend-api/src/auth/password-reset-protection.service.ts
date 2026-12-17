import { createHmac } from "node:crypto";
import type { ConfigService } from "@nestjs/config";
import type { SecurityRedisEvaluator } from "../common/redis/security-redis.client.js";

const CONSUME_SCRIPT = `
local sourceCount = redis.call('INCR', KEYS[1])
if sourceCount == 1 then redis.call('PEXPIRE', KEYS[1], tonumber(ARGV[1])) end
local accountCount = redis.call('INCR', KEYS[2])
if accountCount == 1 then redis.call('PEXPIRE', KEYS[2], tonumber(ARGV[2])) end
return {sourceCount, accountCount}
`;

interface MemoryCounter {
  count: number;
  expiresAt: number;
}

export interface PasswordResetProtectionConfig {
  accountLimit: number;
  accountWindowMs: number;
  hmacSecret: string;
  redisKeyPrefix: string;
  responseFloorMs: number;
  responseJitterMs: number;
  sourceLimit: number;
  sourceWindowMs: number;
}

interface PasswordResetAttempt {
  email: string;
  source: string;
}

type Delay = (milliseconds: number) => Promise<void>;

export class PasswordResetProtectionService {
  private readonly memory = new Map<string, MemoryCounter>();

  constructor(
    private readonly config: PasswordResetProtectionConfig,
    private readonly redis?: SecurityRedisEvaluator,
    private readonly delay: Delay = defaultDelay,
    private readonly now: () => number = Date.now,
    private readonly random: () => number = Math.random
  ) {}

  async allow(input: PasswordResetAttempt): Promise<boolean> {
    const sourceKey = this.correlationKey("source", input.source.trim());
    const accountKey = this.correlationKey("account", input.email.trim().toLowerCase());
    const [sourceCount, accountCount] = this.redis
      ? await this.consumeRedis(sourceKey, accountKey)
      : this.consumeMemory(sourceKey, accountKey);
    return sourceCount <= this.config.sourceLimit && accountCount <= this.config.accountLimit;
  }

  async completeResponse(startedAt: number): Promise<void> {
    const jitter = Math.floor(this.random() * (this.config.responseJitterMs + 1));
    const remaining = this.config.responseFloorMs + jitter - (this.now() - startedAt);
    if (remaining > 0) await this.delay(remaining);
  }

  private correlationKey(scope: "account" | "source", value: string): string {
    const digest = createHmac("sha256", this.config.hmacSecret)
      .update(`${scope}\0${value}`, "utf8")
      .digest("hex");
    return `${this.config.redisKeyPrefix}:${scope}:${digest}`;
  }

  private async consumeRedis(sourceKey: string, accountKey: string): Promise<[number, number]> {
    const result = await this.redis!.evaluate(
      CONSUME_SCRIPT,
      [sourceKey, accountKey],
      [this.config.sourceWindowMs, this.config.accountWindowMs]
    );
    return numericPair(result);
  }

  private consumeMemory(sourceKey: string, accountKey: string): [number, number] {
    const now = this.now();
    return [
      this.incrementMemory(sourceKey, this.config.sourceWindowMs, now),
      this.incrementMemory(accountKey, this.config.accountWindowMs, now)
    ];
  }

  private incrementMemory(key: string, windowMs: number, now: number): number {
    const current = this.memory.get(key);
    const next =
      !current || current.expiresAt <= now
        ? { count: 1, expiresAt: now + windowMs }
        : {
            count: current.count + 1,
            expiresAt: current.expiresAt
          };
    this.memory.set(key, next);
    return next.count;
  }
}

export function readPasswordResetProtectionConfig(
  config: ConfigService
): PasswordResetProtectionConfig {
  const milliseconds = (key: string, fallback: number) =>
    Number(config.get<number | string>(key) ?? fallback) * 1_000;
  const prefix = config.get<string>("QUEUE_PREFIX")?.trim() || "taskedin";
  return {
    accountLimit: Number(config.get("AUTH_PASSWORD_RESET_ACCOUNT_LIMIT") ?? 3),
    accountWindowMs: milliseconds("AUTH_PASSWORD_RESET_ACCOUNT_WINDOW_SECONDS", 900),
    hmacSecret: config.getOrThrow<string>("PASSWORD_RESET_TOKEN_SECRET"),
    redisKeyPrefix: `${prefix}:password-reset:v1`,
    responseFloorMs: Number(config.get("AUTH_PASSWORD_RESET_RESPONSE_FLOOR_MS") ?? 300),
    responseJitterMs: Number(config.get("AUTH_PASSWORD_RESET_RESPONSE_JITTER_MS") ?? 100),
    sourceLimit: Number(config.get("AUTH_PASSWORD_RESET_SOURCE_LIMIT") ?? 5),
    sourceWindowMs: milliseconds("AUTH_PASSWORD_RESET_SOURCE_WINDOW_SECONDS", 300)
  };
}

function numericPair(value: unknown): [number, number] {
  if (!Array.isArray(value) || value.length !== 2) {
    throw new Error("Password reset protection is unavailable.");
  }
  const pair = value.map(Number);
  if (pair.some((item) => !Number.isSafeInteger(item) || item < 0)) {
    throw new Error("Password reset protection is unavailable.");
  }
  return pair as [number, number];
}

function defaultDelay(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}
